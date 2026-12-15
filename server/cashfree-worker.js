// PathoSathi: automatic plan activation after a Cashfree Payment Form payment.
// Runs as a free Cloudflare Worker. Cashfree calls POST /cashfree after each payment.
// Secrets (set in Cloudflare, NEVER in the website):  CASHFREE_SECRET  and  SA_JSON (Firebase service account JSON).
// What it does: checks the Cashfree signature -> finds the plan from the form link -> finds the lab by email (or mobile)
// -> extends the lab's licence -> writes a payment record. Anything it cannot match safely is saved as "pending" for the admin.

const DAY = 86400000;
const enc = new TextEncoder();
const b64u = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

async function hmacB64(secret, data) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)))));
}
const safeEq = (a, b) => { a = String(a || ""); b = String(b || ""); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

async function accessToken(sa, scope) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: scope || "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3300 })));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[A-Z ]+-----/g, "").replace(/\s+/g, "")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const sig = b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(head + "." + body)));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "grant_type=" + encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer") + "&assertion=" + head + "." + body + "." + sig });
  const j = await r.json(); if (!j.access_token) throw new Error("Google token failed");
  return j.access_token;
}

// ---- Firestore REST helpers ----
const toFs = v => v === null || v === undefined ? { nullValue: null } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === "boolean" ? { booleanValue: v }
  : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { stringValue: String(v) };
const fieldsOf = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toFs(v)]));
const val = f => !f ? undefined : "stringValue" in f ? f.stringValue : "integerValue" in f ? +f.integerValue : "doubleValue" in f ? f.doubleValue : "timestampValue" in f ? Date.parse(f.timestampValue) : "booleanValue" in f ? f.booleanValue : undefined;

function fsClient(sa, token) {
  const root = `projects/${sa.project_id}/databases/(default)/documents`, base = "https://firestore.googleapis.com/v1/" + root;
  const H = { authorization: "Bearer " + token, "content-type": "application/json" };
  return {
    name: p => `${root}/${p}`,
    async get(p) { const r = await fetch(base + "/" + p, { headers: H }); if (r.status === 404) return null; if (!r.ok) throw new Error("get " + p + " " + r.status); return r.json(); },
    async query(coll, field, value) {
      const r = await fetch(base + ":runQuery", { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: value } } }, limit: 50 } }) });
      if (!r.ok) throw new Error("query " + coll + " " + r.status); return (await r.json()).filter(x => x.document).map(x => x.document);
    },
    async commit(writes) { const r = await fetch(base + ":commit", { method: "POST", headers: H, body: JSON.stringify({ writes }) }); return { ok: r.ok, status: r.status, text: r.ok ? "" : await r.text() }; }
  };
}

const lastSeg = u => String(u || "").split("?")[0].replace(/\/+$/, "").split("/").pop().toLowerCase();
const tail10 = s => String(s || "").replace(/\D/g, "").slice(-10);

