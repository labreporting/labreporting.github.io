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

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const body = b64u(enc.encode(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/datastore", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3300 })));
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

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === "GET") return new Response("PathoSathi payment webhook is running.", { status: 200 });
    if (req.method !== "POST" || u.pathname !== "/cashfree") return new Response("Not found", { status: 404 });
    const raw = await req.text(), ts = req.headers.get("x-webhook-timestamp") || "", sig = req.headers.get("x-webhook-signature") || "";
    if (!env.CASHFREE_SECRET || !env.SA_JSON) return new Response("Worker secrets are not set", { status: 500 });
    if (!safeEq(await hmacB64(env.CASHFREE_SECRET, ts + raw), sig)) return new Response("Bad signature", { status: 401 });
    try { const msg = await handle(raw, env); console.log(msg); return new Response("OK " + msg, { status: 200 }); }
    catch (e) { console.log("error", e && e.message); return new Response("Error", { status: 500 }); }   // 500: Cashfree will retry; duplicates are blocked by the payment record
  }
};