async function handle(raw, env) {
  const ev = JSON.parse(raw);
  if (ev.type !== "PAYMENT_FORM_ORDER_WEBHOOK") return "ignored: " + ev.type;
  const o = (ev.data && ev.data.order) || {}, form = (ev.data && ev.data.form) || {}, cd = o.customer_details || {};
  if (String(o.order_status || "").toUpperCase() !== "PAID") return "ignored: status " + o.order_status;
  const orderId = String(o.order_id || ""); if (!/^[A-Za-z0-9_-]{4,80}$/.test(orderId)) return "ignored: bad order id";
  const sa = JSON.parse(env.SA_JSON), fs = fsClient(sa, await accessToken(sa));

  // 1) which plan was paid? (match the form link to a plan's payment link in Admin > Plans)
  const st = await fs.get("app/settings"), plans = ((st && st.fields.plans && st.fields.plans.arrayValue.values) || []).map(v => Object.fromEntries(Object.entries(v.mapValue.fields).map(([k, f]) => [k, val(f)])));
  const slug = lastSeg(form.form_url) || String(form.form_id || "").toLowerCase();
  const plan = plans.find(p => p.payLink && (lastSeg(p.payLink) === slug));
  if (!plan) return "ignored: form is not a plan link (" + slug + ")";
  const amount = +o.order_amount || 0, phone = tail10(cd.customer_phone);
  // Lab email: the form's own "Lab login email" field is best; UPI payments often send a placeholder @cashfree.com email, which is ignored.
  const fe = (cd.customer_fields || []).find(f => /e-?mail|login/i.test(String(f.title || "")) && /@/.test(String(f.value || "")));
  const emails = [fe && fe.value, cd.customer_email].map(x => String(x || "").trim().toLowerCase()).filter(x => x && !/@cashfree\.com$/.test(x));
  const email = emails[0] || "";

  // 2) which lab paid? Email = sure match. Mobile only = a guess (an admin must confirm it).
  let uid = "", prof = {}, by = "";
  for (const e of emails) { const d = (await fs.query("users", "email", e))[0]; if (d) { uid = d.name.split("/").pop(); prof = d.fields; by = "email"; break; } }
  if (!uid && phone.length === 10) { const ds = await fs.query("users", "mobile", phone); if (ds.length === 1) { uid = ds[0].name.split("/").pop(); prof = ds[0].fields; by = "mobile"; } }

  const now = new Date(), common = { email: email || val(prof.email) || "", labName: val(prof.labName) || cd.customer_name || "", mobile: phone, days: +plan.days, amount, listPrice: +plan.price, coupon: "", paymentId: orderId, ref: orderId, provider: "cashfree", createdAt: now };
  const payDoc = { name: fs.name("payments/" + orderId) };
  const lic = uid ? await fs.get("licenses/" + uid) : null, L = lic ? lic.fields : {};
  const suspended = !!(L.suspended && L.suspended.booleanValue);
  const labMob = tail10(val(prof.mobile)), mobDiffers = by === "email" && phone.length === 10 && labMob.length === 10 && phone !== labMob;   // email matches but the mobile is another number: maybe someone typed a wrong email
  const safe = uid && by === "email" && !mobDiffers && !suspended && amount >= +plan.price;

  if (!safe) {   // cannot activate safely: leave it for the admin
    const why = !uid ? "Lab not found for this email/mobile" : by !== "email" ? "Matched by mobile number only. Check it is the right lab, then press Activate" : mobDiffers ? "Email matches this lab but the payer mobile is different. Check in Cashfree that the right lab paid, then press Activate" : suspended ? "Lab account is paused" : "Amount is less than the plan price";
    const r = await fs.commit([{ update: { ...payDoc, fields: fieldsOf({ ...common, uid, status: "pending", unmatched: !uid, matchedBy: by, note: why }) }, currentDocument: { exists: false } }]);
    return r.ok ? "saved pending: " + why : r.status === 409 ? "duplicate" : "commit failed " + r.status + " " + r.text;
  }

  // 3) extend the plan (from today, or from the current end date if still active)
  const curEnd = L.validUntil ? val(L.validUntil) : 0, base = curEnd > Date.now() ? curEnd : Date.now(), until = new Date(base + (+plan.days) * DAY);
  const writes = [
    { update: { ...payDoc, fields: fieldsOf({ ...common, uid, status: "approved", auto: true, approvedAt: now, validUntil: until }) }, currentDocument: { exists: false } },
    { update: { name: fs.name("licenses/" + uid), fields: fieldsOf({ code: "PAY-" + orderId, days: +plan.days, email: common.email, validUntil: until, activatedAt: now, paid: true }) }, updateMask: { fieldPaths: ["code", "days", "email", "validUntil", "activatedAt", "paid", "trial"] } }   // mask: keeps the lab's feature switches and pause flag; "trial" is cleared
  ];
  // the lab may already have pressed "I have paid": close that pending record so it is not activated twice
  const pend = (await fs.query("payments", "uid", uid)).filter(d => val(d.fields.status) === "pending" && val(d.fields.provider) === "cashfree" && val(d.fields.days) === +plan.days && !val(d.fields.auto))
    .sort((a, b) => (val(a.fields.createdAt) || 0) - (val(b.fields.createdAt) || 0))[0];
  if (pend) writes.push({ update: { name: pend.name, fields: fieldsOf({ status: "approved", approvedAt: now, validUntil: until, autoApproved: true, matchedOrder: orderId }) }, updateMask: { fieldPaths: ["status", "approvedAt", "validUntil", "autoApproved", "matchedOrder"] }, currentDocument: { exists: true } });
  const r = await fs.commit(writes);
  return r.ok ? "activated " + uid + " until " + until.toISOString() : r.status === 409 ? "duplicate" : "commit failed " + r.status + " " + r.text;
}


// ---------------- Admin: fix a lab's login (change email and/or set a new password) ----------------
// Called from the admin panel with the admin's own Firebase login token. The Worker checks that token itself,
// so nobody else can use this. It needs the same SA_JSON secret (the service account must be allowed to manage Firebase Authentication).
const ADMIN_EMAIL = "nikhilchaudhari807@gmail.com";
const ORIGINS = ["https://pathosathi.in", "https://www.pathosathi.in", "https://labreporting.github.io"];
const cors = req => { const o = req.headers.get("origin") || ""; return { "access-control-allow-origin": ORIGINS.includes(o) ? o : ORIGINS[0], "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "POST, OPTIONS", "vary": "origin" }; };
const reply = (req, obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: Object.assign({ "content-type": "application/json" }, cors(req)) });
const fromB64u = t => Uint8Array.from(atob(String(t).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(t).length / 4) * 4, "=")), c => c.charCodeAt(0));
async function adminEmailFromToken(idToken, projectId) {
  const parts = String(idToken || "").split("."); if (parts.length !== 3) throw new Error("Bad token");
  const head = JSON.parse(new TextDecoder().decode(fromB64u(parts[0]))), pay = JSON.parse(new TextDecoder().decode(fromB64u(parts[1])));
  if (head.alg !== "RS256" || !head.kid) throw new Error("Bad token");
  const jwks = (await (await fetch("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")).json()).keys || [];
  const jwk = jwks.find(k => k.kid === head.kid); if (!jwk) throw new Error("Bad token");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, fromB64u(parts[2]), enc.encode(parts[0] + "." + parts[1])))) throw new Error("Bad token");
  const now = Math.floor(Date.now() / 1000);
  if (pay.aud !== projectId || pay.iss !== "https://securetoken.google.com/" + projectId || !pay.sub || pay.exp < now || pay.iat > now + 300) throw new Error("Bad token");
  return String(pay.email || "").toLowerCase();
}
async function fixLogin(req, env) {
  if (!env.SA_JSON) return reply(req, { ok: false, error: "Worker secret SA_JSON is not set" }, 500);
  const sa = JSON.parse(env.SA_JSON);
  const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  let who; try { who = await adminEmailFromToken(auth, sa.project_id); } catch (e) { return reply(req, { ok: false, error: "Please log in again to the admin panel." }, 401); }
  if (who !== ADMIN_EMAIL) return reply(req, { ok: false, error: "Not allowed." }, 403);
  let b; try { b = await req.json(); } catch (e) { return reply(req, { ok: false, error: "Bad request" }, 400); }
  const uid = String(b.uid || ""), newEmail = String(b.newEmail || "").trim().toLowerCase(), newPass = String(b.newPassword || "");
  if (!/^[A-Za-z0-9]{10,40}$/.test(uid)) return reply(req, { ok: false, error: "Bad lab id" }, 400);
  if (!newEmail && !newPass) return reply(req, { ok: false, error: "Nothing to change" }, 400);
  if (newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail)) return reply(req, { ok: false, error: "The new email does not look right." }, 400);
  if (newPass && (newPass.length < 8 || newPass.length > 60)) return reply(req, { ok: false, error: "Password must be 8 to 60 characters." }, 400);
  const token = await accessToken(sa, "https://www.googleapis.com/auth/cloud-platform");
  const idt = "https://identitytoolkit.googleapis.com/v1/projects/" + sa.project_id, H = { authorization: "Bearer " + token, "content-type": "application/json" };
  const call = async (path, body) => { const r = await fetch(idt + path, { method: "POST", headers: H, body: JSON.stringify(body) }); let j = {}; try { j = await r.json(); } catch (e) {} return { ok: r.ok, j }; };
  const cur = await call("/accounts:lookup", { localId: [uid] });
  const me = cur.ok && cur.j.users && cur.j.users[0]; if (!me) return reply(req, { ok: false, error: "This lab has no login account." }, 404);
  if (newEmail && newEmail !== String(me.email || "").toLowerCase()) {
    const other = await call("/accounts:lookup", { email: [newEmail] });
    if (other.ok && other.j.users && other.j.users[0] && other.j.users[0].localId !== uid) return reply(req, { ok: false, error: "This email is already used by another lab." }, 409);
  }
  const upd = { localId: uid, validSince: String(Math.floor(Date.now() / 1000)) };   // validSince signs the lab out of every old session
  if (newEmail) upd.email = newEmail;
  if (newPass) upd.password = newPass;
  const u = await call("/accounts:update", upd);
  if (!u.ok) { const m = String((u.j.error && u.j.error.message) || ""); return reply(req, { ok: false, error: /EMAIL_EXISTS/.test(m) ? "This email is already used by another lab." : /WEAK_PASSWORD/.test(m) ? "Password is too weak." : "Firebase refused: " + (m || "error") + (/PERMISSION|403/i.test(m) ? ". Give the service account the role Firebase Authentication Admin." : "") }, 502); }
  let synced = [];
  if (newEmail) {   // keep the lab's own records in step with the new login email
    const fs = fsClient(sa, await accessToken(sa)), writes = [];
    const setEmail = d => writes.push({ update: { name: d, fields: fieldsOf({ email: newEmail }) }, updateMask: { fieldPaths: ["email"] }, currentDocument: { exists: true } });
    if (await fs.get("users/" + uid)) { setEmail(fs.name("users/" + uid)); synced.push("profile"); }
    if (await fs.get("licenses/" + uid)) { setEmail(fs.name("licenses/" + uid)); synced.push("plan"); }
    for (const d of await fs.query("usernames", "uid", uid)) { setEmail(d.name); synced.push("User ID"); }
    if (writes.length) { const c = await fs.commit(writes); if (!c.ok) return reply(req, { ok: true, email: newEmail, passwordSet: !!newPass, synced: [], warning: "Login changed, but the lab records could not be updated. Try again." }); }
  }
  return reply(req, { ok: true, email: newEmail || me.email, passwordSet: !!newPass, synced });
}


// Admin only: delete one lab completely (all its data, its login, its public links). Payment records are kept for accounts.
// Cloudflare's free plan allows about 50 outgoing requests per call, so this does a limited amount of work and answers
// {done:false}; the admin page then calls again until {done:true}. Every call continues from what is left.
async function deleteLab(req, env) {
  if (!env.SA_JSON) return reply(req, { ok: false, error: "Worker secret SA_JSON is not set" }, 500);
  const sa = JSON.parse(env.SA_JSON);
  const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  let who; try { who = await adminEmailFromToken(auth, sa.project_id); } catch (e) { return reply(req, { ok: false, error: "Please log in again to the admin panel." }, 401); }
  if (who !== ADMIN_EMAIL) return reply(req, { ok: false, error: "Not allowed." }, 403);
  let b; try { b = await req.json(); } catch (e) { return reply(req, { ok: false, error: "Bad request" }, 400); }
  const uid = String(b.uid || "");
  if (!/^[A-Za-z0-9]{10,40}$/.test(uid)) return reply(req, { ok: false, error: "Bad lab id" }, 400);
  let used = 3; const LIMIT = 30, left = () => used < LIMIT;   // 1 key fetch + 1 token + lookup below, then the budget
  const tok = await accessToken(sa, "https://www.googleapis.com/auth/cloud-platform");
  const H = { authorization: "Bearer " + tok, "content-type": "application/json" };
  const F = (url, o) => { used++; return fetch(url, o); };
  const idt = "https://identitytoolkit.googleapis.com/v1/projects/" + sa.project_id;
  const look = await F(idt + "/accounts:lookup", { method: "POST", headers: H, body: JSON.stringify({ localId: [uid] }) }); let lj = {}; try { lj = await look.json(); } catch (e) {}
  const me = look.ok && lj.users && lj.users[0];
  if (me && String(me.email || "").toLowerCase() === ADMIN_EMAIL) return reply(req, { ok: false, error: "This is the admin account. It cannot be deleted." }, 400);
  const root = `projects/${sa.project_id}/databases/(default)/documents`, base = "https://firestore.googleapis.com/v1/" + root;
  let removed = 0;
  const commitDeletes = async list => {
    for (let i = 0; i < list.length; i += 400) {
      const c = await F(base + ":commit", { method: "POST", headers: H, body: JSON.stringify({ writes: list.slice(i, i + 400).map(n => ({ delete: n })) }) });
      if (!c.ok) throw new Error("delete " + c.status);
    }
    removed += list.length;
  };
  // 1. everything under labs/{uid} (the lab's own data is one level deep: cases, tests, items ...)
  const lp = "labs/" + uid;
  const lc = await F(base + "/" + lp + ":listCollectionIds", { method: "POST", headers: H, body: JSON.stringify({ pageSize: 100 }) });
  if (!lc.ok) throw new Error("list " + lc.status);
  for (const c of (await lc.json()).collectionIds || []) {
    while (left()) {
      const rr = await F(base + "/" + lp + "/" + c + "?pageSize=300&showMissing=true", { headers: H }); if (!rr.ok) throw new Error("docs " + rr.status);
      const docs = ((await rr.json()).documents || []).map(d => d.name); if (!docs.length) break;
      await commitDeletes(docs);
    }
    if (!left()) return reply(req, { ok: true, done: false, removed });
  }
  // 2. records of this lab kept in other collections
  for (const [coll, field] of [["reports", "owner"], ["portal", "owner"], ["usernames", "uid"], ["staffLinks", "ownerUid"], ["notifications", "to"], ["support", "uid"]]) {
    while (left()) {
      const r = await F(base + ":runQuery", { method: "POST", headers: H, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: coll }], where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: { stringValue: uid } } }, limit: 300 } }) });
      if (!r.ok) throw new Error("query " + coll + " " + r.status);
      const docs = (await r.json()).filter(x => x.document).map(x => x.document.name); if (!docs.length) break;
      await commitDeletes(docs);
    }
    if (!left()) return reply(req, { ok: true, done: false, removed });
  }
  // 3. profile, plan and the lab document itself
  if (!left()) return reply(req, { ok: true, done: false, removed });
  await commitDeletes([`${root}/users/${uid}`, `${root}/licenses/${uid}`, `${root}/${lp}`]);
  // 4. the login account
  let authDeleted = false;
  if (me) {
    const d = await F(idt + "/accounts:delete", { method: "POST", headers: H, body: JSON.stringify({ localId: uid }) });
    if (!d.ok) { let j = {}; try { j = await d.json(); } catch (e) {} const m = String((j.error && j.error.message) || ""); return reply(req, { ok: false, partial: true, error: "Lab data is deleted, but the login could not be removed: " + (m || d.status) + (/PERMISSION|403/i.test(m + d.status) ? ". Give the service account the role Firebase Authentication Admin." : "") }, 502); }
    authDeleted = true;
  }
  return reply(req, { ok: true, done: true, authDeleted, removed });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.pathname === "/admin/delete-lab") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
      if (req.method !== "POST") return reply(req, { ok: false, error: "POST only" }, 405);
      try { return await deleteLab(req, env); } catch (e) { console.log("deleteLab error", e && e.message); return reply(req, { ok: false, error: "Server error [v2] while deleting (" + String(e && e.message).slice(0, 60) + "). Press Delete again to finish." }, 500); }
    }
    if (u.pathname === "/admin/fix-login") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
      if (req.method !== "POST") return reply(req, { ok: false, error: "POST only" }, 405);
      try { return await fixLogin(req, env); } catch (e) { console.log("fixLogin error", e && e.message); return reply(req, { ok: false, error: "Server error. Try again." }, 500); }
    }
    if (req.method === "GET") return new Response("PathoSathi payment webhook is running.", { status: 200 });
    if (req.method !== "POST" || u.pathname !== "/cashfree") return new Response("Not found", { status: 404 });
    const raw = await req.text(), ts = req.headers.get("x-webhook-timestamp") || "", sig = req.headers.get("x-webhook-signature") || "";
    if (!env.CASHFREE_SECRET || !env.SA_JSON) return new Response("Worker secrets are not set", { status: 500 });
    if (!safeEq(await hmacB64(env.CASHFREE_SECRET, ts + raw), sig)) return new Response("Bad signature", { status: 401 });
    try { const msg = await handle(raw, env); console.log(msg); return new Response("OK " + msg, { status: 200 }); }
    catch (e) { console.log("error", e && e.message); return new Response("Error", { status: 500 }); }   // 500: Cashfree will retry; duplicates are blocked by the payment record
  }
};
