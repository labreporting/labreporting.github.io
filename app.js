"use strict";
/* ---------------- helpers ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const r2 = n => Math.round((+n || 0) * 100) / 100;
const inr = n => "₹" + r2(n).toLocaleString("en-IN", {maximumFractionDigits:2});
const rsPdf = n => "Rs. " + r2(n).toLocaleString("en-IN", {minimumFractionDigits:2, maximumFractionDigits:2});
// A result like 1,60,000 or 1,200 (thousand separators) is a number too; hex like 0x10 is not.
const num = v => { if (v === null || v === undefined) return null; let s = String(v).trim(); if (s === "") return null; if (/^[+-]?\d{1,3}(,\d{2,3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); if (/^[+-]?0[xob]/i.test(s)) return null; const n = Number(s); return isFinite(n) ? n : null; };
const pad = n => String(n).padStart(2, "0");
const ymd = d => { d = new Date(d); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const today = () => ymd(new Date());
const fmtDate = s => { if (!s) return ""; s = String(s); const d = new Date(s.length === 10 ? s + "T00:00:00" : s); return isNaN(d) ? s : d.toLocaleDateString("en-IN", {day:"2-digit", month:"short", year:"numeric"}); };
const fmtDT = s => { if (!s) return ""; const d = new Date(s); return fmtDate(s) + ", " + d.toLocaleTimeString("en-IN", {hour:"2-digit", minute:"2-digit"}); };
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const clean = o => JSON.parse(JSON.stringify(o));
const clone = o => JSON.parse(JSON.stringify(o));

/* ---------------- popups: notifications, confirm dialog, success popup ---------------- */
const POP_SVG = {
  ok: '<path d="m6 12.5 4 4 8-9"/>',
  err: '<path d="M12 7.5v5.5M12 16.6v.1"/>',
  warn: '<path d="M12 8v4.6M12 16.2v.1"/>',
  info: '<path d="M12 11v5.5M12 7.6v.1"/>',
  del: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  ask: '<path d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.1-1.5 2.1v.4M12 17.4v.1"/>'
};
const popIcon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${POP_SVG[k] || POP_SVG.info}</svg>`;
// toast(message, kind?, title?) - kind: "ok" (default) | "err" | "warn" | "info"
function toast(msg, kind, title) {
  const k = ["err", "warn", "info"].includes(kind) ? kind : "ok";
  let t = title, m = String(msg ?? "");
  if (!t) { const i = m.search(/[.:!?](\s|$)/); if (i > 0 && i < 70 && i < m.length - 2) { t = m.slice(0, i + (m[i] === "!" || m[i] === "?" ? 1 : 0)); m = m.slice(i + 1).trim(); } else { t = m.replace(/\.$/, ""); m = ""; } }
  const box = $("#toast"); if (!box) return;
  while (box.children.length >= 4) box.firstElementChild.remove();
  const el = document.createElement("div");
  el.className = "tst " + k; el.setAttribute("role", k === "err" ? "alert" : "status");
  const dur = { ok: 3.4, info: 4.5, warn: 5.5, err: 7 }[k];
  el.innerHTML = `<div class="tic">${popIcon(k)}</div><div class="tbody"><b></b>${m ? "<span></span>" : ""}</div><button class="tx" type="button" aria-label="Close">&times;</button><i class="tbar" style="animation-duration:${dur}s"></i>`;
  el.querySelector("b").textContent = t; if (m) el.querySelector("span").textContent = m;
  const close = () => { if (el.classList.contains("out")) return; el.classList.add("out"); setTimeout(() => el.remove(), 260); };
  el.querySelector(".tx").onclick = close; el.querySelector(".tbar").addEventListener("animationend", close);
  box.appendChild(el);
}
// confirmBox(message, okLabel?, {title}?) -> Promise<boolean>
// "My account" popup (the round letter button at the top right): the lab owner can correct their own name and mobile. Saving replaces the old values.
// The round button at the top right shows the first letter of the owner name (or the lab name, or the email).
function setAvatar() {
  const el = $("#tbAv"); if (!el) return;
  // Show the letter only when the real data is in (otherwise the letter changes L -> P -> A while loading). The last letter is remembered so a refresh shows it at once.
  const KEY = "pathosathi_avatar", P = S.profile || {};
  const known = S.status === "ready" || P.ownerName || P.labName;
  if (known) {
    const src = P.ownerName || (S.lab && S.lab.name) || P.labName || (S.user && S.user.email) || "";
    const ch = (Array.from(String(src).trim())[0] || "").toUpperCase();
    if (ch && (P.ownerName || S.status === "ready")) { el.textContent = ch; try { if (S.user) localStorage.setItem(KEY, S.user.uid + ":" + ch); } catch (e) { } return; }
  }
  let cached = ""; try { const v = String(localStorage.getItem(KEY) || ""); if (S.user && v.startsWith(S.user.uid + ":")) cached = v.slice(S.user.uid.length + 1); } catch (e) { }
  el.textContent = cached;
}
// A lab changes its own login email: it must type its password again, then a confirmation link goes to the NEW address. The old email keeps working until that link is opened.
function openChangeEmail() {
  if (!S.user || S.isStaff || S.isAdmin) return;
  const m = $("#modal");
  m.innerHTML = `<div class="mback"><div class="mbox" role="dialog" aria-modal="true" aria-labelledby="ceT" style="max-width:420px;text-align:left"><h3 id="ceT" style="margin:0 0 4px">Change login email</h3>
    <p class="small muted" style="margin:0 0 12px">We will send a confirmation link to your new email. Your current email works until you open that link.</p>
    <div class="form" style="display:grid;gap:10px"><label for="ce_new">New email<input id="ce_new" type="email" autocomplete="email" placeholder="name@example.com"></label>
    <label for="ce_pw">Your current password<input id="ce_pw" type="password" autocomplete="current-password"></label></div>
    <p class="small" id="ce_msg" role="alert" style="margin:10px 0 0;min-height:18px"></p>
    <div class="pact" style="margin-top:10px"><button class="btn ghost" id="ce_x" type="button">Close</button><button class="btn" id="ce_go" type="button">Send confirmation link</button></div></div></div>`;
  const close = () => { document.removeEventListener("keydown", key, true); m.innerHTML = ""; };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); close(); } };
  document.addEventListener("keydown", key, true);
  m.onclick = e => { if (e.target.classList.contains("mback")) close(); };
  const say = (t, bad) => { const el = $("#ce_msg"); el.textContent = t; el.style.color = bad ? "var(--danger,#c0392b)" : "var(--ok,#1a7f4b)"; };
  $("#ce_x").onclick = close; $("#ce_new").focus();
  $("#ce_go").onclick = async () => {
    const ne = $("#ce_new").value.trim().toLowerCase(), pw = $("#ce_pw").value;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ne)) return say("Enter a valid new email.", true);
    if (ne === String(S.user.email || "").toLowerCase()) return say("This is already your login email.", true);
    if (!pw) return say("Enter your current password.", true);
    const b = $("#ce_go"); b.disabled = true; say("Please wait…");
    try {
      await S.user.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(S.user.email, pw));
      await S.user.verifyBeforeUpdateEmail(ne);
      say("Link sent to " + ne + ". Open it (check Spam too) to finish. Until then, log in with your old email.");
      $("#ce_pw").value = ""; b.textContent = "Sent"; 
    } catch (e) {
      b.disabled = false; const c = (e && e.code) || "";
      say(/wrong-password|invalid-credential|invalid-login/.test(c) ? "Your password is wrong." : c === "auth/email-already-in-use" ? "This email is already used by another account." : c === "auth/too-many-requests" ? "Too many tries. Wait a few minutes and try again." : c === "auth/invalid-email" ? "Enter a valid new email." : "Could not send the link (" + (c || "error") + "). Check your internet and try again.", true);
    }
  };
}
// After the lab logs in with its NEW email (link confirmed), copy it into the lab's own records so payments and User ID login keep working.
async function emailSync() {
  try {
    if (!S.user || S.isStaff || S.isAdmin || !S.profile || !S.profile.email || S._emSync) return;
    const ne = String(S.user.email || "").toLowerCase(); if (!ne || String(S.profile.email).toLowerCase() === ne) return;
    S._emSync = true;
    await S.db.doc("users/" + S.user.uid).set({ email: ne }, { merge: true });
    const id = S.profile.loginId;
    if (id) { const r = S.db.doc("usernames/" + id), d = await r.get(); if (d.exists && d.data().uid === S.user.uid && String(d.data().email).toLowerCase() !== ne) { await r.delete(); await r.set({ uid: S.user.uid, email: ne }); } }
    toast("Your login email is now " + ne);
  } catch (e) { S._emSync = false; console.warn("emailSync", e); }
}
// One-time acknowledgement by the lab owner: default ranges are guidance, the lab and its pathologist are responsible for reports.
function ackCheck(tries = 0) {
  try {
    if (!S.user || S.isStaff || S.isAdmin || !S.profile || !S.profile.email || S.profile.ackRanges || S._ackShown) return;
    const m = $("#modal"); if (!m) return;
    if (m.innerHTML.trim()) { if (tries < 6) setTimeout(() => ackCheck(tries + 1), 4000); return; }
    S._ackShown = true;
    m.innerHTML = `<div class="mback"><div class="mbox" role="dialog" aria-modal="true" aria-labelledby="akT" style="max-width:440px;text-align:left"><h3 id="akT" style="margin:0 0 8px">Before you start</h3>
      <p class="small" style="margin:0 0 10px">PathoSathi is software that helps you make reports. The responsibility for the reports stays with your lab.</p>
      <label class="small" style="display:flex;gap:8px;align-items:flex-start;margin:0 0 12px"><input type="checkbox" id="ak_c" style="margin-top:3px"><span>I understand that the default normal ranges are general guidance only. My lab will check them against its own kit and method, and every report will be checked and approved by a qualified pathologist before it is given to a patient.</span></label>
      <div class="pact"><button class="btn" id="ak_ok" type="button" disabled>I agree and continue</button></div></div></div>`;
    $("#ak_c").onchange = () => { $("#ak_ok").disabled = !$("#ak_c").checked; };
    $("#ak_ok").onclick = async () => {
      const b = $("#ak_ok"); b.disabled = true;
      try { await S.db.doc("users/" + S.user.uid).set({ ackRanges: { at: firebase.firestore.FieldValue.serverTimestamp(), v: 1 } }, { merge: true }); m.innerHTML = ""; }
      catch (e) { b.disabled = false; toast("Could not save. Check your internet and try again.", "err"); }
    };
  } catch (e) { console.warn("ackCheck", e); }
}
function openAccountBox() {
  if (!S.user || S.isStaff || S.isAdmin) return;
  const m = $("#modal");
  m.innerHTML = `<div class="mback"><div class="mbox" role="dialog" aria-modal="true" aria-labelledby="acT" style="max-width:420px;text-align:left"><h3 id="acT" style="margin:0 0 4px">👤 My account</h3>
    <p class="small muted" style="margin:0 0 12px">Your own contact details. Support and payment matching use these. They are not printed on reports.</p>
    <div class="form" style="display:grid;gap:10px"><label for="ac_owner">Owner name<input id="ac_owner" maxlength="60" autocomplete="name"></label>
    <label for="ac_mob">Mobile (10 digits)<input id="ac_mob" type="tel" inputmode="numeric" pattern="[0-9]{10}" required></label></div>
    <p class="small" style="margin:10px 0 0">Login email: <b id="ac_em"></b> <button class="btn ghost sm" id="ac_chem" type="button" style="margin-left:6px">Change email</button></p>
    <div class="pact" style="margin-top:14px"><button class="btn ghost" id="ac_x" type="button">Cancel</button><button class="btn" id="ac_save" type="button">Save</button></div></div></div>`;
  $("#ac_owner").value = S.profile.ownerName || ""; $("#ac_mob").value = S.profile.mobile || ""; $("#ac_em").textContent = S.user.email || "";
  const close = () => { document.removeEventListener("keydown", key, true); m.innerHTML = ""; };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); close(); } };
  document.addEventListener("keydown", key, true);
  m.onclick = e => { if (e.target.classList.contains("mback")) close(); };
  $("#ac_x").onclick = close; $("#ac_owner").focus();
  $("#ac_chem").onclick = () => { close(); openChangeEmail(); };
  $("#ac_save").onclick = async () => {
    const owner = $("#ac_owner").value.trim().slice(0, 60), mob = $("#ac_mob").value.replace(/\D/g, "");
    if (mob.length !== 10) { toast("Mobile number must be exactly 10 digits.", "err"); $("#ac_mob").focus(); return; }
    const b = $("#ac_save"); b.disabled = true;
    try { await S.db.doc("users/" + S.user.uid).set({ ownerName: owner, mobile: mob }, { merge: true }); S.profile.ownerName = owner; S.profile.mobile = mob; setAvatar(); close(); toast("Your details are saved."); }
    catch (e) { b.disabled = false; toast("Could not save. Check your internet and try again.", "err"); }
  };
}
function confirmBox(msg, ok = "Delete", opt = {}) {
  return new Promise(res => {
    const m = $("#modal"), danger = /delete|remove|log ?out|pause|discard/i.test(ok);
    const title = opt.title || (danger ? (/log ?out/i.test(ok) ? "Log out?" : "Are you sure?") : "Please confirm");
    m.innerHTML = `<div class="mback"><div class="mbox pop" role="alertdialog" aria-modal="true" aria-labelledby="mTitle"><div class="picon ${danger ? "err" : "info"}">${popIcon(danger ? "del" : "ask")}</div><h3 id="mTitle"></h3><p></p><div class="pact"><button class="btn ghost" data-a="0" id="mCancel" type="button">Cancel</button><button class="btn ${danger ? "danger solid" : ""}" data-a="1" id="mOk" type="button"></button></div></div></div>`;
    m.querySelector("h3").textContent = title; m.querySelector("p").textContent = msg; $("#mOk").textContent = ok;
    const done = v => { document.removeEventListener("keydown", key, true); const b = m.querySelector(".mback"); if (b) b.classList.add("out"); setTimeout(() => { if (m.querySelector(".mback.out")) m.innerHTML = ""; }, 180); m.onclick = null; res(v); };
    const key = e => { if (e.key === "Escape") { e.preventDefault(); done(false); } else if (e.key === "Enter" && !danger) { e.preventDefault(); done(true); } };
    document.addEventListener("keydown", key, true);
    (danger ? $("#mCancel") : $("#mOk")).focus();
    m.onclick = e => { const a = e.target.dataset && e.target.dataset.a; if (a != null) done(a === "1"); else if (e.target.classList.contains("mback")) done(false); };
  });
}
// successPop({ title, msg, kind?, html?, actions: [{ label, primary?, fn? }] }) - big popup with an animated tick
function successPop(o) {
  const m = $("#modal"), k = o.kind || "ok";
  const acts = (o.actions && o.actions.length ? o.actions : [{ label: "OK", primary: true }]);
  const icon = k === "ok" ? `<svg class="tick" viewBox="0 0 52 52"><circle cx="26" cy="26" r="23" fill="none"/><path fill="none" d="M15 27l7 7 15-16"/></svg>` : popIcon(k);
  m.innerHTML = `<div class="mback"><div class="mbox pop big" role="dialog" aria-modal="true" aria-labelledby="mTitle"><button class="tx mx" type="button" aria-label="Close" data-x="1">&times;</button><div class="picon ${k} lg">${icon}</div><h3 id="mTitle"></h3>${o.msg ? "<p></p>" : ""}${o.html || ""}<div class="pact col">${acts.map((a, i) => `<button class="btn ${a.primary ? "" : "ghost"}" type="button" data-i="${i}">${esc(a.label)}</button>`).join("")}</div></div></div>`;
  m.querySelector("h3").textContent = o.title || "Done"; if (o.msg) m.querySelector("p").textContent = o.msg;
  const close = () => { document.removeEventListener("keydown", key, true); const b = m.querySelector(".mback"); if (b) b.classList.add("out"); setTimeout(() => { if (m.querySelector(".mback.out")) m.innerHTML = ""; }, 180); m.onclick = null; };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); close(); } };
  document.addEventListener("keydown", key, true);
  m.onclick = e => {
    const b = e.target.closest("button");
    if (b && b.dataset.i != null) { const a = acts[+b.dataset.i]; close(); if (a.fn) a.fn(); return; }
    if ((b && b.dataset.x) || e.target.classList.contains("mback")) close();
  };
  const first = m.querySelector(".pact .btn"); first && first.focus();
}

/* ---------------- state ---------------- */
const S = { app:{}, db:null, dl:null, user:null, isAdmin:false, license:null, licState:"loading", profile:{}, adm:null, cases:[], tests:[], packages:[], doctors:[], bookings:[], tickets:[], staff:[], labUid:null, isStaff:false, staffRole:"", expenses:[], items:[], stockin:[], stocklog:[], lab:{}, got:{cases:false, tests:false, lab:false}, status:"loading", readOnly:false };
let dirty = false;
const lp = path => "labs/" + (S.labUid || S.user.uid) + "/" + path; // every lab keeps its own data
const LIVE_LIMIT = 300; // keeps Firebase free-plan reads low

function errMsg(e) {
  const c = e && e.code;
  if (c === "permission-denied" && S.isStaff) return "You do not have permission to change this. Ask the lab owner.";
  if (c === "permission-denied") return "Your plan is not active, so changes can't be saved. Open Plan & Activation and enter an activation code.";
  if (c === "resource-exhausted") return "Firebase daily free limit reached. Try again tomorrow or upgrade the Firebase plan.";
  if (c === "unauthenticated") return "You are logged out. Log in again.";
  return "Could not save" + (c ? " (" + c + ")" : "") + ". Check your internet and try again. If it keeps happening, open Help & Support > Check my connection.";
}
/* ---------------- offline: writes are saved on this device first and uploaded when the internet returns ---------------- */
// Firestore keeps the write on the device and sends it later, but its promise only finishes once the server confirms.
// So when offline (or the server is slow) we stop waiting and treat the save as done.
let queuedToast = 0;
function waitSave(p) {
  return Promise.race([p, new Promise(res => setTimeout(() => {
    res("queued");
    // Show a small "uploading" strip at the top (not a popup) until the server confirms.
    S.hadQueued = true;
    if (navigator.onLine !== false) S.deadUntil = Date.now() + 45000;
    S.syncing = true; if (typeof renderBanner === "function") renderBanner();
    const done = () => { S.deadUntil = 0; S.syncing = false; if (typeof renderBanner === "function") renderBanner(); };
    p.then(done, e => { done(); console.error("Save failed after delay:", e); toast("A save did not reach the server and was undone: " + errMsg(e), "err"); });
    // No popup here: the orange "You are offline" strip at the top already says everything is saved on this device.
  }, isOffline() ? 350 : 2500))]);
}
// "Offline" also covers a connection that is switched on but does not answer: after a save is not confirmed in time, we work as offline for 45 seconds, so the next saves are instant.
function hideNotice() { try { localStorage.setItem("noticeSeen", S.app.notice || ""); } catch (e) {} renderBanner(); }
const isOffline = () => navigator.onLine === false || Date.now() < (S.deadUntil || 0);
async function put(path, data) {
  if (S.isStaff && S.staffRole === "viewer") { toast("You have view-only access. Ask the lab owner to change your role.", "warn"); return false; }
  if (!S.db) { toast("Database is not connected, so nothing can be saved.", "err"); return false; }
  try { await waitSave(S.db.doc(lp(path)).set(clean(data))); return true; }
  catch (e) {
    if (e && e.code === "unavailable") { try { await new Promise(r => setTimeout(r, 600 + Math.random()*600)); await S.db.doc(lp(path)).set(clean(data)); return true; } catch (e2) { e = e2; } }
    toast(errMsg(e), "err"); return false;
  }
}
async function del(path) {
  if (!S.db) return false;
  try { await waitSave(S.db.doc(lp(path)).delete()); return true; } catch (e) { toast(errMsg(e), "err"); return false; }
}
function saveFile(filename, data) {
  try {
    const blob = data instanceof Blob ? data : new Blob([data], { type: filename.endsWith(".csv") ? "text/csv;charset=utf-8" : "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { toast("Download failed: " + (e && e.message || "unknown error"), "err"); }
}

/* ---------------- domain ---------------- */
function money(c) {
  const sub = (c.tests || []).reduce((a, t) => a + Math.max(0, +t.price || 0), 0) + (c.packages || []).reduce((a, k) => a + Math.max(0, +k.price || 0), 0);
  const disc = Math.min(sub, Math.max(0, +c.discount || 0));
  const net = sub - disc;
  const paid = (c.payments || []).reduce((a, p) => a + Math.max(0, +p.amount || 0), 0);
  return { sub, disc, net, paid, due: Math.max(0, r2(net - paid)) };
}
function rangeOf(p, gender) {
  let lo = p.low, hi = p.high;
  if (gender === "Female") { if (num(p.lowF) !== null) lo = p.lowF; if (num(p.highF) !== null) hi = p.highF; }
  return { lo: num(lo), hi: num(hi) };
}
function refText(p, g) {
  if (p.ref && String(p.ref).trim()) return String(p.ref);
  const raw = k => (g === "Female" && num(p[k + "F"]) !== null) ? String(p[k + "F"]).trim() : (num(p[k]) !== null ? String(p[k]).trim() : null);
  const lo = raw("low"), hi = raw("high");
  if (lo !== null && hi !== null) return lo + " - " + hi;
  if (lo !== null) return "> " + lo;
  if (hi !== null) return "< " + hi;
  return "";
}
// Dropdown choices for a result. Uses the test's own choices; for kit / titre tests saved earlier without any choices it works them out from the normal text.
const TITRE_OPTS = "Negative, 1:20, 1:40, 1:80, 1:160, 1:320, 1:640, Positive";
function optsOf(p) {
  if (p.options && String(p.options).trim()) return String(p.options);
  if (p.head || p.calc || p.formula || num(p.low) !== null || num(p.high) !== null) return "";
  const r = String(p.ref || "").trim();
  if (/^<\s*1\s*:\s*\d+/.test(r)) return TITRE_OPTS;
  if (/^(negative|nil|not detected|absent)\b/i.test(r)) return "Negative, Positive";
  if (/^non[- ]?reactive/i.test(r)) return "Non-Reactive, Reactive";
  return "";
}
// Wrap text to a width using the CURRENT font, and cut words that are longer than a whole line (a long web link, say) so nothing runs out of the page.
function wrapText(doc, text, w) {
  const out = [];
  doc.splitTextToSize(String(text || ""), w).forEach(l => {
    if (doc.getTextWidth(l) <= w + 0.2) { out.push(l); return; }
    let cur = "";
    for (const ch of l) { if (doc.getTextWidth(cur + ch) > w) { out.push(cur); cur = ch; } else cur += ch; }
    if (cur) out.push(cur);
  });
  return out;
}
const noteLines = (doc, t, titled, w) => {
  const nt = String(t.note || "").trim(); if (!nt) return [];
  const parts = [];
  if (!titled && t.method && String(t.method).trim()) parts.push("Method : " + String(t.method).trim());
  parts.push(/^\s*1[.)]/.test(nt) ? "Note:\n" + nt : nt);
  return wrapText(doc, parts.join("\n"), w);
};
const kitTest = t => { const ps = (t.params || []).filter(p => !p.head && !p.formula); return ps.length > 0 && ps.every(p => { const o = optsOf(p); return o && isKitOpts(o); }); };   // rapid kit / card tests (Reactive, Negative…)
// a card/kit in the report: rapid tests only. Titre tests such as Widal (options like 1:80) or tests named Widal have no kit to paste.
const kitCard = t => kitTest(t) && !/widal|titre|titer/i.test(t.name || "") && !(t.params || []).some(p => /\d\s*:\s*\d/.test(optsOf(p) || ""));
const isKitOpts = o => /\b(negative|positive|reactive)\b/i.test(o);
const kitSelect = (pr, ti, pi) => {
  const o = optsOf(pr); if (!o || !isKitOpts(o)) return "";
  const list = o.split(",").map(x => x.trim()).filter(Boolean), cur = String(pr.value ?? "");
  if (cur && !list.includes(cur)) list.push(cur);
  return `<select id="v_${ti}_${pi}" data-ti="${ti}" data-pi="${pi}" aria-label="${esc(pr.name)} result"><option value="">Select result</option>${list.map(x => `<option value="${esc(x)}"${x === cur ? " selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
};
const NORMAL_TEXT = /^(negative|nil|absent|non[- ]?reactive|not detected|not seen|not found|normal|within normal limits|adequate)$/i;
function flagOf(p, g, v) {
  const s = String(v ?? "").trim(); if (!s) return "";
  const n = num(s);
  if (n === null) {
    const r = String(p.ref || "").trim(), tl = r.match(/^<\s*1\s*:\s*(\d+)/), tv = s.match(/^1\s*:\s*(\d+)$/);
    if (tl && tv) return +tv[1] >= +tl[1] ? "H" : "";                       // Widal-type titre at or above the limit
    if (tl && /^(positive|reactive)$/i.test(s)) return "A";
    return NORMAL_TEXT.test(r) && !NORMAL_TEXT.test(s) ? "A" : ""; } // abnormal text result
  const { lo, hi } = rangeOf(p, g);
  if (lo !== null && n < lo) return "L";
  if (hi !== null && n > hi) return "H";
  return "";
}
// Find the parameter a formula means. Exact name first; if the lab renamed it (e.g. "RBC Count" instead of "Total RBC Count"), match by meaning.
const PARAM_ALIASES = [["rbc", /(^|[^a-z])(r\.?\s?b\.?\s?c\.?|red\s*blood|red\s*cell|erythrocyte)/i], ["pcv", /(^|[^a-z])(p\.?\s?c\.?\s?v\.?|hct|h\.?\s?c\.?\s?t\.?|haematocrit|hematocrit|packed\s*cell)/i], ["hb", /(^|[^a-z])(hb|hgb|haemoglobin|hemoglobin)([^a-z]|$)/i]];
function findParam(params, name) {
  const nm = String(name).trim().toLowerCase(), real = params.filter(x => !x.head);
  let q = real.find(x => String(x.name).trim().toLowerCase() === nm); if (q) return q;
  const norm = t => String(t).toLowerCase().replace(/[^a-z0-9]/g, "");
  q = real.find(x => norm(x.name) === norm(name)); if (q) return q;
  for (const [, re] of PARAM_ALIASES) if (re.test(name)) { const c = real.filter(x => re.test(x.name) && !x.formula && !x.calc && !/\b(mean|mc[hv]|mchc|corpuscular|distribution|rdw|morpholog\w*|smear|film|indices)\b/i.test(x.name)); if (c.length === 1) return c[0]; if (c.length > 1) return c[0]; }
  return null;
}
// Formula like "{Bilirubin Total} - {Bilirubin Direct}" using other parameters of the same test.
function evalFormula(f, params) {
  let ok = true;
  const expr = String(f || "").replace(/\{([^}]+)\}/g, (m, name) => {
    const q = findParam(params, name);
    const n = q ? num(q.value) : null; if (n === null) ok = false; return "(" + n + ")";
  });
  if (!ok || !expr.trim() || !/^[\d\s.+\-*/()e]*$/.test(expr)) return null;
  try { const v = Function('"use strict";return (' + expr + ')')(); return isFinite(v) ? Math.round(v * 100) / 100 : null; } catch (e) { return null; }
}
// eGFR (CKD-EPI 2021, no race factor) from serum creatinine, age and sex. Adults only.
function egfrOf(params, p) {
  p = p || {}; const age = num(p.age);
  if (age === null || age < 18 || (p.ageUnit && !/^y/i.test(p.ageUnit))) return null;
  const q = (params || []).find(x => /creatinine/i.test(x.name) && !x.formula && !x.calc && !x.head); const sc = q ? num(q.value) : null;
  if (!sc || sc <= 0) return null;
  const F = p.gender === "Female", k = F ? 0.7 : 0.9, a = F ? -0.241 : -0.302;
  return Math.round(142 * Math.pow(Math.min(sc / k, 1), a) * Math.pow(Math.max(sc / k, 1), -1.2) * Math.pow(0.9938, age) * (F ? 1.012 : 1));
}
// Optional lab setting "Monocytes automatic": Monocytes = 100 - (Neutrophils + Lymphocytes + Eosinophils + Basophils). Off unless the lab turns it on.
const dlcFind = (params, key) => (params || []).find(x => !x.head && String(x.name).trim().toLowerCase().startsWith(key));
function dlcMonoVal(params) {
  const n = dlcFind(params, "neutrophil"), l = dlcFind(params, "lymphocyte"), e = dlcFind(params, "eosinophil"), b = dlcFind(params, "basophil");
  const v = [n, l, e].map(x => x ? num(x.value) : null); if (v.some(x => x === null)) return null;
  const r = Math.round((100 - v[0] - v[1] - v[2] - ((b && num(b.value)) || 0)) * 10) / 10; return r >= 0 ? r : null;
}
function dlcMark(tests) {
  const on = !!(S.lab && S.lab.dlcAuto === true);
  (tests || []).forEach(t => {
    const ps = t.params || [], m = dlcFind(ps, "monocyte");
    if (!m) return;
    if (!on) { if (m.dlcAuto) { delete m.dlcAuto; delete m.soft; delete m.manual; } return; }
    if (m.formula || m.calc || !dlcFind(ps, "neutrophil") || !dlcFind(ps, "lymphocyte") || !dlcFind(ps, "eosinophil")) return;
    m.dlcAuto = true; m.soft = true;
    if (String(m.value ?? "").trim() && !m.manual) m.manual = true;   // a value already saved in this report is never replaced
  });
}
// formula: always calculated (read-only). soft formula: filled automatically until the user types the machine value.
function applyFormulas(params, patient) {
  const changed = [];
  for (let pass = 0; pass < 2; pass++) params.forEach((pr, i) => {
    if (pr.head || (!pr.formula && !pr.calc && !pr.dlcAuto) || (pr.soft && pr.manual)) return;
    let v = pr.dlcAuto ? dlcMonoVal(params) : pr.calc === "egfr" ? egfrOf(params, patient) : evalFormula(pr.formula, params); if (v !== null && pr.soft) v = Math.round(v * 10) / 10; const s = v === null ? "" : String(v);
    if (String(pr.value ?? "") !== s) { pr.value = s; if (!changed.includes(i)) changed.push(i); }
  });
  return changed;
}
const isLocked = pr => !!((pr.formula && !pr.soft) || pr.calc);
// DLC should add up to 100 %
const DLC = ["neutrophils", "lymphocytes", "eosinophils", "monocytes", "basophils"];
function dlcTotal(params) {
  const q = DLC.map(n => (params || []).find(x => String(x.name).trim().toLowerCase() === n));
  if (!q[0] || !q[1]) return null;
  const v = q.map(x => x ? num(x.value) : null); if (v[0] === null || v[1] === null) return null;
  return Math.round(v.reduce((a, b) => a + (b || 0), 0) * 10) / 10;
}
// Group tests by department in the usual report order (unknown departments keep their first-seen order).
const DEPT_ORDER = ["haematology", "hematology", "biochemistry", "hormones / immunoassay", "hormones", "immunoassay", "immunology", "serology", "microbiology", "clinical pathology"];
function byDept(list, cat) {
  const seen = [];
  list.forEach(x => { const c = String(cat(x) || "").trim().toLowerCase(); if (!seen.includes(c)) seen.push(c); });
  const rank = x => { const c = String(cat(x) || "").trim().toLowerCase(), k = DEPT_ORDER.indexOf(c); return k >= 0 ? k : 100 + seen.indexOf(c); };
  return list.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map(o => o.x);
}
// A parameter with head:true is a sub-heading (e.g. "DIFFERENTIAL LEUCOCYTE COUNT"): no value, printed only if a filled row follows it.
const isHead = x => !!(x && x.head);
function pickRows(params) {
  const out = []; let h = null;
  (params || []).forEach(x => { if (isHead(x)) { h = x; return; } if (String(x.value ?? "").trim() === "") return; if (h) { out.push(h); h = null; } out.push(x); });
  return out;
}
const caseTest = (t, price, pkg) => ({ testId: t.id, name: t.name, code: t.code || "", category: t.category || "", price, method: t.method || "", note: t.note || "", ...(pkg ? { pkg } : {}), ...(t.outLab ? { outLab: t.outLab, outCost: Math.max(0, +t.outCost || 0) } : {}),
  params: (t.params || []).map(p => ({ ...p, value: "" })) });
let regId = null; // one registration form = one report, even if Save is pressed again
function nextRegNo() {
  const d = today(); const prefix = d.slice(2).replace(/-/g, "");
  let max = S.counter ? (+S.counter.n || 0) : 0;      // one running number for the whole lab: it never restarts each day
  S.cases.forEach(c => { if (c.regNo) { const n = parseInt(String(c.regNo).split("-")[1], 10); if (n > max) max = n; } });
  return prefix + "-" + String(max + 1).padStart(3, "0");
}
// Reg No = YYMMDD-NNN (NNN keeps counting up across days: 001, 002, 003 ...). Numbers come from one counter in the database (config/counter), taken inside
// the same transaction that saves the patient, so two computers can never get the same number and a
// number is never reused, even after a record is deleted.
async function saveCaseWithRegNo(id, c) {
  const prefix = today().slice(2).replace(/-/g, "");
  const localMax = () => { let m = 0; S.cases.forEach(x => { if (x.regNo) { const n = parseInt(String(x.regNo).split("-")[1], 10); if (n > m) m = n; } }); return m; };
  try {
    // No internet (or a connection that does not answer): skip the server check at once and save on this device. Waiting for the server made registering slow.
    if (isOffline()) { const e0 = new Error("offline"); e0.code = "unavailable"; throw e0; }
    const ref = S.db.doc(lp("config/counter")), caseRef = S.db.doc(lp("cases/" + id));
    const out = await Promise.race([S.db.runTransaction(async tx => {
      const snap = await tx.get(ref), csnap = await tx.get(caseRef), d = snap.exists ? snap.data() : {};
      if (csnap.exists) return csnap.data().regNo;              // this patient was already saved: never make a second report
      let n = Math.max(+d.n || 0, localMax()) + 1, regNo = "", free = false;
      for (let k = 0; k < 60 && !free; k++, n++) {              // every Reg No is also written once in regs/{regNo}; a taken number is skipped
        regNo = prefix + "-" + String(n).padStart(3, "0");
        free = !(await tx.get(S.db.doc(lp("regs/" + regNo)))).exists;
      }
      if (!free) throw new Error("no-free-regno");
      n--; const total = (+d.total || S.cases.length) + 1;
      tx.set(S.db.doc(lp("regs/" + regNo)), { caseId: id, at: new Date().toISOString() });
      tx.set(ref, { day: prefix, n, total });
      tx.set(caseRef, clean({ ...c, regNo, serial: total }));
      return regNo;
    }), new Promise((_, rej) => setTimeout(() => { S.deadUntil = Date.now() + 45000; const e1 = new Error("slow"); e1.code = "unavailable"; rej(e1); }, 4000))]);
    c.regNo = out; return true;
  } catch (e) {
    if (e && e.code === "permission-denied") { toast(errMsg(e), "err"); return false; }
    // Offline or busy: do not guess a number (that could repeat one). Ask to try again.
    if (isOffline() || (e && (e.code === "unavailable" || e.code === "failed-precondition"))) {
      // No internet: take the next number on this device. It is checked and reserved when the internet returns.
      c.regNo = nextRegNo(); c.offlineReg = true;
      try { await waitSave(S.db.doc(lp("cases/" + id)).set(clean({ ...c, serial: (S.cases.length || 0) + 1 }))); return true; } catch (e2) { toast(errMsg(e2), "err"); return false; }
    }
    toast("Could not get a Reg No. Nothing was saved. Please press Save again.", "err"); return false;
  }
}
const pname = p => p ? [p.title, p.name].filter(Boolean).join(" ") : "";
const ageSex = p => (p.age ? p.age + " " + (p.ageUnit || "Years") : "") + (p.gender ? " / " + p.gender : "");

/* ---------------- router ---------------- */
function cur() {
  const h = (location.hash || "#dashboard").slice(1);
  const i = h.indexOf("-");
  return i < 0 ? { name: h, arg: "" } : { name: h.slice(0, i), arg: h.slice(i + 1) };
}
const views = {};
const brandKey = "brand";
const cachedBrand = () => { try { const v = (localStorage.getItem(brandKey) || "").split("|"); return S.user && v[0] === S.user.uid ? v.slice(1).join("|") : ""; } catch (e) { return ""; } };
let DASH_SEEN = false;   // the dashboard entrance animation plays once per visit, not on every data refresh
function render() {
  if (PUB) return renderPublic();
  if (S.status === "verify") return;
  const r = cur();
  if (r.name !== "dashboard") DASH_SEEN = false;
  if (r.name === "admin") { location.replace("admin.html"); return; }
  document.body.classList.toggle("staffmode", !!S.isStaff);
  { const M = S.app.maintenance; if (M && M.on && S.user && !S.isAdmin && S.status !== "login") { $("#view").innerHTML = `<div class="card login" style="margin:60px auto;max-width:480px;text-align:center"><h1>🛠 Under maintenance</h1><p class="muted" style="white-space:pre-line">${esc(M.msg || "We are making the software better. Please try again in a little while.")}</p><div class="actions" style="justify-content:center"><button class="btn ghost" id="mt_re" type="button">Check again</button></div></div>`; $("#mt_re").onclick = () => location.reload(); renderBanner(); return; } }
  (window.FEATURES || []).filter(f => f.route).forEach(f => { const a = document.querySelector(`#nav [data-r="${f.k}"]`); if (a) a.style.display = featOn(f.k) ? "" : "none"; });
  if (S.user && (window.FEATURES || []).some(f => f.route && f.k === r.name && !featOn(f.k)) && !S.isAdmin) { location.hash = "dashboard"; return; }
  if (S.isStaff && ["activate", "settings", "staff", "summary", "expenses", "closing", "outsource", "certificate"].includes(r.name)) { location.hash = "dashboard"; return; }
  const fn = views[r.name] || views.dashboard;
  const navKey = { case: "cases", view: "cases", test: "tests", package: "tests" }[r.name] || (views[r.name] ? r.name : "dashboard");
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === navKey));
  const L = S.lab || {};
  const labName = L.name || cachedBrand() || S.profile.labName || "PathoSathi";
  $("#brandName").textContent = labName;
  { const lg = labLogo(S.lab || {}), bm = $("#brandMark"); if (lg) { if (bm.dataset.src !== lg) { bm.innerHTML = `<img src="${lg}" alt="Lab logo">`; bm.dataset.src = lg; } } else { bm.textContent = labName.trim().charAt(0).toUpperCase() || "L"; bm.dataset.src = ""; } }
  document.body.classList.toggle("auth", S.status === "login" || S.status === "noconfig");
  if ((S.status !== "loading" || S.user) && document.body.classList.contains("outwait")) document.body.classList.remove("outwait");
  renderBanner();
  $("#whoami").textContent = S.user ? S.user.email : "";
  $("#tbDate").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  setAvatar(); $("#tbAv").title = S.user ? S.user.email + (S.isStaff ? "" : " (click to edit your name and mobile)") : ""; $("#tbAv").style.cursor = S.isStaff ? "" : "pointer"; $("#tbAv").onclick = openAccountBox;
  renderPlanBox();
  try { bellUpdate(); } catch (e) {}
  $("#logoutBtn").style.display = S.user ? "" : "none";
  if (S.status === "login") { $("#view").innerHTML = loginView.html(); loginView.bind(); return; }
  // No plan, or the free demo has ended: only the Plan & Activation page opens (the server rules block saving too).
  if (S.isStaff && (S.licState === "none" || S.licState === "expired" || S.licState === "suspended")) { $("#view").innerHTML = `<div class="card login" style="margin:60px auto;max-width:460px;text-align:center"><h1>Lab plan not active</h1><p class="muted">The plan of <b>${esc((S.lab && S.lab.name) || "your lab")}</b> has ended or is paused. Please ask the lab owner to renew it. Then you can continue.</p></div>`; return; }
  if (S.user && !S.isAdmin && !S.isStaff && (S.licState === "none" || (S.licState === "expired" && isTrial())) && r.name !== "activate") { $("#view").innerHTML = views.activate.html(); views.activate.bind(); $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === "activate")); return; }
  if (S.status === "noconfig") { $("#view").innerHTML = `<div class="card login" style="margin:60px auto"><h1>Setup needed</h1><p>Firebase is not connected yet. Open <b>firebase-config.js</b> in your GitHub repo and paste your Firebase web config there. The steps are in README.md.</p></div>`; return; }
  if (S.user && !S.isAdmin && S.status === "loading" && !["activate", "help"].includes(r.name)) { $("#view").innerHTML = `<div class="card empty">Loading…</div>`; return; }   // no half-empty page (0 patients, wrong name) while the data arrives
  $("#view").innerHTML = fn.html(r.arg);
  fn.bind && fn.bind(r.arg);
  try { comboEnhance(); } catch (e) {}
  try { gaTrack(r.name); } catch (e) {}
  if (!S.isAdmin) [["wa", "#c_wa"], ["sms", "#c_sms"], ["labels", "#c_lab"]].forEach(([k, sel]) => { if (!featOn(k)) $$(sel).forEach(b => b.style.display = "none"); });
}
/* Suggestion lists (doctor name, department, supplier…): our own list in the page colours, with the chosen item marked. The browser's own white list is not used. */
function comboEnhance() {
  $$(".cbx").forEach(x => x.remove());
  $$("input[list]").forEach(inp => {
    const dl = document.getElementById(inp.getAttribute("list")); if (!dl) return;
    const opts = () => [...dl.options].map(o => o.value);
    inp.removeAttribute("list"); inp.setAttribute("autocomplete", "off");
    let box = null, idx = -1, items = [];
    const close = () => { if (box) { box.remove(); box = null; } idx = -1; };
    const pick = v => { inp.value = v; inp.dispatchEvent(new Event("input", { bubbles: true })); inp.dispatchEvent(new Event("change", { bubbles: true })); close(); };
    const open = filter => {
      const q = filter ? inp.value.trim().toLowerCase() : "";
      items = opts().filter(v => !q || v.toLowerCase().includes(q));
      if (!items.length) { close(); return; }
      if (!box) { box = document.createElement("div"); box.className = "cbx"; box.setAttribute("role", "listbox"); document.body.appendChild(box); box.addEventListener("mousedown", e => e.preventDefault()); box.addEventListener("click", e => { const d = e.target.closest(".cbx-i"); if (d) pick(items[+d.dataset.i]); }); }
      const r = inp.getBoundingClientRect(), below = innerHeight - r.bottom - 12, h = Math.min(260, items.length * 38 + 10);
      box.style.left = r.left + "px"; box.style.minWidth = r.width + "px"; box.style.maxHeight = Math.max(120, Math.min(260, below < h && r.top > below ? r.top - 16 : below)) + "px";
      if (below < h && r.top > below) { box.style.top = ""; box.style.bottom = (innerHeight - r.top + 4) + "px"; } else { box.style.bottom = ""; box.style.top = (r.bottom + 4) + "px"; }
      box.innerHTML = items.map((v, i) => `<div class="cbx-i${v === inp.value ? " on" : ""}${i === idx ? " hl" : ""}" role="option" data-i="${i}">${esc(v)}</div>`).join("");
      const on = box.querySelector(".on,.hl"); if (on) on.scrollIntoView({ block: "nearest" });
    };
    inp.addEventListener("focus", () => open(false));
    inp.addEventListener("click", () => { if (!box) open(false); });
    inp.addEventListener("input", () => { idx = -1; open(true); });
    inp.addEventListener("blur", () => setTimeout(close, 120));
    inp.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!box) open(false); if (!items.length) return; e.preventDefault(); idx = e.key === "ArrowDown" ? Math.min(items.length - 1, idx + 1) : Math.max(0, idx - 1); open(false); }
      else if (e.key === "Enter" && box && idx >= 0) { e.preventDefault(); e.stopPropagation(); pick(items[idx]); }
      else if (e.key === "Escape" && box) { e.stopPropagation(); close(); }
    });
  });
}
window.addEventListener("scroll", e => { if (!(e.target && e.target.classList && e.target.classList.contains("cbx"))) $$(".cbx").forEach(x => x.remove()); }, true);
/* ---------------- notifications bell ---------------- */
const seenKey = () => "notifSeen_" + (S.user ? S.user.uid : "");
const goneKey = () => "notifGone_" + (S.user ? S.user.uid : "");
const bellSeen = () => { try { return +localStorage.getItem(seenKey()) || 0; } catch (e) { return 0; } };
// A notification the lab owner has seen once is removed from that login's bell (on every device, kept in the lab's own user record).
const bellGone = () => { let a = []; try { a = JSON.parse(localStorage.getItem(goneKey()) || "[]") || []; } catch (e) {} return new Set([...a, ...((S.profile && S.profile.notifGone) || [])]); };
// Reminder made by the app itself (no admin action needed): shown to a lab on the free demo on the last day before it ends, and on the day it ends.
function demoReminder() {
  try {
    if (S.isAdmin || S.isStaff || !S.license || S.licState !== "active") return null;
    const end = tsMs(S.license.validUntil); if (!end || end <= nowMs()) return null;
    const d0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
    const diff = Math.round((d0(end) - d0(nowMs())) / DAY), when = fmtDate(new Date(end).toISOString());
    if (!isTrial()) {   // paid plan: reminder for the last 3 days (id carries the end date, so a renewed plan gets fresh reminders)
      if (diff < 0 || diff > 3) return null;
      const ymd = new Date(end).toISOString().slice(0, 10), left = diff === 0 ? "today" : diff === 1 ? "tomorrow" : "in " + diff + " days";
      return { id: "sys-plan-" + ymd + "-d" + diff, title: "⏰ Your plan ends " + left, message: `Your PathoSathi plan ends ${left} (${when}). Renew now so your lab keeps working without a break. The days you buy are added to your current plan, so nothing is lost.`, go: "#activate", createdAt: new Date().toISOString() };
    }
    if (diff === 1) return { id: "sys-demo-tomorrow", title: "⏰ Your free demo ends tomorrow", message: `Your free demo ends tomorrow (${when}). Please choose a plan now so your lab keeps working without a break. Your data is safe.`, go: "#activate", createdAt: new Date().toISOString() };
    if (diff === 0) return { id: "sys-demo-today", title: "⏰ Your free demo ends today", message: `Your free demo ends today (${when}). Please choose a plan now so your lab can keep adding patients and reports. Your data is safe.`, go: "#activate", createdAt: new Date().toISOString() };
  } catch (e) {}
  return null;
}
// "Congratulations" for a lab whose paid plan has just started (any way: payment, activation code or admin). It stays in the bell for 7 days or until marked read.
function planCongrats() {
  try {
    if (S.isAdmin || S.isStaff || !S.license || S.licState !== "active" || S.license.trial) return null;
    const at = tsMs(S.license.activatedAt), end = tsMs(S.license.validUntil); if (!at || !end || nowMs() - at > 7 * DAY || end <= nowMs()) return null;
    const days = +S.license.days || 0, nm = String((S.lab && S.lab.name) || (S.profile && S.profile.labName) || "your lab");
    return { id: "sys-congrats-" + at, title: "🎉 Congratulations! Your plan is active", message: `Thank you for choosing PathoSathi. ${nm} now has ${days ? "a " + days + "-day" : "an active"} plan, valid till ${fmtDate(new Date(end).toISOString())}. Your lab can now add patients, make reports and manage billing without any break. We are always here to help.`, createdAt: new Date(at).toISOString() };
  } catch (e) { return null; }
}
const bellList = () => { const g = bellGone(), r = demoReminder(), c = planCongrats(); return [...(c ? [c] : []), ...(r ? [r] : []), ...(S.notifs || [])].filter(x => !g.has(x.id)); };
function bellMarkGone(ids) {
  if (!ids.length || !S.user) return;
  const g = [...bellGone(), ...ids]; try { localStorage.setItem(goneKey(), JSON.stringify([...new Set(g)].slice(-300))); } catch (e) {}
  bellSyncGone(ids);
}
// Save the "read" list in the lab's own user record (so it survives logout / login / another device). Retried until it is saved; a failure is shown, never silent.
function bellSyncGone(ids) {
  if (!ids || !ids.length || !S.user || !S.db) return Promise.resolve();
  const ref = S.db.doc("users/" + S.user.uid), u = firebase.firestore.FieldValue.arrayUnion(...ids);
  return ref.set({ notifGone: u }, { merge: true }).catch(e => { console.warn("notifGone", e); try { toast("Could not save 'read' to the server: " + ((e && (e.code || e.message)) || "error")); } catch (x) {} });
}
// If some read notifications exist only on this device, push them to the server record once the profile is loaded.
function bellHeal() {
  try {
    if (!S.user || S.isAdmin || !S.profile || S.profile.__none) return;
    const have = new Set(S.profile.notifGone || []); let loc = []; try { loc = JSON.parse(localStorage.getItem(goneKey()) || "[]") || []; } catch (e) {}
    const miss = loc.filter(x => !have.has(x)); if (miss.length && !S._healing) { S._healing = true; bellSyncGone(miss).finally(() => { S._healing = false; }); }
  } catch (e) {}
}
function bellUpdate() {
  const b = $("#bellBtn"); if (!b) return;
  b.hidden = !S.user || S.isAdmin;
  const n = bellList().length, c = $("#bellN");
  c.hidden = !n; c.textContent = n > 9 ? "9+" : n;
  if (!$("#bellPanel").hidden) bellRender();
}
// Each notification stays until the lab owner presses "Mark read" (it is then removed from that login on every device).
function bellRender() {
  const p = $("#bellPanel"), L = bellList();
  p.innerHTML = `<div class="bh"><span>Notifications</span>${L.length > 1 ? `<button class="btn ghost sm" type="button" id="bellAll">Mark all read</button>` : ""}<button class="btn ghost sm" type="button" id="bellX" aria-label="Close">✕</button></div>` + (L.length ? L.map(x => `<div class="bi new">${x.title ? `<b>${esc(x.title)}</b>` : ""}<p>${esc(x.message || "")}</p><small>${esc(fmtDate(new Date(tsMs(x.createdAt) || Date.now()).toISOString()))}</small><div style="margin-top:6px;display:flex;gap:8px;flex-wrap:wrap">${x.go ? `<a class="btn sm" href="${esc(x.go)}">${/^sys-plan/.test(x.id) ? "Renew plan" : "Choose a plan"}</a>` : ""}<button class="btn ${x.go ? "ghost " : ""}sm" type="button" data-nr="${esc(x.id)}">Mark read</button></div></div>`).join("") : `<div class="bi" style="color:var(--muted)">No new notifications.</div>`);
  $("#bellX").onclick = () => { p.hidden = true; };
  p.querySelectorAll("a[href^='#']").forEach(a => { a.addEventListener("click", () => { p.hidden = true; }); });
  p.querySelectorAll("[data-nr]").forEach(b => { b.onclick = e => { e.stopPropagation(); bellMarkGone([b.dataset.nr]); bellUpdate(); }; });
  if ($("#bellAll")) $("#bellAll").onclick = e => { e.stopPropagation(); bellMarkGone(bellList().map(x => x.id)); bellUpdate(); };
}
document.addEventListener("click", e => {
  const p = $("#bellPanel"); if (!p) return;
  if (e.target.closest && e.target.closest("#bellBtn")) {
    if (p.hidden) { bellRender(); p.hidden = false; } else p.hidden = true;
    return;
  }
  if (!p.hidden && !(e.target.closest && e.target.closest("#bellPanel"))) p.hidden = true;
});
// When the lab changes its name, the old name must not stay anywhere in the database: the sign-up profile (admin list), staff links and the online copies of reports.
async function syncLabName(name) {
  try { if (S.user && (S.profile || {}).labName !== name) await waitSave(S.db.doc("users/" + S.user.uid).set({ labName: name }, { merge: true })); } catch (e) {}
  try { for (const m of (S.staff || [])) { const em = String(m.email || m.id || "").toLowerCase(); if (em) await waitSave(S.db.doc("staffLinks/" + em).update({ labName: name })).catch(() => {}); } } catch (e) {}
  try {
    const ids = (S.cases || []).filter(c => c.shareId).map(c => c.shareId);
    for (let i = 0; i < ids.length; i += 25) await Promise.all(ids.slice(i, i + 25).map(id => S.db.doc("reports/" + id).update({ "lab.name": name }).catch(() => {})));
  } catch (e) {}
}
// Puts the lab's own letterhead picture (and its spacing) into the online copies of recent reports, so a scanned QR opens the report on that letterhead.
async function syncLabLH(force) {
  try {
    if (!S.user || S.isStaff || S.isAdmin || !S.db || !S.got || !S.got.lab || !S.got.cases || navigator.onLine === false) return;
    const L = S.lab || {}, img = safeImg(L.lhImg); if (!img || img.length > 450000) return;
    const sig = (L.lhManual ? "m" : "a") + (L.lhTop || "") + "/" + (L.lhBottom || "") + ":" + img.length + ":" + img.slice(-24), key = "lhPubSync:" + S.user.uid;
    if (!force && localStorage.getItem(key) === sig) return;
    const ids = (S.cases || []).filter(c => c.shareId).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 300).map(c => c.shareId);
    const upd = { "lab.lhImg": img, "lab.lhManual": !!L.lhManual, "lab.lhTop": L.lhTop ?? 70, "lab.lhBottom": L.lhBottom ?? 40 };
    for (let i = 0; i < ids.length; i += 25) await Promise.all(ids.slice(i, i + 25).map(id => S.db.doc("reports/" + id).update(upd).catch(() => {})));
    localStorage.setItem(key, sig);
  } catch (e) {}
}
/* ---------------- install as an app (desktop and phone) ---------------- */
let deferredInstall = null;
const isStandalone = () => { try { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
const canInstall = () => !!S.user && !isStandalone() && (!!deferredInstall || isIOS());
const installHidden = () => { try { return Date.now() - (+localStorage.getItem("installHide") || 0) < 7 * 864e5; } catch (e) { return false; } };
async function doInstall() {
  if (deferredInstall) { const e = deferredInstall; deferredInstall = null; try { e.prompt(); await e.userChoice; } catch (x) {} renderBanner(); return; }
  if (isIOS()) successPop({ title: "Install on iPhone / iPad", msg: "1. Open this website in Safari.\n2. Tap the Share button (square with an arrow).\n3. Tap \"Add to Home Screen\".\n4. Tap Add. The app icon appears on your home screen.", actions: [{ label: "OK", primary: true }] });
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; if (S.user) renderBanner(); });
window.addEventListener("appinstalled", () => { deferredInstall = null; toast("App installed ✓"); renderBanner(); });
// Amount / quantity boxes never keep a negative number (the browser's min= is not enforced when a button is clicked).
document.addEventListener("change", e => { const t = e.target; if (t && t.tagName === "INPUT" && t.type === "number" && t.min !== "" && +t.min >= 0 && t.value !== "" && +t.value < +t.min) { t.value = t.min; toast("This value cannot be below " + t.min + ".", "err"); } });
// Mobile fields accept only digits, at most 10.
document.addEventListener("input", e => { const t = e.target; if (t && t.id && /^(r_mobile|e_mobile|sg_mobile|dc_mobile|bk_mobile|ac_mob)$/.test(t.id)) { const v = t.value.replace(/\D/g, "").replace(/^(\+?91|0)(?=\d{10})/, "").slice(0, 10); if (v !== t.value) t.value = v; } });
const badMobile = (v, need) => { const m = String(v || "").replace(/\D/g, ""); return (need || m) && m.length !== 10; };
window.addEventListener("beforeunload", e => { if (typeof dirty !== "undefined" && dirty) { e.preventDefault(); e.returnValue = ""; } });
/* ---- log out and remove this lab's data from the device (unless offline work is still waiting to upload) ---- */
async function secureLogout() {
  const db = S.db; let pending = false;
  try { await Promise.race([db.waitForPendingWrites(), new Promise((_, r) => setTimeout(r, 2500))]); } catch (e) { pending = true; }
  try { Object.keys(localStorage).filter(k => k.startsWith("staffmap:")).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  if (pending) { if (!(await confirmBox("Some offline work has not uploaded yet. If you log out now, it stays safe on this device and uploads when you log in again with internet. Log out?", "Log out"))) return; }
  // Log out at once: the login page opens immediately. The copy of this lab's data kept on the device is removed when a DIFFERENT lab logs in next (see the login handler), so nothing is shown twice and there is no reload.
  try { if (S.user && !pending) localStorage.setItem("ps_wipe", S.user.uid); } catch (e) { }
  await firebase.auth().signOut();
}
/* ---- back online: upload queued work, then check Reg Nos that were taken offline ---- */
async function fixOfflineRegs() {
  if (!S.user || !S.db || isOffline()) return;
  const mine = S.cases.filter(c => c.offlineReg);
  for (const c of mine) {
    try {
      const clash = S.cases.some(x => x.id !== c.id && x.regNo === c.regNo && String(x.createdAt) <= String(c.createdAt));
      if (clash) await reassignRegNo(c);                                   // another report already has this number: give this one a new one
      else await S.db.runTransaction(async tx => { const r = S.db.doc(lp("regs/" + c.regNo)), s = await tx.get(r); if (s.exists && s.data().caseId !== c.id) throw new Error("taken"); tx.set(r, { caseId: c.id, at: new Date().toISOString() }); });
      await S.db.doc(lp("cases/" + c.id)).update({ offlineReg: firebase.firestore.FieldValue.delete() });
    } catch (e) { if (e && e.message === "taken") { try { await reassignRegNo(c); await S.db.doc(lp("cases/" + c.id)).update({ offlineReg: firebase.firestore.FieldValue.delete() }); } catch (x) {} } }
  }
}
window.addEventListener("offline", () => { renderBanner(); });
window.addEventListener("online", async () => {
  S.deadUntil = 0;
  if (!S.user || !S.db) return;
  S.syncing = true; renderBanner();
  // The "uploaded" message only when something was really waiting, and not more than once in 5 minutes (a weak connection goes on and off many times).
  try { await Promise.race([S.db.waitForPendingWrites(), new Promise((_, r) => setTimeout(r, 20000))]); if (S.hadQueued && Date.now() - (S.upToast || 0) > 300000) { S.upToast = Date.now(); toast("Back online. All offline work is uploaded ✓"); } S.hadQueued = false; } catch (e) {}
  S.syncing = false; renderBanner();
  setTimeout(fixOfflineRegs, 2500);
});
if ("serviceWorker" in navigator && location.protocol === "https:") {
  // When a new version of the website is published, the page updates itself (once, only when nothing is unsaved).
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  // A new version is ready: ask the user once (popup) instead of reloading by surprise. Clicking "Update now" reloads the app with the new version.
  const askUpdate = () => {
    if (reloaded || document.getElementById("updBar")) return;
    if (typeof PUB !== "undefined" && PUB) { reloaded = true; return location.reload(); }   // patients opening a report link just get the new version
    try { if (sessionStorage.getItem("ps_upd_later")) return; } catch (e) { }
    const bar = document.createElement("div"); bar.id = "updBar"; bar.setAttribute("role", "alertdialog"); bar.setAttribute("aria-label", "Update available");
    bar.innerHTML = '<div class="ub-t"><b>New update available</b><span>A new version of PathoSathi is ready. Update now to get the latest features and fixes.</span></div><div class="ub-b"><button type="button" class="btn sm" id="updGo">Update now</button><button type="button" class="btn ghost sm" id="updLater">Later</button></div>';
    document.body.appendChild(bar);
    document.getElementById("updLater").onclick = () => { try { sessionStorage.setItem("ps_upd_later", "1"); } catch (e) { } bar.remove(); };   // not asked again until the app is opened next time
    document.getElementById("updGo").onclick = async () => {
      if (typeof dirty !== "undefined" && dirty && !(await confirmBox("You have unsaved changes on this page. Update anyway? (They will be lost.)", "Update"))) return;
      reloaded = true; document.getElementById("updGo").disabled = true; document.getElementById("updGo").textContent = "Updating…"; location.reload();
    };
  };
  const quietReload = () => { if (reloaded) return; reloaded = true; const go = () => { const h = location.hash || ""; if ((typeof dirty !== "undefined" && dirty) || /^#(register|case|test|package|settings|bookings|expenses|doctors|staff|help|activate)/.test(h) || document.querySelector("#modal .mbox")) return setTimeout(go, 15000); location.reload(); }; setTimeout(go, 2000); };   // small update: reload quietly, only when nothing is being typed
  navigator.serviceWorker.addEventListener("controllerchange", async () => {
    if (!hadSW || reloaded) return;
    let notify = false; try { const t = await (await fetch("sw.js", { cache: "no-store" })).text(); notify = /const\s+NOTIFY\s*=\s*true\b/.test(t); } catch (e) { }
    if (notify) askUpdate(); else quietReload();   // important update -> ask (popup); otherwise reload quietly
  });
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => { r.update().catch(() => {}); setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000); let lastChk = Date.now(); document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastChk > 10 * 60 * 1000) { lastChk = Date.now(); r.update().catch(() => {}); } }); }).catch(() => {}));
}

// Optional Google Analytics (the software owner sets the ID in the admin panel). Only page names are sent,
// never patient names, report links or any lab data.
let gaOn = false;
function gaTrack(name) {
  const id = S.app && S.app.gaId; if (!id || !/^G-[A-Z0-9]{6,}$/.test(id) || PUB || (typeof PORTAL !== "undefined" && PORTAL)) return;
  if (!gaOn) {
    gaOn = true; window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
    const s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + id; document.head.appendChild(s);
    gtag("js", new Date()); gtag("config", id, { send_page_view: false, anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  }
  gtag("event", "page_view", { page_title: name, page_location: location.origin + location.pathname + "#" + name, page_path: "/" + name });
}
function renderBanner() {
  let msg = "";
  if (S.status === "loading") msg = "Loading your lab data…";
  else if (S.status === "slow") msg = "Your data can't be reached yet. Check your internet connection; the page will update by itself once it connects.";
  else if (S.status === "login" || S.status === "noconfig") msg = "";
  else if (S.status === "denied") msg = "Your account can't open this data yet. Enter your activation code under Plan & Activation.";
  else if (!S.isAdmin && S.licState === "expired" && isTrial()) msg = "TRIAL_ENDED";
  else if (!S.isAdmin && S.licState === "expired") msg = "Your plan ended on " + fmtDate(licEnd()) + ". You can still view old reports, but to add patients enter a new activation code under Plan & Activation.";
  else if (!S.isAdmin && S.licState === "suspended") msg = "This account has been paused by the software provider. Please contact them.";
  else if (S.status === "error") msg = "The connection to your data was lost. Reload the page to reconnect.";
  else if (S.got.tests && S.tests.length === 0) msg = "No tests are set up yet. Add your tests and rates under Tests & Rates before registering patients.";
  if (S.isStaff && S.status === "ready") msg = "";
  let noticeSeen = ""; try { noticeSeen = localStorage.getItem("noticeSeen") || ""; } catch (e) {}
  const notice = S.user && S.app.notice && noticeSeen !== S.app.notice ? `<div class="banner" style="background:var(--accent-soft);color:var(--accent);display:flex;gap:10px;justify-content:space-between;align-items:center"><span>${esc(S.app.notice)}</span><button type="button" aria-label="Close notice" onclick="hideNotice()" style="border:0;background:transparent;color:inherit;font-size:22px;line-height:1;cursor:pointer;padding:0 4px">&times;</button></div>` : "";
  let trial = "";
  if (!S.isAdmin && !S.isStaff && S.licState === "active" && isTrial() && S.status !== "loading") { const left = Math.max(1, Math.ceil((tsMs(S.license.validUntil) - nowMs()) / DAY)); trial = `<div class="banner trialbar"><span>🎁 <b>Free demo:</b> ${left} day${left === 1 ? "" : "s"} left. Subscribe now to keep using the software after the demo.</span><a class="btn sm" href="#activate">Subscribe</a></div>`; }
  if (!S.isAdmin && !S.isStaff && S.licState === "active" && !isTrial() && S.license && S.license.validUntil && S.status !== "loading") { const dl = Math.ceil((tsMs(S.license.validUntil) - nowMs()) / DAY); if (dl <= 7) trial = `<div class="banner trialbar end"><span>⏰ <b>Your plan ends ${dl <= 1 ? "today or tomorrow" : "in " + dl + " days"}.</b> Renew now so your lab keeps working without a break. Your remaining days are kept.</span><a class="btn sm" href="#activate">Renew</a></div>`; }
  if (S.isStaff && msg === "TRIAL_ENDED") msg = "";
  if (msg === "TRIAL_ENDED") { msg = ""; trial = `<div class="banner trialbar end"><span>⏰ <b>Your ${TRIAL_DAYS}-day free demo has ended.</b> Your data is safe. Choose a plan to continue adding patients.</span><a class="btn sm" href="#activate">Subscribe now</a></div>`; }
  const onDash = cur().name === "dashboard";
  const off = isOffline() ? (onDash ? `<div class="banner offbar">📴 <b>You are offline.</b> You can keep working. Everything is saved on this device and uploads by itself when the internet returns. QR / online report links start working after that upload.</div>` : "") : (S.syncing ? `<div class="banner instbar">🔄 Uploading your offline work…</div>` : "");
  const lb = +localStorage.getItem("lastBackup") || 0, bk = !S.isStaff && !S.isAdmin && S.status === "ready" && S.cases.length >= 5 && Date.now() - lb > 7 * 864e5 && !sessionStorage.getItem("bkHide") ? `<div class="banner instbar"><span>💾 <b>Take a backup.</b> Download your full data once a week (Settings > Download backup) so your records are always safe.</span> <button class="btn sm ghost" id="bkHide" type="button">Later</button></div>` : "";
  const inst = canInstall() && !installHidden() && S.status === "ready" ? `<div class="banner instbar"><span>📲 <b>Install the app</b> on your ${/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) ? "phone" : "computer"} for one-tap access, like a normal app.</span><span class="actions" style="gap:8px"><button class="btn sm" id="instNow" type="button">Install</button><button class="btn ghost sm" id="instLater" type="button" aria-label="Hide for now">Not now</button></span></div>` : "";
  $("#banner").innerHTML = off + bk + notice + trial + inst + (msg ? `<div class="banner">${esc(msg)}</div>` : "");
  if ($("#bkHide")) $("#bkHide").onclick = () => { try { sessionStorage.setItem("bkHide", "1"); } catch (e) {} renderBanner(); };
  if ($("#instNow")) { $("#instNow").onclick = doInstall; $("#instLater").onclick = () => { try { localStorage.setItem("installHide", String(Date.now())); } catch (e) {} renderBanner(); }; }
  { const ni = $("#navInstall"); if (ni) ni.style.display = canInstall() ? "" : "none"; }
}
function onData() {
  const r = cur();
  if (dirty && ["register", "case", "test", "package", "settings", "activate", "doctors", "expenses", "stock", "bookings", "staff", "help"].includes(r.name)) { renderBanner(); return; }
  if (r.name === "cases" && $("#caseRows")) { renderCaseRows(); renderBanner(); return; }
  if (r.name === "summary") { renderBanner(); return; }
  render();
}
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("#navInstall"); if (a) { e.preventDefault(); doInstall(); } });
window.addEventListener("hashchange", () => { dirty = false; window.scrollTo(0, 0); render(); });
document.addEventListener("keydown", e => {
  if (e.target && e.target.id === "gq" && e.key === "Enter") { listQ.q = e.target.value; listQ.st = "all"; listQ.date = ""; e.target.value = ""; if (location.hash === "#cases") render(); else location.hash = "cases"; }
});
const ICONS = {
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-5-5.5"/>',
  bill: '<path d="M6 4h12M6 9h12M14 20 7 13h3a4 4 0 0 0 0-9"/>',
  wallet: '<rect x="2" y="6" width="20" height="14" rx="2"/><path d="M2 10h20M16 15h2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  plus: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M17 6l3 3M14 9l2 2"/>',
  lab: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  x: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>'
};
const ic = (k, c) => `<i class="ic ${c}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[k] || ""}</svg></i>`;
const kpiI = (k, c, label, val, sub, cls) => `<div class="kpi ik ${cls || ""}">${ic(k, c)}<div><span>${label}</span><b>${val}</b>${sub ? `<em>${sub}</em>` : ""}</div></div>`;
const hello = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; };

/* ---------------- dashboard ---------------- */
views.dashboard = {
  html() {
    const t = today();
    const todays = S.cases.filter(c => c.date === t);
    let net = 0, coll = 0;
    todays.forEach(c => net += money(c).net);
    let collOld = 0;   // money received today for patients registered on an earlier day (their dues)
    S.cases.forEach(c => (c.payments || []).forEach(p => { if (p.at && ymd(p.at) === t) { coll += +p.amount || 0; if (c.date !== t) collOld += +p.amount || 0; } }));
    const pending = S.cases.filter(c => c.status !== "completed");
    const ready = todays.filter(c => c.status === "completed").length;
    const dues = S.cases.reduce((a, c) => a + money(c).due, 0);
    const dueN = S.cases.filter(c => money(c).due > 0).length;
    const recent = S.cases.slice(0, 8);
    const days = [];
    for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = ymd(d); const l = S.cases.filter(c => c.date === k); days.push({ k, n: l.length, amt: l.reduce((a, c) => a + money(c).net, 0), lab: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }) }); }
    const max = Math.max(1, ...days.map(d => d.amt));
    const week = days.reduce((a, d) => a + d.amt, 0), weekN = days.reduce((a, d) => a + d.n, 0);
    const tc = {}; S.cases.filter(c => c.date >= days[0].k).forEach(c => { (c.packages || []).forEach(k => tc["Package: " + k.name] = (tc["Package: " + k.name] || 0) + 1); (c.tests || []).filter(x => !x.pkg).forEach(x => tc[x.name] = (tc[x.name] || 0) + 1); });
    const top = Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 6), tmax = Math.max(1, ...top.map(x => x[1]));
    // extra cards for the right column (fills the empty space and gives owners useful numbers)
    const mm = t.slice(0, 7), modes = {}; let modeTot = 0;
    S.cases.forEach(c => (c.payments || []).forEach(p => { if (p.at && ymd(p.at) === t) { const k = p.mode || "Cash"; modes[k] = (modes[k] || 0) + (+p.amount || 0); modeTot += +p.amount || 0; } }));
    const modeList = Object.entries(modes).sort((a, b) => b[1] - a[1]);
    const testsToday = todays.reduce((a, c) => a + (c.tests || []).length, 0), avgBill = todays.length ? net / todays.length : 0;
    const dr = {}; S.cases.filter(c => c.date && c.date.slice(0, 7) === mm).forEach(c => { const n = String(c.patient?.refDoctor || "").trim(); if (n && !/^self$/i.test(n)) { dr[n] = dr[n] || { n: 0, amt: 0 }; dr[n].n++; dr[n].amt += money(c).net; } });
    const drTop = Object.entries(dr).sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    const monthNet = S.cases.filter(c => c.date && c.date.slice(0, 7) === mm).reduce((a, c) => a + money(c).net, 0), monthN = S.cases.filter(c => c.date && c.date.slice(0, 7) === mm).length;
    const dashStill = DASH_SEEN; DASH_SEEN = true;
    return `<div class="dash${dashStill ? " still" : ""}">
      <div class="top"><div><div class="hello">${hello()} <span class="wave">👋</span></div><h1>${esc(S.lab.name || cachedBrand() || S.profile.labName || "Dashboard")}</h1><div class="sub">Here's what's happening in your lab today</div></div>
        <div class="actions"><a class="btn ghost" href="#summary">View summary</a><a class="btn" href="#register">+ New Patient</a></div></div>
      <div class="kpis">
        ${kpiI("users", "c1", "Patients today", todays.length, ready + " report" + (ready === 1 ? "" : "s") + " ready")}
        ${kpiI("bill", "c2", "Billing today", inr(net), "Net after discount")}
        ${kpiI("wallet", "c3", "Collected today", inr(coll), collOld > 0 ? "Incl. " + inr(collOld) + " old dues" : "Cash, UPI & card")}
        ${kpiI("clock", "c4", "Reports pending", pending.length, pending.length ? "Results to enter" : "All done", pending.length ? "alert" : "")}
        ${kpiI("alert", "c5", "Total dues", inr(dues), dueN + " patient" + (dueN === 1 ? "" : "s"), dues > 0 ? "alert" : "")}
      </div>
      ${(() => { const l = lowItems(); return l.length ? `<div class="banner" style="margin-bottom:14px">⚠️ <b>Low stock:</b> ${l.slice(0, 5).map(x => esc(x.name)).join(", ")}${l.length > 5 ? " +" + (l.length - 5) + " more" : ""} · <a href="#stock" style="color:inherit;font-weight:700">Open Stock</a></div>` : ""; })()}
      <div class="quick">
        <a href="#register">${ic("plus", "c1")}<div>New patient<small>Register &amp; bill</small></div></a>
        <a href="#cases">${ic("file", "c2")}<div>Enter results<small>${pending.length} pending</small></div></a>
        <a href="#summary">${ic("chart", "c3")}<div>Reports &amp; profit<small>Daily / monthly</small></div></a>
        <a href="#tests">${ic("flask", "c6")}<div>Tests &amp; packages<small>${S.tests.length} tests</small></div></a>
      </div>
      <div class="grid3">
        <section class="card"><div class="top" style="margin-bottom:6px"><h2 style="margin:0">Last 7 days billing</h2><div class="small muted"><b>${inr(week)}</b> · ${weekN} patients</div></div>
          <div class="chart">${days.map(d => `<div class="bar ${d.lab === "Today" ? "today" : ""}" title="${esc(fmtDate(d.k))}: ${d.n} patients, ${inr(d.amt)}"><b>${d.amt ? inr(d.amt) : ""}</b><i style="height:${Math.round(d.amt / max * 120)}px"></i><span>${d.lab}</span></div>`).join("")}</div></section>
        <section class="card"><h2>Top tests this week</h2>${top.length ? `<div class="toplist">${top.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b><i><s style="width:${Math.round(v / tmax * 100)}%"></s></i></div>`).join("")}</div>` : `<div class="empty">No tests this week yet.</div>`}</section>
      </div>
      <div class="grid2">
        <section class="card"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">Recent patients</h2><a class="small" style="color:var(--accent);font-weight:700;text-decoration:none" href="#cases">View all →</a></div>${caseTable(recent, true)}</section>
        <div class="dcol">
        <section class="card"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">Pending reports</h2><span class="pill pending">${pending.length}</span></div>${pending.length ? caseTable(pending.slice(0, 10), true) : `<div class="empty">All reports are complete. 🎉</div>`}</section>
        <section class="card"><h2>Today at a glance</h2>
          <div class="glance"><div><b>${testsToday}</b><span>Tests done</span></div><div><b>${inr(Math.round(avgBill))}</b><span>Avg bill</span></div><div><b>${inr(monthNet)}</b><span>This month · ${monthN} patients</span></div></div>
          <div class="small muted" style="margin:12px 0 6px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;font-size:11px">Collected today by mode</div>
          ${modeList.length ? `<div class="toplist">${modeList.map(([k, v]) => `<div><span>${esc(k)}</span><b>${inr(v)}</b><i><s style="width:${Math.round(v / Math.max(1, modeTot) * 100)}%"></s></i></div>`).join("")}</div>` : `<div class="small muted">No payment received yet today.</div>`}</section>
        <section class="card"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">Top referring doctors</h2><span class="small muted">This month</span></div>
          ${drTop.length ? `<div class="toplist">${drTop.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v.n}</b><i><s style="width:${Math.round(v.n / drTop[0][1].n * 100)}%"></s></i></div>`).join("")}</div>` : `<div class="empty">No referred patients this month yet.</div>`}</section>
        </div>
      </div></div>`;
  },
  bind() { bindCaseClicks(); }
};
function caseTable(list, compact) {
  if (!list.length) return `<div class="empty">${S.got.cases ? "No patients yet. Register your first patient." : "Loading…"}</div>`;
  return `<div class="tbl-wrap"><table class="ctab"><thead><tr><th>Reg No</th><th>Patient</th>${compact ? "" : "<th>Mobile</th><th>Ref. By</th><th>Date</th>"}<th>Status</th><th class="num">Amount</th>${compact ? "" : "<th></th>"}</tr></thead><tbody>
    ${list.map(c => { const m = money(c); return `<tr class="click" data-id="${esc(c.id)}" tabindex="0">
      <td class="num c-reg" style="text-align:left">${esc(c.regNo)}</td>
      <td class="c-pt"><b>${esc(pname(c.patient || {}))}</b><div class="small muted">${esc(ageSex(c.patient || {}))}</div></td>
      ${compact ? "" : `<td class="c-mob">${esc(c.patient?.mobile)}</td><td class="c-ref">${esc(c.patient?.refDoctor)}</td><td class="small c-date">${esc(fmtDT(c.createdAt))}</td>`}
      <td class="c-st"><span class="pill ${c.status === "completed" ? "completed" : "pending"}">${c.status === "completed" ? "Ready" : "Pending"}</span>${m.due > 0 ? ` <span class="pill due">Due</span>` : ""}</td>
      <td class="num c-amt">${inr(m.net)}</td>${compact ? "" : `<td class="rowact" style="white-space:nowrap;text-align:right">${c.status === "completed" ? `<button class="btn ghost sm" type="button" data-act="rep" data-id="${esc(c.id)}">📄 Report</button> <button class="btn ghost sm" type="button" data-act="wa" data-id="${esc(c.id)}">WhatsApp</button>` : `<button class="btn sm" type="button" data-act="res" data-id="${esc(c.id)}">Enter results</button>`}</td>`}</tr>`; }).join("")}
  </tbody></table></div>`;
}
function bindCaseClicks() {
  $$("tr.click[data-id]").forEach(tr => {
    const go = () => location.hash = "case-" + tr.dataset.id;
    tr.onclick = go; tr.onkeydown = e => { if (e.key === "Enter") go(); };
  });
  // Quick buttons on each row: open the report, send it on WhatsApp, or go and enter results.
  $$("button[data-act]").forEach(b => b.onclick = async e => {
    e.stopPropagation(); const c = S.cases.find(x => x.id === b.dataset.id); if (!c) return;
    if (b.dataset.act === "res") { location.hash = "case-" + c.id; return; }
    if (b.dataset.act === "rep") { S.rvLH = undefined; location.hash = "view-" + c.id; return; }
    const cc = clone(c); await waSendFor(cc, async () => put("cases/" + cc.id, stripId(cc)));
  });
}

/* ---------------- register ---------------- */
let reg = null;
views.register = {
  html() {
    reg = { sel: [], pkgs: [], q: "", discType: "amt" }; regId = null;
    const doctors = [...new Set(S.doctors.map(d => d.name).concat(S.cases.map(c => c.patient?.refDoctor)).filter(Boolean))];
    return `
      <div class="top"><div><h1>New Patient</h1><div class="sub">Reg No will be <b class="num">${esc(nextRegNo())}</b></div></div></div>
      <form id="regForm" class="grid-reg" autocomplete="off">
        <div class="stack">
        <section class="card form">
          <h2>Patient details</h2>
          <div class="row" style="grid-template-columns:110px 1fr">
            <label for="r_title">Title<select id="r_title"><option>Mr.</option><option>Mrs.</option><option>Ms.</option><option>Miss</option><option>Master</option><option>Baby</option><option>Baby of</option><option>Dr.</option><option value="">—</option></select></label>
            <label for="r_name">Patient name *<input id="r_name" required placeholder="Full name"></label>
          </div>
          <div id="r_old" class="oldp" hidden></div>
          <div class="row">
            <label for="r_age">Age *<input id="r_age" type="number" min="0" step="1" required></label>
            <label for="r_unit">Age in<select id="r_unit"><option>Years</option><option>Months</option><option>Days</option></select></label>
            <label for="r_gender">Gender *<select id="r_gender"><option>Male</option><option>Female</option><option>Other</option></select></label>
          </div>
          <div class="row">
            <label for="r_mobile">Mobile<input id="r_mobile" type="tel" inputmode="numeric" pattern="[0-9]{10}" placeholder="10-digit number"></label>
            <label for="r_doc">Referred by<input id="r_doc" list="docList" placeholder="Dr. name or Self"></label>
          </div>
          <datalist id="docList">${doctors.map(d => `<option value="${esc(d)}">`).join("")}</datalist>
          <label for="r_addr">Address (optional)<input id="r_addr"></label>
          <div class="row">
            <label for="r_sample">Sample collected on<input id="r_sample" type="datetime-local" value="${esc(localDT(new Date()))}"></label>
            <label for="r_coll">Sample collection<select id="r_coll"><option>At Lab</option><option>Home Collection</option><option>Out Lab</option></select></label>
          </div>
        </section>
        <section class="card form">
            <h2>Billing</h2>
            <div id="billBox" class="bill"></div>
            <div class="row" style="grid-template-columns:repeat(4,minmax(0,1fr))">
              <label for="r_disc">Discount<input id="r_disc" type="number" min="0" step="any" value="0"></label>
              <label for="r_dtype">Type<select id="r_dtype"><option value="amt">₹ Amount</option><option value="pct">% Percent</option></select></label>
              <label for="r_paid">Paid now (₹)<input id="r_paid" type="number" min="0" step="any" value="0"></label>
              <label for="r_mode">Payment mode<select id="r_mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select></label>
            </div>
            <div class="actions">
              <button type="button" class="btn ghost sm" id="r_full">Mark fully paid</button>
            </div>
        </section>
        </div>
        <div class="stack sticky-tests">
          <section class="card form">
            <h2>Select tests</h2>
            <div class="selrow"><input id="r_q" class="search" type="search" placeholder="Search tests…" aria-label="Search tests"><div id="selChips" class="selchips" aria-label="Selected tests"></div></div>
            <div class="pick" id="pickList"></div>
          </section>
        </div>
        <div class="savebar">
          <div class="sb-sum" id="sb_sum">No tests selected</div>
          <div class="actions" style="margin:0">
            <button type="button" class="btn ghost" id="r_save2">Save only</button>
            <button type="submit" class="btn" id="r_save" data-go="results">Save &amp; enter results</button>
          </div>
        </div>
      </form>`;
  },
  bind() {
    renderPick(); renderBill();
    if (S.regPrefill) { const q = S.regPrefill; S.regPrefill = null; const set = (id, v) => { const el = $("#" + id); if (el && v) el.value = v; }; set("r_name", q.name); set("r_mobile", q.mobile); set("r_addr", q.address); set("r_coll", "Home Collection"); set("r_age", q.age); set("r_gender", q.gender); toast("Details filled from the booking. Add age and tests, then save.", "info"); }
    const f = $("#regForm");
    f.addEventListener("input", () => { dirty = true; });
    f.addEventListener("change", () => { dirty = true; });
    $("#r_q").oninput = e => { reg.q = e.target.value; renderPick(); };
    // Keyboard: type a test name, Up/Down arrows move through the list, Enter ticks the highlighted test (first match by default).
    $("#r_q").addEventListener("keydown", e => {
      if (e.isComposing || !["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)) return;
      const items = [...document.querySelectorAll("#pickList label")].filter(l => l.querySelector("input[type=checkbox]"));
      const mark = () => { items.forEach((l, k) => l.classList.toggle("kb", k === reg.kb)); const l = items[reg.kb], box = $("#pickList"); if (l && box) { const top = l.offsetTop - box.offsetTop, h = l.offsetHeight; if (top < box.scrollTop) box.scrollTop = top - 30; else if (top + h > box.scrollTop + box.clientHeight) box.scrollTop = top + h - box.clientHeight + 4; } };
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); e.stopPropagation(); if (!items.length) return;
        reg.kb = e.key === "ArrowDown" ? Math.min(items.length - 1, reg.kb + 1) : Math.max(0, reg.kb - 1); mark(); return;
      }
      if (e.key === "Escape") { if (reg.q) { e.preventDefault(); e.stopPropagation(); reg.q = ""; e.target.value = ""; renderPick(); } return; }
      if (e.key === "Enter" && items.length && (reg.q.trim() || reg.kb >= 0)) {
        e.preventDefault(); e.stopPropagation();
        const l = items[reg.kb >= 0 ? reg.kb : 0], cb = l && l.querySelector("input[type=checkbox]"); if (!cb) return;
        cb.checked = !cb.checked; cb.dispatchEvent(new Event("change"));
        reg.q = ""; e.target.value = ""; renderPick(); e.target.focus();   // clear the search so the next test can be typed
      }
    });
    /* earlier patients with the same name (or mobile): shown under the name box, tap to reuse the details */
    {
      const box = $("#r_old"); let list = [], hideFor = "";
      const nrm = x => String(x || "").toLowerCase().replace(/[^a-z0-9\u0900-\u097f ]+/g, " ").replace(/\s+/g, " ").trim();
      const people = () => {
        const mp = new Map();
        S.cases.forEach(c => {
          const p = c.patient || {}; if (!p.name) return;
          const mob = String(p.mobile || "").replace(/\D/g, ""), key = nrm(p.name) + "|" + mob;
          let g = mp.get(key); if (!g) { g = { p, n: 0, last: c.createdAt || "", nm: nrm(p.name), mob }; mp.set(key, g); }
          g.n++; if ((c.createdAt || "") > g.last) { g.last = c.createdAt || ""; g.p = p; }
        });
        return [...mp.values()];
      };
      const find = () => {
        const q = nrm($("#r_name").value), mq = $("#r_mobile").value.replace(/\D/g, "");
        const qw = q.split(" ").filter(Boolean);
        if (q.length < 2 && mq.length < 4) return [];
        return people().filter(g => {
          const byName = q.length >= 2 && qw.every(w => g.nm.split(" ").some(x => x.startsWith(w)));
          const byMob = mq.length >= 4 && g.mob.includes(mq);
          return byName || byMob;
        }).sort((x, y) => ((y.nm.startsWith(q) ? 1 : 0) - (x.nm.startsWith(q) ? 1 : 0)) || (y.last > x.last ? 1 : -1)).slice(0, 5);
      };
      const ini = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0] || "").join("").toUpperCase();
      const draw = () => {
        const key = nrm($("#r_name").value) + "|" + $("#r_mobile").value;
        if (hideFor === key) { box.hidden = true; return; }
        list = find();
        if (!list.length) { box.hidden = true; box.innerHTML = ""; return; }
        box.hidden = false;
        box.innerHTML = `<div class="oldp-h"><span>${list.length === 5 ? "Earlier patients" : list.length + " earlier patient" + (list.length > 1 ? "s" : "")} found. Tap one if it is the same person.</span><button type="button" class="oldp-x" data-x aria-label="Close list">✕</button></div>` +
          list.map((g, i) => { const p = g.p; return `<div class="oldp-r"><span class="oldp-av">${esc(ini(p.name))}</span><div class="oldp-t"><b>${esc(pname(p))}</b><small>${esc([p.age ? p.age + " " + (p.ageUnit || "Yrs") : "", p.gender, p.mobile].filter(Boolean).join(" · "))}${p.address ? " · " + esc(String(p.address).slice(0, 30)) : ""}</small><small class="oldp-m">Last visit ${esc(fmtDate(g.last))} · ${g.n} report${g.n > 1 ? "s" : ""}</small></div><div class="oldp-b"><button type="button" class="btn ghost sm" data-old="${i}">Old reports</button><button type="button" class="btn sm" data-use="${i}">Use details</button></div></div>`; }).join("") +
          `<div class="oldp-f">Different person? Just keep typing and ignore this list.</div>`;
      };
      box.addEventListener("click", e => {
        const bt = e.target.closest("button"); if (!bt) return;
        if (bt.hasAttribute("data-x")) { hideFor = nrm($("#r_name").value) + "|" + $("#r_mobile").value; box.hidden = true; return; }
        if (bt.dataset.old != null) { const g = list[+bt.dataset.old]; if (!g) return; listQ.q = g.p.mobile || g.p.name || ""; listQ.st = "all"; listQ.date = ""; location.hash = "#cases"; return; }
        if (bt.dataset.use != null) {
          const g = list[+bt.dataset.use]; if (!g) return; const p = g.p;
          $("#r_title").value = p.title || ""; $("#r_name").value = p.name || ""; $("#r_age").value = p.age || ""; $("#r_unit").value = p.ageUnit || "Years";
          $("#r_gender").value = p.gender || "Male"; $("#r_mobile").value = p.mobile || ""; $("#r_doc").value = p.refDoctor && p.refDoctor !== "Self" ? p.refDoctor : ($("#r_doc").value || ""); $("#r_addr").value = p.address || "";
          dirty = true; hideFor = nrm($("#r_name").value) + "|" + $("#r_mobile").value; box.hidden = true;
          toast("Details filled from " + pname(p) + ". Check the age, then add tests.", "ok"); $("#r_age").focus(); $("#r_age").select();
        }
      });
      $("#r_name").addEventListener("input", draw); $("#r_mobile").addEventListener("input", draw);
      $("#r_name").addEventListener("focus", draw);
    }
    $("#r_mobile").addEventListener("input", e => {
      const m = e.target.value.replace(/\D/g, ""); if (m.length !== 10 || $("#r_name").value.trim()) return;
      const old = S.cases.find(c => (c.patient?.mobile || "").replace(/\D/g, "") === m); if (!old) return;
      const p = old.patient;
      $("#r_title").value = p.title || ""; $("#r_name").value = p.name || ""; $("#r_age").value = p.age || ""; $("#r_unit").value = p.ageUnit || "Years";
      $("#r_gender").value = p.gender || "Male"; if (!$("#r_doc").value) $("#r_doc").value = p.refDoctor || ""; if (!$("#r_addr").value) $("#r_addr").value = p.address || "";
      toast("Old patient found: " + pname(p) + " (last visit " + fmtDate(old.createdAt) + ")");
    });
    ["r_disc", "r_dtype", "r_paid"].forEach(id => $("#" + id).addEventListener("input", renderBill));
    $("#r_dtype").addEventListener("change", renderBill);
    $("#r_full").onclick = () => { $("#r_paid").value = calcReg().net; renderBill(); };
    f.onsubmit = e => { e.preventDefault(); saveReg(true); };
    // Enter moves to the next box (name > age > gender > mobile > referred by > address > test search); it never saves by mistake.
    const ORDER = ["r_name", "r_age", "r_gender", "r_mobile", "r_doc", "r_addr", "r_q"], BILL = ["r_disc", "r_dtype", "r_paid", "r_mode"];
    f.addEventListener("keydown", e => {
      if (e.key !== "Enter" || e.isComposing) return;
      const t = e.target; if (!t || !/^(INPUT|SELECT)$/.test(t.tagName) || t.type === "checkbox" || t.type === "button") return;
      e.preventDefault();
      let i = ORDER.indexOf(t.id), list = ORDER;
      if (i < 0) { const j = ["r_title"].indexOf(t.id); if (j === 0) { $("#r_name").focus(); return; } if (["r_unit"].includes(t.id)) { $("#r_gender").focus(); return; } if (["r_sample", "r_coll"].includes(t.id)) { $("#r_q").focus(); return; } list = BILL; i = BILL.indexOf(t.id); }
      if (i < 0) return;
      if (list === BILL && i === BILL.length - 1) { saveReg(true); return; }   // Enter on the last billing box = Save & enter results
      const nx = $("#" + list[i + 1]); if (nx) { nx.focus(); if (nx.select && nx.tagName === "INPUT" && nx.type !== "datetime-local") try { nx.select(); } catch (x) {} }
    });
    $("#r_save2").onclick = () => { if (f.reportValidity()) saveReg(false); };
  }
};
function localDT(d) { return ymd(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function renderPick() {
  const q = reg.q.trim().toLowerCase();
  const list = S.tests.filter(t => !q || (t.name + " " + (t.category || "") + " " + (t.code || "")).toLowerCase().includes(q));
  if (!S.tests.length) { $("#pickList").innerHTML = `<div class="empty">No tests yet. <a href="#tests">Add tests</a></div>`; return; }
  if (!list.length) { $("#pickList").innerHTML = `<div class="empty">No test matches “${esc(reg.q)}”.</div>`; return; }
  let html = "", lastCat = null;
  const pks = S.packages.filter(k => !q || k.name.toLowerCase().includes(q));
  if (pks.length) { html += `<div class="cat">Packages</div>`; pks.forEach(k => { html += `<label><input type="checkbox" data-kid="${esc(k.id)}" ${reg.pkgs.includes(k.id) ? "checked" : ""}> <b>${esc(k.name)}</b><span class="price">${inr(k.price)}</span></label>`; }); }
  list.forEach(t => {
    const cat = t.category || "Other";
    if (cat !== lastCat) { html += `<div class="cat">${esc(cat)}</div>`; lastCat = cat; }
    html += `<label><input type="checkbox" data-tid="${esc(t.id)}" ${reg.sel.includes(t.id) ? "checked" : ""}> ${esc(t.name)}<span class="price">${inr(t.price)}</span></label>`;
  });
  $("#pickList").innerHTML = html;
  renderChips();
  reg.kb = q ? 0 : -1;   // keyboard highlight (Up/Down arrows in the test search box); first match is pre-selected while searching
  if (q) { const f1 = [...document.querySelectorAll("#pickList label")].find(l => l.querySelector("input[type=checkbox]")); if (f1) f1.classList.add("kb"); }
  $$("#pickList input[data-kid]").forEach(cb => cb.onchange = () => { dirty = true; const id = cb.dataset.kid; reg.pkgs = cb.checked ? [...reg.pkgs, id] : reg.pkgs.filter(x => x !== id); renderBill(); });
  $$("#pickList input[data-tid]").forEach(cb => cb.onchange = () => {
    dirty = true;
    const id = cb.dataset.tid;
    if (cb.checked) { if (!reg.sel.includes(id)) reg.sel.push(id); } else reg.sel = reg.sel.filter(x => x !== id);
    renderBill();
  });
}
function calcReg() {
  const pkgs = reg.pkgs.map(id => S.packages.find(k => k.id === id)).filter(Boolean);
  const inPkg = new Map(); pkgs.forEach(k => (k.testIds || []).forEach(id => { if (!inPkg.has(id)) inPkg.set(id, k.id); }));
  const tests = reg.sel.filter(id => !inPkg.has(id)).map(id => S.tests.find(t => t.id === id)).filter(Boolean);
  const pkgTests = [...inPkg.keys()].map(id => S.tests.find(t => t.id === id)).filter(Boolean).map(t => ({ t, pkg: inPkg.get(t.id) }));
  const sub = tests.reduce((a, t) => a + (+t.price || 0), 0) + pkgs.reduce((a, k) => a + (+k.price || 0), 0);
  const dv = Math.max(0, +($("#r_disc")?.value) || 0);
  const disc = r2(Math.min(sub, $("#r_dtype")?.value === "pct" ? sub * Math.min(dv, 100) / 100 : dv));
  const net = r2(sub - disc);
  const paid = Math.max(0, +($("#r_paid")?.value) || 0);
  return { tests, pkgs, pkgTests, sub, disc, net, paid, due: Math.max(0, r2(net - paid)) };
}
function renderChips() {
  const box = document.getElementById("selChips"); if (!box) return;
  const items = [...reg.pkgs.map(id => { const k = S.packages.find(x => x.id === id); return k ? { k: "kid", id, n: k.name } : null; }), ...reg.sel.map(id => { const t = S.tests.find(x => x.id === id); return t ? { k: "tid", id, n: t.name } : null; })].filter(Boolean);
  box.innerHTML = items.length ? `<div class="sc-h">${items.length} selected</div>` + items.map(x => `<span class="schip" title="${esc(x.n)}">${esc(x.n)}<button type="button" data-${x.k}="${esc(x.id)}" aria-label="Remove ${esc(x.n)}">×</button></span>`).join("") : "";
  box.querySelectorAll("button").forEach(bt => bt.onclick = () => {
    dirty = true;
    if (bt.dataset.tid) reg.sel = reg.sel.filter(x => x !== bt.dataset.tid); else reg.pkgs = reg.pkgs.filter(x => x !== bt.dataset.kid);
    renderPick(); renderBill();
  });
}
function renderBill() {
  renderChips();
  const b = calcReg();
  $("#billBox").innerHTML = (b.pkgs.length || b.tests.length ? b.pkgs.map(k => `<div><span><b>${esc(k.name)}</b> <span class="small muted">(${(k.testIds || []).length} tests)</span></span><span class="v">${inr(k.price)}</span></div>`).join("") + b.tests.map(t => `<div><span>${esc(t.name)}</span><span class="v">${inr(t.price)}</span></div>`).join("") : `<div class="muted">No tests selected yet.</div>`) +
    `<div style="border-top:1px solid var(--line);padding-top:6px;margin-top:4px"><span>Subtotal</span><b>${inr(b.sub)}</b></div>
     <div><span>Discount</span><b>− ${inr(b.disc)}</b></div>
     <div class="tot"><span>Net amount</span><b>${inr(b.net)}</b></div>
     <div><span>Balance due</span><b style="color:${b.due > 0 ? "var(--high)" : "var(--ok)"}">${inr(b.due)}</b></div>`;
  const sb = $("#sb_sum"), n = b.tests.length + b.pkgs.length;
  if (sb) sb.innerHTML = n ? `<span>${n} selected</span><b>Net ${inr(b.net)}</b><span style="color:${b.due > 0 ? "var(--high)" : "var(--ok)"}">${b.due > 0 ? "Due " + inr(b.due) : "Fully paid"}</span>` : `<span class="muted">No tests selected yet</span>`;
}
async function saveReg(goResults) {
  const name = $("#r_name").value.trim(), age = $("#r_age").value.trim();
  if (!name || age === "") { toast("Enter the patient's name and age.", "err"); return; }
  if (!/^\d{1,3}(\.\d+)?$/.test(age) || +age > 120) { toast("Check the age. It looks wrong.", "err"); return; }
  const mob = $("#r_mobile").value.replace(/\D/g, "");
  if (mob && mob.length !== 10) { toast("Mobile number must be exactly 10 digits (or leave it empty).", "err"); return; }
  const b = calcReg();
  if (!b.tests.length && !b.pkgs.length) { toast("Select at least one test or package.", "err"); return; }
  if (b.paid > b.net) { toast("Paid amount is more than the net amount.", "err"); return; }
  if (!regId) regId = newId();
  const now = new Date(), iso = now.toISOString(), id = regId;
  const c = {
    regNo: nextRegNo(), createdAt: iso, date: ymd(now),
    sampleColl: $("#r_coll").value,
    sampleAt: $("#r_sample").value ? new Date($("#r_sample").value).toISOString() : iso,
    patient: { title: $("#r_title").value, name, age, ageUnit: $("#r_unit").value, gender: $("#r_gender").value,
      mobile: $("#r_mobile").value.trim(), refDoctor: $("#r_doc").value.trim() || "Self", address: $("#r_addr").value.trim() },
    packages: b.pkgs.map(k => ({ id: k.id, name: k.name, price: +k.price || 0 })),
    tests: b.pkgTests.map(x => caseTest(x.t, 0, x.pkg)).concat(b.tests.map(t => caseTest(t, +t.price || 0))),
    discount: b.disc,
    payments: b.paid > 0 ? [{ amount: b.paid, mode: $("#r_mode").value, at: iso }] : [],
    status: "pending", remarks: ""
  };
  $("#r_save").disabled = true; $("#r_save2").disabled = true;
  const ok = await saveCaseWithRegNo(id, c);
  if (ok) {
    dirty = false; regId = null;
    if (goResults) { location.hash = "case-" + id; toast("Patient registered. Reg No " + c.regNo + " · enter the results below."); return; }
    location.hash = "cases";
    const m = money(c);
    // A small message instead of a popup: a busy lab registers many patients and a popup after each one slows the work.
    toast("Patient registered · " + pname(c.patient) + " · Reg No " + c.regNo + " · Bill " + inr(m.net) + (m.due > 0 ? " (due " + inr(m.due) + ")" : " (paid)"));
  }
  else { $("#r_save").disabled = false; $("#r_save2").disabled = false; }
}

/* ---------------- cases list ---------------- */
let listQ = { q: "", st: "all", date: "" };
// Gives a fresh, never-used Reg No to one existing report (used to clean up old duplicates).
async function reassignRegNo(cs) {
  const prefix = today().slice(2).replace(/-/g, "");
  return S.db.runTransaction(async tx => {
    const ref = S.db.doc(lp("config/counter")), snap = await tx.get(ref), d = snap.exists ? snap.data() : {};
    let n = Math.max(+d.n || 0, 0) + 1, regNo = "", free = false;
    S.cases.forEach(x => { if (x.regNo) { const k = parseInt(String(x.regNo).split("-")[1], 10); if (k >= n) n = k + 1; } });
    for (let k = 0; k < 60 && !free; k++, n++) { regNo = prefix + "-" + String(n).padStart(3, "0"); free = !(await tx.get(S.db.doc(lp("regs/" + regNo)))).exists && !S.cases.some(x => x.regNo === regNo); }
    if (!free) throw new Error("no-free-regno");
    n--;
    tx.set(S.db.doc(lp("regs/" + regNo)), { caseId: cs.id, at: new Date().toISOString() });
    tx.set(ref, { day: prefix, n, total: +d.total || S.cases.length });
    tx.update(S.db.doc(lp("cases/" + cs.id)), { regNo });
    return regNo;
  });
}
const dupRegs = () => { const m = {}; S.cases.forEach(c => { if (c.regNo) (m[c.regNo] = m[c.regNo] || []).push(c); }); return Object.values(m).filter(g => g.length > 1); };
views.cases = {
  html() {
    const dups = dupRegs();
    return `${dups.length ? `<div class="banner" style="background:var(--due-soft,#fdecea);color:#8a1c1c;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><span>⚠️ <b>${dups.length} Reg No${dups.length > 1 ? "s are" : " is"} used by more than one report</b> (${esc(dups.slice(0, 3).map(g => g[0].regNo).join(", "))}${dups.length > 3 ? "…" : ""}). Each Reg No should have only one report.</span><button class="btn sm" id="fixDup" type="button">Give new Reg Nos to the duplicates</button></div>` : ""}
      <div class="top"><div><h1>Patients &amp; Reports</h1><div class="sub">Search by name, mobile number or Reg No</div></div>
        <a class="btn" href="#register">+ New Patient</a></div>
      <section class="card">
        <div class="actions" style="margin-bottom:12px">
          <input id="l_q" class="search" type="search" placeholder="Search…" value="${esc(listQ.q)}" aria-label="Search patients">
          <div class="seg" id="l_st">
            ${[["all","All"],["pending","Pending"],["completed","Ready"],["due","Dues"]].map(([k,l]) => `<button type="button" data-k="${k}" class="${listQ.st===k?"on":""}">${l}</button>`).join("")}
          </div>
          <input id="l_date" type="date" value="${esc(listQ.date)}" style="max-width:170px" aria-label="Filter by date">
        </div>
        <div id="caseRows"></div>
      </section>`;
  },
  bind() {
    $("#fixDup") && ($("#fixDup").onclick = async () => {
      const g = dupRegs(); if (!(await confirmBox("The newer report in each pair will get a new Reg No. Printed copies of those reports will still show the old number. Continue?", "Fix numbers"))) return;
      $("#fixDup").disabled = true; let done = 0;
      try {
        for (const grp of g) { const list = grp.slice().sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt))); for (const cs of list.slice(1)) { const nr = await reassignRegNo(cs); cs.regNo = nr; done++; if (cs.shareId) { try { await S.db.doc("reports/" + cs.shareId).update({ "case.regNo": nr }); } catch (e) {} } } }
        successPop({ title: "Reg Nos fixed ✓", msg: done + " report" + (done === 1 ? "" : "s") + " got a new Reg No. Every Reg No now has one report.", actions: [{ label: "OK", primary: true }] });
      } catch (e) { toast("Could not finish (" + (e.code || e.message) + "). Try again.", "err"); }
      render();
    });
    renderCaseRows();
    { let tm; $("#l_q").oninput = e => { listQ.q = e.target.value; clearTimeout(tm); tm = setTimeout(renderCaseRows, 160); }; }
    $("#l_date").onchange = e => { listQ.date = e.target.value; renderCaseRows(); };
    $$("#l_st button").forEach(b => b.onclick = () => { listQ.st = b.dataset.k; $$("#l_st button").forEach(x => x.classList.toggle("on", x === b)); renderCaseRows(); });
  }
};
function renderCaseRows() {
  const q = listQ.q.trim().toLowerCase();
  const list = S.cases.filter(c => {
    if (listQ.st === "pending" && c.status === "completed") return false;
    if (listQ.st === "completed" && c.status !== "completed") return false;
    if (listQ.st === "due" && money(c).due <= 0) return false;
    if (listQ.date && c.date !== listQ.date) return false;
    if (q) { const p = c.patient || {}; const hay = [p.name, p.mobile, c.regNo, p.refDoctor].join(" ").toLowerCase(); if (!hay.includes(q)) return false; }
    return true;
  });
  $("#caseRows").innerHTML = caseTable(list.slice(0, 300), false) + (list.length > 300 ? `<p class="small muted">Showing 300 of ${list.length}. Narrow your search to see more.</p>` : "") +
    (S.cases.length >= LIVE_LIMIT ? `<p class="small muted">The list holds your latest ${LIVE_LIMIT} patients. Use Summary for older periods.</p>` : "");
  bindCaseClicks();
}

/* ---------------- case detail ---------------- */
let cw = null;
views.case = {
  html(id) {
    const c = S.cases.find(x => x.id === id);
    if (!c) return S.got.cases ? `<div class="card empty">This patient record was not found. It may have been deleted. <a href="#cases">Back to list</a></div>` : `<div class="card empty">Loading…</div>`;
    cw = clone(c); dlcMark(cw.tests);
    // Titre tests (Widal etc.) get an "Interpretation" line so the overall Positive / Negative can be given after the titres.
    (cw.tests || []).forEach(t => { const ps = t.params || []; if (ps.some(x => /^<\s*1\s*:\s*\d+/.test(String(x.ref || "").trim())) && !ps.some(x => /^interpretation$/i.test(x.name))) ps.push({ name: "Interpretation", unit: "", low: "", high: "", lowF: "", highF: "", ref: "Negative", options: "Negative, Positive", value: "" }); });
    const p = cw.patient || {}, m = money(cw);
    const g = p.gender;
    const prevCases = patientHistory(cw), pvCol = featOn("prevres") ? prevCases : [];
    const prevVal = (t, pr) => { for (const pc of pvCol) { const pt = (pc.tests || []).find(x => x.testId === t.testId || x.name === t.name); const pp = pt && (pt.params || []).find(x => x.name === pr.name); if (pp && String(pp.value ?? "").trim() !== "") return pp.value + " · " + fmtDate(pc.createdAt).replace(/ \d{4}$/, ""); } return ""; };
    const testsHtml = (cw.tests || []).map((t, ti) => `
      <div class="testhead"><div><h3>${esc(t.name)}</h3><span class="cat">${esc(t.category)}${t.method ? " · " + esc(t.method) : ""}${t.pkg ? " · in package" : ""}</span></div>
        <button type="button" class="btn danger sm" data-rm="${ti}" aria-label="Remove ${esc(t.name)}">Remove</button></div>
      ${(t.params || []).length ? `<div class="tbl-wrap"><table class="res"><thead><tr><th>Investigation</th><th>Result</th><th></th><th>Unit</th><th>Reference range</th>${pvCol.length ? "<th>Previous</th>" : ""}</tr></thead><tbody>
        ${t.params.map((pr, pi) => { if (isHead(pr)) return `<tr class="phead"><td colspan="${pvCol.length ? 6 : 5}">${esc(pr.name)}</td></tr>`; const f = flagOf(pr, g, pr.value); return `<tr class="${f}" id="row_${ti}_${pi}">
          <td>${esc(pr.name)}</td>
          <td class="val">${kitSelect(pr, ti, pi) || `<input id="v_${ti}_${pi}" data-ti="${ti}" data-pi="${pi}" value="${esc(pr.value)}" aria-label="${esc(pr.name)} result" autocomplete="off" autocorrect="off" spellcheck="false"${isLocked(pr) ? ` class="calc" readonly placeholder="auto" title="${pr.calc ? "Calculated from creatinine, age and sex" : "Calculated: " + esc(pr.formula)}"` : pr.soft ? ` class="soft" placeholder="auto" title="Calculated automatically. Type the machine value to replace it."` : ""}${optsOf(pr) ? ` list="dl_${ti}_${pi}"` : ""}>${optsOf(pr) ? `<datalist id="dl_${ti}_${pi}">${String(optsOf(pr)).split(",").map(o => o.trim()).filter(Boolean).map(o => `<option value="${esc(o)}">`).join("")}</datalist>` : ""}`}</td>
          <td class="flag" id="f_${ti}_${pi}">${f}</td>
          <td class="small muted">${esc(pr.unit)}</td>
          <td class="small">${esc(refText(pr, g))}</td>${pvCol.length ? `<td class="prev">${esc(prevVal(t, pr))}</td>` : ""}</tr>`; }).join("")}
      </tbody></table></div>${dlcTotal(t.params) !== null || (t.params || []).some(x => String(x.name).trim().toLowerCase() === "neutrophils") ? `<div class="dlcchk" id="dlc_${ti}"></div>` : ""}` : `<p class="small muted">This test has no parameters. Add them under Tests &amp; Rates.</p>`}`).join("");
    const avail = S.tests.filter(t => !(cw.tests || []).some(x => x.testId === t.id));
    return `
      <div class="top">
        <div><h1>${esc(pname(p))}</h1><div class="sub">Reg No <b class="num">${esc(cw.regNo)}</b> · ${esc(fmtDT(cw.createdAt))} ·
          <span class="pill ${cw.status === "completed" ? "completed" : "pending"}">${cw.status === "completed" ? "Report ready" : "Pending"}</span></div></div>
        <div class="actions">
          <button class="btn" id="c_pdf" title="Opens the report: choose letterhead, print, download, send on WhatsApp">📄 Open report</button>
          <button class="btn ghost" id="c_bill">Download bill</button>
          <button class="btn ghost" id="c_lab" title="Sticker labels for sample tubes, with barcode">Print sample labels</button>
          <span style="display:none"><button id="c_pdf2" type="button"></button><button id="c_wa" type="button"></button><button id="c_sms" type="button"></button><button id="c_link" type="button"></button></span>
        </div>
      </div>
      ${(() => { const ot = (cw.tests || []).filter(t => t.outLab); if (!ot.length || !(featOn("outsource") || S.isAdmin)) return ""; return `<div class="banner" style="background:var(--accent-soft);color:var(--accent);display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap"><span>🔬 <b>Outsourced:</b> ${ot.map(t => `${esc(t.name)} → ${esc(t.outLab)} <span class="small">(${esc((OUT_ST[((cw.out || {})[outKey(t.testId)] || {}).s || "todo"] || OUT_ST.todo)[1])})</span>`).join(", ")}</span><a class="btn ghost sm" href="#outsource">Open Outsource</a></div>`; })()}
      <div class="grid-reg grid-case">
        <div class="stack">
          <section class="card">
            <h2>Test results</h2>
            <p class="small muted" style="margin:-6px 0 12px">Values outside the reference range turn red (High) or blue (Low) and are marked on the report.</p>
            <div id="resBox">${testsHtml || `<div class="empty">No tests on this patient.</div>`}</div>
            ${avail.length ? `<div class="actions" style="margin-top:16px;align-items:flex-start"><div class="stack" style="gap:6px;flex:1 1 280px;max-width:420px"><input id="c_addQ" type="search" autocomplete="off" placeholder="🔍 Type to search a test to add…" aria-label="Search a test to add"><select id="c_addSel" style="max-width:100%;width:100%" aria-label="Add a test"><option value="">Select a test…</option>${avail.map(t => `<option value="${esc(t.id)}">${esc(t.name)} — ${inr(t.price)}</option>`).join("")}</select></div><button class="btn ghost sm" id="c_add" type="button">+ Add test</button></div>` : ""}
            <label for="c_rem" style="margin-top:16px">Remarks / interpretation (printed on report)<textarea id="c_rem">${esc(cw.remarks)}</textarea></label>
            ${featOn("advice") && window.buildAdvice ? `<div class="advbox"><label class="swrow" for="c_sumon" style="margin-bottom:8px"><input type="checkbox" id="c_sumon" ${cw.advice && cw.advice.sum ? "checked" : ""}><span><b>Print summary: which values are High and which are Low</b><small>A short list of the increased and decreased results with their normal range, on the last page.</small></span></label>
              <label class="swrow" for="c_advon"><input type="checkbox" id="c_advon" ${cw.advice && cw.advice.on ? "checked" : ""}><span><b>Print health advice on the last page of this report</b><small>What to eat and what to avoid, written from this patient's High / Low results. You can edit the text. Only this report is affected.</small></span></label>
              <div id="advBody" style="${cw.advice && cw.advice.on ? "" : "display:none"};margin-top:10px"><textarea id="c_adv" rows="11" aria-label="Health advice text">${esc((cw.advice && cw.advice.text) || "")}</textarea>
              <div class="actions" style="margin-top:8px"><button class="btn ghost sm" id="c_advgen" type="button">Write again from results</button><span class="small muted">Lines start with ## (heading), EAT:, AVOID:, NOTE:</span></div></div></div>` : ""}
            <div class="actions casebar">
              <button class="btn" id="c_done">${cw.status === "completed" ? "Save changes" : "Save &amp; mark report ready"}</button>
              ${cw.status === "completed" ? `<button class="btn ghost" id="c_reopen">Mark as pending</button>` : `<button class="btn ghost" id="c_save">Save draft</button>`}
            </div>
          </section>
        </div>
        <div class="stack">
          <section class="card">
            <h2>Patient</h2>
            <div class="pinfo">
              <div><span>Age / Sex</span><b>${esc(ageSex(p))}</b></div>
              <div><span>Mobile</span><b>${esc(p.mobile || "—")}</b></div>
              <div><span>Referred by</span><b>${esc(p.refDoctor || "—")}</b></div>
              <div><span>Sample collected</span><b>${esc(fmtDT(cw.sampleAt || cw.createdAt))}</b></div>
            </div>
            <details><summary>Edit patient details</summary>
              <div class="form" style="margin-top:10px">
                <div class="row" style="grid-template-columns:100px 1fr">
                  <label for="e_title">Title<select id="e_title">${["Mr.","Mrs.","Ms.","Miss","Master","Baby","Baby of","Dr.",""].map(x => `<option value="${x}" ${p.title===x?"selected":""}>${x||"—"}</option>`).join("")}</select></label>
                  <label for="e_name">Name<input id="e_name" value="${esc(p.name)}"></label>
                </div>
                <div class="row">
                  <label for="e_age">Age<input id="e_age" type="number" min="0" value="${esc(p.age)}"></label>
                  <label for="e_unit">Age in<select id="e_unit">${["Years","Months","Days"].map(x => `<option ${p.ageUnit===x?"selected":""}>${x}</option>`).join("")}</select></label>
                  <label for="e_gender">Gender<select id="e_gender">${["Male","Female","Other"].map(x => `<option ${p.gender===x?"selected":""}>${x}</option>`).join("")}</select></label>
                </div>
                <div class="row">
                  <label for="e_mobile">Mobile<input id="e_mobile" inputmode="numeric" value="${esc(p.mobile)}"></label>
                  <label for="e_doc">Referred by<input id="e_doc" value="${esc(p.refDoctor)}"></label>
                </div>
                <div><button class="btn ghost sm" type="button" id="e_save">Save patient details</button></div>
              </div>
            </details>
          </section>
          ${prevCases.length ? `<section class="card"><h2>Previous visits</h2><div class="tbl-wrap"><table><tbody>${prevCases.slice(0, 8).map(pc => `<tr class="click" data-id="${esc(pc.id)}" tabindex="0"><td class="small">${esc(fmtDate(pc.createdAt))}</td><td class="small">${esc((pc.tests || []).map(t => t.code || t.name).join(", "))}</td><td><span class="pill ${pc.status === "completed" ? "completed" : "pending"}">${pc.status === "completed" ? "Ready" : "Pending"}</span></td></tr>`).join("")}</tbody></table></div></section>` : ""}
          <section class="card">
            <h2>Payment</h2>
            <div class="bill">
              ${(cw.packages || []).map(k => `<div><span>Package: ${esc(k.name)}</span><span class="v">${inr(k.price)}</span></div>`).join("")}
              <div><span>Subtotal</span><b>${inr(m.sub)}</b></div>
              <div><span>Discount</span><b>− ${inr(m.disc)}</b></div>
              <div class="tot"><span>Net amount</span><b>${inr(m.net)}</b></div>
              <div><span>Paid</span><b>${inr(m.paid)}</b></div>
              <div><span>Balance due</span><b style="color:${m.due > 0 ? "var(--high)" : "var(--ok)"}">${inr(m.due)}</b></div>
            </div>
            ${(cw.payments || []).length ? `<div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Date</th><th>Mode</th><th class="num">Amount</th></tr></thead><tbody>${cw.payments.map(pm => `<tr><td class="small">${esc(fmtDT(pm.at))}</td><td>${esc(pm.mode)}</td><td class="num">${inr(pm.amount)}</td></tr>`).join("")}</tbody></table></div>` : ""}
            ${m.due > 0 ? `<div class="row" style="margin-top:14px">
              <label for="p_amt">Receive (₹)<input id="p_amt" type="number" min="0" step="any" value="${m.due}"></label>
              <label for="p_mode">Mode<select id="p_mode"><option>Cash</option><option>UPI</option><option>Card</option><option>Other</option></select></label>
            </div><div class="actions" style="margin-top:8px"><button class="btn sm" id="p_add" type="button">Record payment</button></div>` : ""}
            <details><summary>Change discount</summary>
              <div class="actions" style="margin-top:10px"><input id="d_amt" type="number" min="0" step="any" value="${m.disc}" style="max-width:140px" aria-label="Discount amount in rupees"><button class="btn ghost sm" id="d_save" type="button">Update discount</button></div>
            </details>
          </section>
          <div class="actions"><button class="btn danger sm" id="c_del">Delete this patient record</button></div>
        </div>
      </div>`;
  },
  bind() {
    if (!cw) return;
    const p = cw.patient || {};
    const g = () => cw.patient?.gender;
    bindCaseClicks();
    const showFlag = (ti, pi) => { const pr = cw.tests[ti].params[pi], f = flagOf(pr, g(), pr.value); $("#row_" + ti + "_" + pi).className = f; $("#f_" + ti + "_" + pi).textContent = f; };
    const dlcShow = ti => { const el = $("#dlc_" + ti); if (!el) return; const s = dlcTotal(cw.tests[ti].params); el.className = "dlcchk" + (s === null ? "" : s === 100 ? " ok" : " bad"); el.textContent = s === null ? "" : s === 100 ? "✓ DLC total = 100%" : "⚠ DLC total = " + s + "% (should be 100%)"; };
    const recalc = ti => { applyFormulas(cw.tests[ti].params || [], cw.patient).forEach(pi => { const el = $("#v_" + ti + "_" + pi); if (el) el.value = cw.tests[ti].params[pi].value; showFlag(ti, pi); if (el && /indirect/i.test(cw.tests[ti].params[pi].name) && num(cw.tests[ti].params[pi].value) < 0 && !cw.negWarn) { cw.negWarn = 1; toast("Direct bilirubin is more than Total. Please check the values.", "warn"); } if (el && num(cw.tests[ti].params[pi].value) >= 0) cw.negWarn = 0; }); dlcShow(ti); };
    (cw.tests || []).forEach((t, ti) => recalc(ti));
    $$("#resBox [data-ti]").forEach(inp => inp.oninput = () => {
      dirty = true;
      const ti = +inp.dataset.ti, pi = +inp.dataset.pi;
      const pr = cw.tests[ti].params[pi]; pr.value = inp.value;
      // Auto-filled value (soft formula): while the user is typing it must NOT jump back. Even when the box is emptied it stays empty until the user leaves the box; then the calculated value comes back.
      if (pr.soft) pr.manual = true;
      showFlag(ti, pi); recalc(ti);
    });
    $$("#resBox [data-ti]").forEach(inp => {
      const pr = () => cw.tests[+inp.dataset.ti].params[+inp.dataset.pi];
      inp.addEventListener("focus", () => { const p = pr(); if (p && p.soft && !p.manual) { const v0 = inp.value; setTimeout(() => { try { const q = pr(); if (document.activeElement === inp && q && !q.manual && inp.value === v0) inp.select(); } catch (e) {} }, 0); } });   // typing replaces the auto value at once
      inp.addEventListener("blur", () => { const p = pr(); if (p && p.soft && !String(inp.value).trim()) { delete p.manual; recalc(+inp.dataset.ti); } });
    });
    $$("#resBox [data-ti]").forEach(inp => inp.onkeydown = e => {
      if (e.key === "Enter") { e.preventDefault(); const all = $$("#resBox [data-ti]:not([readonly])"); const i = all.indexOf(inp); if (all[i + 1]) { const nx = all[i + 1]; nx.focus({ preventScroll: true }); try { nx.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (x) { nx.scrollIntoView(); } } else if (!e.repeat && i === all.length - 1 && $("#c_done") && !$("#c_done").disabled) $("#c_done").click(); }   // Enter on the very last result = Save & mark report ready
    });
    $("#c_rem").oninput = e => { dirty = true; cw.remarks = e.target.value; };
    if ($("#c_advon")) {
      const adv = () => { cw.advice = cw.advice || { on: false, sum: false, text: "" }; return cw.advice; };
      $("#c_sumon").onchange = e => { adv().sum = e.target.checked; dirty = true; };
      const gen = () => { adv().text = buildAdvice(cw, flagOf, pickRows, isHead); $("#c_adv").value = cw.advice.text; dirty = true; };
      $("#c_advon").onchange = e => { adv().on = e.target.checked; $("#advBody").style.display = e.target.checked ? "" : "none"; if (e.target.checked && !String(cw.advice.text || "").trim()) gen(); dirty = true; };
      $("#c_adv").oninput = e => { adv().text = e.target.value; dirty = true; };
      $("#c_advgen").onclick = async () => { if (String(adv().text || "").trim() && !(await confirmBox("Replace the text with new advice written from the current results? Your edits will be lost.", "Replace"))) return; gen(); };
    }
    clearInterval(S.autoT); S.autoT = setInterval(async () => { if (dirty && cw && location.hash.indexOf("case") >= 0 && cw.status !== "completed") { if (await put("cases/" + cw.id, stripId(cw))) dirty = false; } }, 20000);   // silent draft save, also without internet (kept on this device, uploaded later)
    const saveCase = async (msg) => { const ok = await put("cases/" + cw.id, stripId(cw)); if (ok) { dirty = false; if (msg) toast(msg); } return ok; };
    $("#c_save") && ($("#c_save").onclick = () => saveCase("Draft saved"));
    $("#c_done").onclick = async () => {
      if (cw.status !== "completed") {
        const blank = []; (cw.tests || []).forEach(t => (t.params || []).forEach(pr => { if (!isHead(pr) && !isLocked(pr) && !String(pr.value ?? "").trim()) blank.push(t.name + " – " + pr.name); }));
        const warn = [];
        if (blank.length) warn.push(blank.length + " result(s) are empty. They will NOT be printed on the report:\n" + blank.slice(0, 6).join("\n") + (blank.length > 6 ? "\n…and " + (blank.length - 6) + " more" : ""));
        const odd = []; (cw.tests || []).forEach(t => (t.params || []).forEach(pr => { if (isHead(pr)) return; const n = num(pr.value); if (n === null) return; const { lo, hi } = rangeOf(pr, cw.patient && cw.patient.gender); if ((hi !== null && hi > 0 && n > hi * 3) || (lo !== null && lo > 0 && n < lo / 3)) odd.push(pr.name + " = " + pr.value + " (normal " + refText(pr, cw.patient && cw.patient.gender) + ")"); }));
        if (odd.length) warn.push("Please re-check. These values are very far from normal (maybe a typing mistake, like a missing decimal point):\n" + odd.slice(0, 6).join("\n"));
        const crit = window.critList ? critList(cw) : [];
        if (crit.length) warn.push("🚨 CRITICAL values (inform the doctor / patient at once):\n" + crit.map(x => x.name + " " + x.value + " " + x.unit + (x.f === "L" ? " (very low)" : " (very high)")).join("\n"));
        if (!(S.lab && S.lab.pathologist) && !S.pathWarned) { S.pathWarned = true; toast("Pathologist name is not set (Settings > Signatures), so it will be missing on the report.", "warn"); }   // a small message once, not a popup every time
        if (warn.length && !(await confirmBox(warn.join("\n\n") + "\n\nMark the report ready anyway?", "Mark ready"))) return;
      }
      if (cw.status !== "completed") { cw.status = "completed"; cw.completedAt = new Date().toISOString(); } if (await saveCase()) {
      await deductStock(cw); S.rvLH = undefined; location.hash = "view-" + cw.id;
    } };
    $("#c_reopen") && ($("#c_reopen").onclick = async () => { cw.status = "pending"; if (await saveCase()) render(); });
    const linkNow = async () => { if (dirty) { if (!(await saveCase())) return null; } const url = await publishReport(cw, saveCase); if (!url) toast("Online report link is off. Publish the latest Firestore rules (see README) to turn on QR links.", "warn"); return url; };
    const pdfWith = async lh => { const url = await linkNow(); if (url === null) return; makeReportPDF(cw, lh, undefined, url); };
    $("#c_pdf").onclick = async () => { if (dirty && !(await saveCase())) return; S.rvLH = true; location.hash = "view-" + cw.id; };
    $("#c_pdf2").onclick = async () => { if (dirty && !(await saveCase())) return; S.rvLH = false; location.hash = "view-" + cw.id; };
    $("#c_link").onclick = async () => { const url = await linkNow(); if (!url) return; try { await navigator.clipboard.writeText(url); toast("Report link copied. Paste it in WhatsApp or SMS."); } catch (e) { prompt("Copy this report link:", url); } };
    const ensureMobile = () => ensureMobileFor(cw);
    const sendWA = () => waSendFor(cw, saveCase);
    $("#c_wa") && ($("#c_wa").onclick = sendWA);
    $("#c_sms") && ($("#c_sms").onclick = async () => {
      const mob = await ensureMobile(); if (!mob) return;
      const url = await linkNow(); if (url === null) return;
      const m = money(cw);
      const msg = window.fillTpl ? fillTpl("sms", cw, url) : "Report: " + (url || "");
      location.href = "sms:+91" + mob + (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? "&" : "?") + "body=" + encodeURIComponent(msg);
    });
    $("#c_bill").onclick = () => makeBillPDF(cw);
    $("#c_lab").onclick = () => makeLabelPDF(cw);
    $$("[data-rm]").forEach(b => b.onclick = async () => {
      const t = cw.tests[+b.dataset.rm];
      if (!(await confirmBox(`Remove ${t.name} from this patient? Its price will be removed from the bill.`, "Remove"))) return;
      cw.tests.splice(+b.dataset.rm, 1);
      const m = money(cw); if (cw.discount > m.sub) cw.discount = m.sub;
      if (await saveCase()) render();
    });
    if ($("#c_addQ")) {
      const sel = $("#c_addSel"), all = [...sel.options].filter(o => o.value).map(o => ({ v: o.value, t: o.textContent })), norm = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const fill = q => {
        const w = norm(q).split(" ").filter(Boolean), hit = all.filter(o => { const n = norm(o.t); return w.every(x => n.includes(x)); });
        sel.innerHTML = !w.length ? `<option value="">Select a test…</option>` + all.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join("") : hit.length ? hit.map(o => `<option value="${esc(o.v)}">${esc(o.t)}</option>`).join("") : `<option value="">No test found</option>`;
        sel.size = w.length && hit.length > 1 ? Math.min(7, hit.length) : 0; sel.selectedIndex = 0;
      };
      $("#c_addQ").addEventListener("input", e => fill(e.target.value));
      $("#c_addQ").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#c_add").click(); } else if (e.key === "ArrowDown" && sel.options.length > 1) { e.preventDefault(); sel.focus(); } });
      sel.addEventListener("dblclick", () => $("#c_add").click());
      sel.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); $("#c_add").click(); } });
    }
    $("#c_add") && ($("#c_add").onclick = async () => {
      const t = S.tests.find(x => x.id === $("#c_addSel").value); if (!t) { toast("First search or select a test, then press Add test.", "warn"); return; }
      cw.tests.push(caseTest(t, +t.price || 0));
      if (cw.status === "completed") cw.status = "pending";
      if (await saveCase()) render();
    });
    $("#e_save").onclick = async () => {
      if (badMobile($("#e_mobile").value)) { toast("Mobile number must be exactly 10 digits.", "err"); return; }
      Object.assign(cw.patient, { title: $("#e_title").value, name: $("#e_name").value.trim(), age: $("#e_age").value, ageUnit: $("#e_unit").value, gender: $("#e_gender").value, mobile: $("#e_mobile").value.trim(), refDoctor: $("#e_doc").value.trim() });
      if (!cw.patient.name) { toast("Name can't be empty.", "err"); return; }
      if (await saveCase()) render();
    };
    $("#p_add") && ($("#p_add").onclick = async () => {
      const amt = +$("#p_amt").value; const m = money(cw);
      if (!(amt > 0)) { toast("Enter an amount above zero.", "err"); return; }
      if (amt > m.due + 0.001) { toast("Amount is more than the balance due (" + inr(m.due) + ").", "err"); return; }
      cw.payments = cw.payments || []; cw.payments.push({ amount: r2(amt), mode: $("#p_mode").value, at: new Date().toISOString() });
      if (await saveCase("Payment of " + inr(amt) + " recorded")) render();
    });
    $("#d_save").onclick = async () => {
      const d = Math.max(0, +$("#d_amt").value || 0), m = money(cw);
      if (d > m.sub) { toast("Discount can't be more than the subtotal.", "err"); return; }
      cw.discount = r2(d); if (await saveCase()) render();
    };
    $("#c_del").onclick = async () => {
      if (!(await confirmBox(`Delete ${pname(cw.patient)} (${cw.regNo})?\n\nThe report, the bill and the online report opened by its QR code will all be removed permanently.`, "Delete", { title: "Delete this patient record?" }))) return;
      // Delete the record and every online copy of it (QR report and patient-portal entry), so nothing of it stays in the database.
      try {
        const owner = S.labUid || S.user.uid, pk = window.portalKeyOf ? await window.portalKeyOf(cw, owner).catch(() => "") : "";
        await waitSave(S.db.doc(lp("cases/" + cw.id)).delete());
        if (cw.shareId) await waitSave(S.db.doc("reports/" + cw.shareId).delete()).catch(() => {});
        if (pk) await waitSave(S.db.doc("portal/" + pk).delete()).catch(() => {});
        dirty = false; toast("Record deleted. Its online report link no longer works."); location.hash = "cases";
      } catch (e) { toast(errMsg(e), "err"); }
    };
  }
};
// Earlier visits of the same patient (same mobile, or same name when no mobile), newest first.
function patientHistory(c) {
  const p = c.patient || {}, mob = String(p.mobile || "").replace(/\D/g, ""), nm = String(p.name || "").trim().toLowerCase();
  return S.cases.filter(x => x.id !== c.id && (x.createdAt || "") < (c.createdAt || "") && (mob.length >= 10 ? String(x.patient?.mobile || "").replace(/\D/g, "") === mob && String(x.patient?.name || "").trim().toLowerCase() === nm : false))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}
// Same patient's earlier result for one parameter (same mobile + name). Used for the "Previous" column when the admin has switched "prevres" on.
function prevPick(hist, t, x) {
  for (const pc of hist) { const pt = (pc.tests || []).find(y => y.testId === t.testId || y.name === t.name); const pp = pt && (pt.params || []).find(y => y.name === x.name && !y.head); if (pp && String(pp.value ?? "").trim() !== "") return { v: String(pp.value).trim(), at: pc.createdAt || pc.date || "" }; }
  return null;
}
const prevShort = at => { const d = new Date(at); return isNaN(d) ? "" : d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]; };
function prevCell(hist, t, x) { const r = prevPick(hist, t, x); return r ? r.v + (r.at ? " (" + prevShort(r.at) + ")" : "") : "-"; }
function stripId(o) { const c = clone(o); delete c.id; return c; }

/* ---------------- PDF: report ---------------- */

/* ---- Hindi (Devanagari) text in PDFs ----
   jsPDF's built-in fonts cannot draw Hindi. So any text with Hindi letters is drawn by the browser (which shapes it
   correctly) and placed in the PDF as a sharp picture; English text is left as normal PDF text. */
const DEVA = /[ऀ-ॿ]/, DEVA_FONT = '"Noto Sans Devanagari","Nirmala UI","Mangal","Kohinoor Devanagari","Lohit Devanagari",sans-serif', PXMM = 11.8;
const _dcv = document.createElement("canvas").getContext("2d");
function devaMeasure(doc, s) {
  const bold = /bold/i.test(doc.getFont().fontStyle || ""), mm = doc.getFontSize() * 0.3528;
  _dcv.font = (bold ? "700 " : "400 ") + Math.round(mm * PXMM) + "px " + DEVA_FONT;
  return _dcv.measureText(s).width / PXMM;                       // width in mm
}
function mkDoc(opts) {
  const { jsPDF } = window.jspdf, doc = new jsPDF(opts);
  const oText = doc.text.bind(doc), oSplit = doc.splitTextToSize.bind(doc), oWidth = doc.getTextWidth.bind(doc);
  doc.getTextWidth = s => DEVA.test(String(s)) ? devaMeasure(doc, String(s)) : oWidth(s);
  doc.splitTextToSize = (s, w, o) => {
    if (!DEVA.test(String(s))) return oSplit(s, w, o);
    const out = [];
    String(s).split(/\r?\n/).forEach(par => { let line = ""; par.split(/\s+/).filter(Boolean).forEach(word => { const t = line ? line + " " + word : word; if (line && devaMeasure(doc, t) > w) { out.push(line); line = word; } else line = t; }); out.push(line); });
    return out;
  };
  doc.text = function (txt, x, y, o, ...rest) {
    // A single line must never run outside its space: shrink it a little, and if it is still too long cut it with "...".
    const lim0 = (o && o.maxWidth) || doc._fitMax || 0; doc._fitMax = 0;
    if (lim0 && !Array.isArray(txt)) {
      let s = String(txt); const fs0 = doc.getFontSize(); let fs1 = fs0;
      while (doc.getTextWidth(s) > lim0 && fs1 > fs0 * 0.6) { fs1 -= fs0 * 0.04; doc.setFontSize(fs1); }
      while (s.length > 1 && doc.getTextWidth(s) > lim0) s = s.slice(0, -2).trimEnd() + "\u2026";
      if (/\u2026/.test(s) && !DEVA.test(s)) s = s.replace(/\u2026$/, "...");
      const o2 = o ? { ...o } : o; if (o2) delete o2.maxWidth;
      try { return doc.text(s, x, y, o2, ...rest); } finally { doc.setFontSize(fs0); }
    }
    const lines = Array.isArray(txt) ? txt.map(String) : [String(txt)];
    if (!lines.some(l => DEVA.test(l)) || typeof x !== "number") return oText(txt, x, y, o, ...rest);
    o = o || {};
    const fs = doc.getFontSize(), mm = fs * 0.3528, pxs = Math.round(mm * PXMM), bold = /bold/i.test(doc.getFont().fontStyle || "");
    const lh = mm * Math.max(1.4, doc.getLineHeightFactor ? doc.getLineHeightFactor() : 1.15);
    let color = "#000000"; try { const c = doc.getTextColor(); if (typeof c === "string" && c[0] === "#") color = c; } catch (e) {}
    lines.forEach((ln, i) => {
      const yy = y + i * lh;
      if (!DEVA.test(ln)) { oText(ln, x, yy, o, ...rest); return; }
      _dcv.font = (bold ? "700 " : "400 ") + pxs + "px " + DEVA_FONT;
      const wpx = Math.ceil(_dcv.measureText(ln).width) + 6, hpx = Math.ceil(pxs * 1.7), base = Math.round(pxs * 1.2);
      const cv = document.createElement("canvas"); cv.width = wpx; cv.height = hpx;
      const g = cv.getContext("2d"); g.font = _dcv.font; g.fillStyle = color; g.textBaseline = "alphabetic"; g.fillText(ln, 3, base);
      const wmm = wpx / PXMM, hmm = hpx / PXMM, bmm = base / PXMM;
      let left = x - 3 / PXMM; if (o.align === "center") left = x - wmm / 2; else if (o.align === "right") left = x - wmm + 3 / PXMM;
      const topY = o.baseline === "top" || o.baseline === "hanging" ? yy - (bmm - mm * 0.85) : o.baseline === "middle" ? yy - bmm + mm * 0.35 : yy - bmm;
      doc.addImage(cv.toDataURL("image/png"), "PNG", left, topY, wmm, hmm);
    });
    return doc;
  };
  return doc;
}
// Report PDFs normally download. The report viewer page sets PDF_SINK to receive the finished PDF instead.
function pdfOut(name, doc) { if (window.PDF_SINK) window.PDF_SINK(name, doc); else saveFile(name, doc.output("blob")); }
function pdfReady() { if (!window.jspdf || !window.jspdf.jsPDF) { toast("PDF tools didn't load. Check your internet and reload the page.", "err"); return false; } return true; }
/* ---------- 4 built-in letterhead designs (for printing on plain A4 paper) ---------- */
const LH_DESIGNS = {
  ribbon:  { name: "Ribbon (24 Hours)", color: [16, 128, 110], h: 47 },
  classic: { name: "Classic Teal", color: [11, 110, 120], h: 45 },
  banner:  { name: "Royal Blue Banner", color: [23, 50, 110], h: 47 },
  elegant: { name: "Elegant Maroon", color: [128, 24, 40], h: 47 },
  modern:  { name: "Modern Green", color: [22, 128, 74], h: 44 },
  royal:   { name: "VIP Navy & Gold", color: [18, 34, 76], gold: [201, 158, 62], h: 48 },
  noir:    { name: "Premium Black & Gold", color: [30, 30, 34], gold: [201, 158, 62], h: 48 },
  emerald: { name: "Emerald Luxe", color: [6, 95, 78], gold: [214, 172, 72], h: 48 }
};
// The lab's own letterhead picture (a full A4 image, or a header strip on a white page). Printed behind the report on "With letterhead".
const LH_CUSTOM = { name: "My own letterhead", color: [30, 60, 110], h: 67 };
const LHD = k => k === "custom" ? LH_CUSTOM : LH_DESIGNS[k];
const lhDesign = L => { if (safeImg(L.lhImg)) { LH_CUSTOM.h = Math.max(20, pdfLayout(L).top - 3); return "custom"; } return LH_DESIGNS[L.lhDesign] ? L.lhDesign : "ribbon"; };
// Logo: the lab's own upload, else the default logo; none if switched off.
// Only real embedded pictures are allowed as logo / signature (stops script tricks in report pages).
const safeImg = u => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(String(u || "")) ? u : "";
const appLogo = () => safeImg((S.app || {}).appLogo) || window.APP_LOGO || "";   // software logo (login page, tab icon); the admin can change it
const reportLogo = () => safeImg((S.app || {}).appLogo) || window.DEFAULT_LOGO || "";   // default for lab reports: microscope
const labLogo = L => L.noLogo ? "" : (safeImg(L.logo) || reportLogo());
const DEFAULT_SERVICES = "Haematology | Biochemistry | Serology | Microbiology | Immunology | Hormones";
const DEFAULT_TAGLINE = "Fully Computerised Pathology Laboratory";
const labServices = L => String(L.services ?? DEFAULT_SERVICES).trim();
const tint = (c, k = 0.9) => c.map(v => Math.round(v + (255 - v) * k));
// Footer strip text: timings, home collection, phone.
const footInfo = L => [L.timings ? "Timing: " + L.timings : "", L.homeCollection !== false ? "Home Collection Available" : "", L.phone ? "Ph: " + L.phone : "", L.email || ""].filter(Boolean).join("   |   ");
// Large faded logo in the middle of the page.
function drawWatermark(doc, L) {
  const img = labLogo(L); if (!img || L.watermark === false) return;
  try { doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.06 })); doc.addImage(img, imgFmt(img), 50, 95, 110, 110); doc.restoreGraphicsState(); } catch (e) { try { doc.restoreGraphicsState(); } catch (e2) { } }
}
const imgFmt = u => /^data:image\/png/i.test(u) ? "PNG" : "JPEG";
function drawLetterhead(doc, L, key, tabText) {
  if (key === "custom") {
    try {
      doc.addImage(safeImg(L.lhImg), "JPEG", 0, 0, 210, 297);
      if (tabText === "soft") { const { top, bottom } = pdfLayout(L); doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.88 })); doc.setFillColor(255, 255, 255); doc.rect(8, top - 2, 194, 297 - top - bottom + 4, "F"); doc.restoreGraphicsState(); }   // soft white sheet so plain typewriter text stays easy to read over the letterhead art
    } catch (e) { try { doc.restoreGraphicsState(); } catch (e2) {} }
    return;
  }
  const W = 210, M = 14, d = LH_DESIGNS[key], [r, g, b] = d.color;
  const name = L.name || "Your Lab Name", tag = L.tagline || DEFAULT_TAGLINE, svc = labServices(L).toUpperCase(), ini = (name.trim().charAt(0) || "L").toUpperCase();
  const contact = [L.phone && "Ph: " + L.phone, L.email].filter(Boolean).join("   |   ");
  const fit = (size, maxW, font, style, txt) => { doc.setFont(font, style); let s = size; doc.setFontSize(s); while (doc.getTextWidth(txt || name) > maxW && s > 8) { s -= 0.5; doc.setFontSize(s); } doc._fitMax = maxW; };
  const img = labLogo(L);
  const logo = (cx, cy, rad, bg, fg, square) => {
    if (img) { try { doc.setFillColor(255, 255, 255); doc.roundedRect(cx - rad - 1.2, cy - rad - 1.2, rad * 2 + 2.4, rad * 2 + 2.4, 2.5, 2.5, "F"); doc.addImage(img, imgFmt(img), cx - rad, cy - rad, rad * 2, rad * 2); return; } catch (e) { /* bad image: fall back to the initial */ } }
    doc.setFillColor(...bg); square ? doc.roundedRect(cx - rad, cy - rad, rad * 2, rad * 2, 3, 3, "F") : doc.circle(cx, cy, rad, "F"); doc.setTextColor(...fg); doc.setFont("helvetica", "bold"); doc.setFontSize(rad * 1.9); doc.text(ini, cx, cy + 0.3, { align: "center", baseline: "middle" }); };
  const rightCol = (y0, color) => { doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...color); const all = L.address ? doc.splitTextToSize(String(L.address).replace(/\s*\n\s*/g, ", "), 68) : [], cap = L.phone && L.email ? 2 : 3, lines = all.slice(0, cap); if (all.length > cap) lines[cap - 1] = lines[cap - 1].replace(/[\s,]*$/, "") + "..."; if (L.phone) lines.push("Ph: " + L.phone); if (L.email) lines.push(L.email); lines.slice(0, 4).forEach((ln, i) => doc.text(ln, W - M, y0 + i * 4.3, { align: "right", maxWidth: 70 })); };
  const services = (y, color, maxW, size) => { if (!svc) return; doc.setFont("helvetica", "bold"); let s = size || 7.6; doc.setFontSize(s); while (doc.getTextWidth(svc) > maxW && s > 5.5) { s -= 0.2; doc.setFontSize(s); } doc.setTextColor(...color); doc.text(svc, W / 2, y, { align: "center" }); };
  doc.setLineWidth(0.3);
  if (key === "ribbon") {
    logo(M + 11, 16, 11, [r, g, b], [255, 255, 255]);
    const big = L.badge24 !== false;
    const nmU = name.toUpperCase();
    fit(25, big ? 120 : 140, "helvetica", "bolditalic", nmU); doc.setTextColor(12, 72, 66); doc.text(nmU, W / 2, 14.5, { align: "center" });
    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(60); doc.text(tag, W / 2, 20.3, { align: "center", maxWidth: 120 });
    services(25.4, [r, g, b], big ? 122 : 140, 7);
    if (big) {
      const cx = W - M - 11, cy = 16;
      doc.setFillColor(36, 120, 200); doc.circle(cx, cy, 11, "F"); doc.setFillColor(255, 255, 255); doc.circle(cx, cy, 8.2, "F");
      doc.setFillColor(120, 190, 240); doc.circle(cx, cy, 7.4, "F"); doc.setFillColor(255, 255, 255); doc.circle(cx, cy, 6.8, "F");
      doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(4.6); doc.text("EMERGENCY", cx, cy - 8.9, { align: "center" }); doc.text("SERVICE", cx, cy + 10.4, { align: "center" });
      doc.setTextColor(20, 80, 160); doc.setFont("helvetica", "bolditalic"); doc.setFontSize(17); doc.text("24", cx, cy + 1.6, { align: "center" });
      doc.setFontSize(6.2); doc.text("HOUR", cx, cy + 4.9, { align: "center" });
    }
    // ribbon with address
    doc.setFillColor(22, 140, 120); doc.roundedRect(M - 8, 33, W - 2 * M + 16, 6.5, 3.2, 3.2, "F");
    doc.setFillColor(182, 233, 214); doc.rect(M + 12, 29, W - 2 * M - 24, 10, "F");
    doc.triangle(M + 4, 29, M + 12, 29, M + 12, 39, "F"); doc.triangle(W - M - 4, 29, W - M - 12, 29, W - M - 12, 39, "F");
    doc.setFillColor(150, 215, 192); doc.triangle(M + 4, 29, M + 12, 39, M + 1, 33, "F"); doc.triangle(W - M - 4, 29, W - M - 12, 39, W - M - 1, 33, "F");
    const line = [String(L.address || "").replace(/\s*\n\s*/g, ", "), L.phone ? "MO: " + L.phone : ""].filter(Boolean).join("  ").toUpperCase();
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.2); doc.setTextColor(20, 30, 30);
    let fs = 8.2; while (doc.getTextWidth(line) > W - 2 * M - 30 && fs > 6) { fs -= 0.3; doc.setFontSize(fs); }
    doc.text(line, W / 2, 35.4, { align: "center", maxWidth: W - 2 * M - 30 });
    // REPORT tab
    doc.setFillColor(110, 205, 170); doc.rect(W / 2 - 11, 39.5, 22, 5, "F"); doc.triangle(W / 2 - 14, 39.5, W / 2 - 11, 39.5, W / 2 - 11, 44.5, "F"); doc.triangle(W / 2 + 14, 39.5, W / 2 + 11, 39.5, W / 2 + 11, 44.5, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(7.5); doc.text(tabText || "REPORT", W / 2, 43.2, { align: "center" });
  } else if (key === "classic") {
    doc.setFillColor(r, g, b); doc.rect(0, 0, W, 4, "F");
    logo(M + 9, 19, 9, [r, g, b], [255, 255, 255]);
    fit(20, 88, "helvetica", "bold"); doc.setTextColor(r, g, b); doc.text(name, M + 22, 18);
    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(90); doc.text(tag, M + 22, 24, { maxWidth: 88 });
    rightCol(12, [60, 60, 60]);
    doc.setDrawColor(r, g, b); doc.setLineWidth(0.9); doc.line(M, 32.5, W - M, 32.5); doc.setLineWidth(0.25); doc.line(M, 34.2, W - M, 34.2);
    if (svc) { doc.setFillColor(...tint(d.color, 0.88)); doc.rect(M, 35.6, W - 2 * M, 6, "F"); services(39.7, [r, g, b], W - 2 * M - 6); }
  } else if (key === "banner") {
    doc.setFillColor(r, g, b); doc.rect(0, 0, W, 27, "F");
    doc.setFillColor(...tint(d.color, 0.15)); doc.triangle(W - 60, 0, W, 0, W, 27, "F");
    logo(M + 10, 13.5, 8.5, [255, 255, 255], [r, g, b]);
    fit(21, 140, "helvetica", "bold"); doc.setTextColor(255); doc.text(name, W / 2 + 6, 13, { align: "center" });
    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(215, 225, 245); doc.text(tag, W / 2 + 6, 19.5, { align: "center", maxWidth: 140 });
    doc.setFillColor(232, 238, 250); doc.rect(0, 27, W, 11, "F");
    doc.setFillColor(217, 130, 15); doc.rect(0, 38, W, 1.2, "F");
    if (svc) services(43.6, [r, g, b], W - 2 * M);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(r, g, b);
    const addr = L.address ? L.address.replace(/\s*\n\s*/g, ", ") : "", mw = W - 2 * M;
    if (addr && contact) { doc.text(addr, W / 2, 31.6, { align: "center", maxWidth: mw }); doc.text(contact, W / 2, 35.6, { align: "center", maxWidth: mw }); }
    else doc.text(addr || contact, W / 2, 33.6, { align: "center", maxWidth: mw });
  } else if (key === "elegant") {
    fit(24, 140, "times", "bold"); doc.setTextColor(r, g, b); doc.text(name, W / 2, 15, { align: "center" });
    let y = 15;
    doc.setFont("times", "italic"); doc.setFontSize(10.5); doc.setTextColor(80); y += 6.5; doc.text(tag, W / 2, y, { align: "center", maxWidth: 140 });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(60);
    if (L.address) { y += 5.5; doc.text(L.address.replace(/\s*\n\s*/g, ", "), W / 2, y, { align: "center", maxWidth: 150 }); }
    if (contact) { y += 4.3; doc.text(contact, W / 2, y, { align: "center", maxWidth: 150 }); }
    const ry = 36.5, cx = W / 2;
    doc.setDrawColor(r, g, b); doc.setLineWidth(0.8); doc.line(M, ry, W - M, ry); doc.setLineWidth(0.25); doc.line(M, ry + 1.5, W - M, ry + 1.5);
    doc.setFillColor(255, 255, 255); doc.rect(cx - 5, ry - 2.5, 10, 5.5, "F");
    doc.setFillColor(r, g, b); doc.triangle(cx - 2.6, ry + 0.75, cx, ry - 1.9, cx + 2.6, ry + 0.75, "F"); doc.triangle(cx - 2.6, ry + 0.75, cx, ry + 3.4, cx + 2.6, ry + 0.75, "F");
    logo(M + 9, 17, 8.5, [r, g, b], [255, 255, 255]);
    if (svc) services(43, [r, g, b], W - 2 * M);
  } else if (key === "royal") {
    const gd = d.gold, addr = L.address ? String(L.address).replace(/\s*\n\s*/g, ", ") : "";
    doc.setFillColor(r, g, b); doc.rect(0, 0, W, 31, "F");
    doc.setFillColor(...tint(d.color, 0.1)); doc.triangle(W - 70, 0, W, 0, W, 31, "F");
    doc.setFillColor(...gd); doc.rect(0, 31, W, 1.6, "F");
    doc.setDrawColor(...gd); doc.setLineWidth(0.7); doc.circle(M + 11.5, 15.5, 11.2, "S");
    logo(M + 11.5, 15.5, 9.4, [255, 255, 255], [r, g, b]);
    fit(23, 138, "times", "bold"); doc.setTextColor(255); doc.text(name, M + 28, 14.5);
    doc.setFont("times", "italic"); doc.setFontSize(10.5); doc.setTextColor(...gd); doc.text(tag, M + 28, 21.5, { maxWidth: 138 });
    doc.setFillColor(250, 246, 236); doc.rect(0, 32.6, W, 12.4, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); doc.setTextColor(r, g, b);
    const mw = W - 2 * M;
    if (addr && contact) { doc.text(addr, W / 2, 37.2, { align: "center", maxWidth: mw }); doc.text(contact, W / 2, 41.2, { align: "center", maxWidth: mw }); } else doc.text(addr || contact, W / 2, 39.2, { align: "center", maxWidth: mw });
    doc.setFillColor(...gd); doc.rect(0, 45, W, 0.6, "F");
    if (svc) services(48.2, [r, g, b], W - 2 * M, 7);
  } else if (key === "noir") {
    const gd = d.gold, addr = L.address ? String(L.address).replace(/\s*\n\s*/g, ", ") : "";
    doc.setFillColor(r, g, b); doc.rect(0, 0, W, 34, "F");
    doc.setFillColor(...gd); doc.rect(0, 0, W, 1.8, "F"); doc.rect(0, 34, W, 0.9, "F");
    doc.setFillColor(...gd); doc.rect(M, 8, 1.1, 18, "F");
    logo(W - M - 10, 17, 9, [gd[0], gd[1], gd[2]], [r, g, b], true);
    fit(22, 128, "times", "bold"); doc.setTextColor(...gd); doc.text(name.toUpperCase(), M + 6, 17);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.6); doc.setTextColor(225, 225, 228); doc.text(String(tag).toUpperCase(), M + 6, 23.2, { maxWidth: 128, charSpace: 0.6 });
    doc.setFontSize(8); doc.setTextColor(190, 190, 196);
    const l2 = [addr, contact].filter(Boolean).join("   |   "); if (l2) doc.text(l2, M + 6, 30, { maxWidth: W - 2 * M - 30 });
    doc.setFillColor(246, 243, 236); doc.rect(0, 34.9, W, 9.6, "F");
    if (svc) services(41.6, [r, g, b], W - 2 * M, 7.4);
    doc.setFillColor(...gd); doc.rect(0, 44.5, W, 0.6, "F");
  } else if (key === "emerald") {
    const gd = d.gold, addr = L.address ? String(L.address).replace(/\s*\n\s*/g, ", ") : "";
    doc.setFillColor(r, g, b); doc.rect(0, 0, W, 33, "F");
    doc.setFillColor(...tint(d.color, 0.12)); doc.triangle(0, 0, 78, 0, 0, 33, "F");
    doc.setFillColor(...gd); doc.triangle(W - 46, 0, W, 0, W, 33, "F");
    doc.setFillColor(r, g, b); doc.triangle(W - 38, 0, W, 0, W, 27, "F");
    logo(M + 10, 16.5, 9, [255, 255, 255], [r, g, b], true);
    fit(22, 124, "helvetica", "bold"); doc.setTextColor(255); doc.text(name, M + 25, 15.5);
    doc.setFont("helvetica", "italic"); doc.setFontSize(9.4); doc.setTextColor(...tint(gd, 0.35)); doc.text(tag, M + 25, 22, { maxWidth: 124 });
    doc.setFillColor(...gd); doc.rect(0, 33, W, 1.4, "F");
    doc.setFillColor(...tint(d.color, 0.92)); doc.rect(0, 34.4, W, 10, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); doc.setTextColor(r, g, b);
    const one = [addr, contact].filter(Boolean).join("   |   "); doc.text(one, W / 2, 40, { align: "center", maxWidth: W - 2 * M });
    if (svc) services(47.4, [r, g, b], W - 2 * M, 7);
  } else {
    doc.setFillColor(r, g, b); doc.rect(0, 0, 7, 297, "F"); doc.setFillColor(170, 220, 190); doc.rect(7, 0, 2, 297, "F");
    logo(M + 10, 17, 9, [r, g, b], [255, 255, 255], true);
    fit(20, 86, "helvetica", "bold"); doc.setTextColor(25, 45, 35); doc.text(name, M + 24, 16);
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(r, g, b); doc.text(tag, M + 24, 22, { maxWidth: 86 });
    rightCol(11, [60, 60, 60]);
    doc.setFillColor(r, g, b); doc.rect(M, 32, W - 2 * M, 1.4, "F"); doc.setFillColor(170, 220, 190); doc.rect(M, 33.4, W - 2 * M, 0.8, "F");
    if (svc) services(39, [r, g, b], W - 2 * M - 4);
  }
  doc.setTextColor(20); doc.setDrawColor(60); doc.setLineWidth(0.3);
}
function drawLetterFooter(doc, L, key, sign) {
  if (key === "custom") return;
  const W = 210, H = 297, M = 14, [r, g, b] = LH_DESIGNS[key].color;
  if (sign) {
    doc.setDrawColor(150); doc.setLineWidth(0.2); doc.line(M, H - 26, M + 52, H - 26); doc.line(W - M - 52, H - 26, W - M, H - 26);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(30);
    doc.text(L.technician || "Lab Technician", M, H - 21.5, { maxWidth: 80 }); doc.text(L.pathologist || "Pathologist", W - M, H - 21.5, { align: "right", maxWidth: 80 });
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(100);
    if (L.technicianQual) doc.text(L.technicianQual, M, H - 17.5, { maxWidth: 80 });
    if (L.pathologistQual) doc.text(L.pathologistQual, W - M, H - 17.5, { align: "right", maxWidth: 80 });
  }
  const note = L.footer || "This report is for the use of the referring doctor. Please correlate clinically.";
  if (key === "elegant") {
    doc.setDrawColor(r, g, b); doc.setLineWidth(0.25); doc.line(M, H - 11.5, W - M, H - 11.5); doc.setLineWidth(0.8); doc.line(M, H - 10, W - M, H - 10);
    doc.setFont("times", "italic"); doc.setFontSize(8.5); doc.setTextColor(r, g, b); doc.text(note, W / 2, H - 5.5, { align: "center", maxWidth: W - 2 * M });
  } else {
    if (key === "banner") { doc.setFillColor(217, 130, 15); doc.rect(0, H - 10.2, W, 1.2, "F"); }
    const gd = LH_DESIGNS[key].gold; if (gd) { doc.setFillColor(...gd); doc.rect(0, H - 10.4, W, 1.4, "F"); }
    doc.setFillColor(r, g, b); doc.rect(key === "modern" ? 9 : 0, H - 9, W, 9, "F");
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.setTextColor(255); doc.text(note, W / 2 + (key === "modern" ? 4.5 : 0), H - 3.6, { align: "center", maxWidth: W - 2 * M - 10 });
  }
  doc.setTextColor(20); doc.setDrawColor(60); doc.setLineWidth(0.3);
}
function pdfPatientBox(doc, c, W, M, y, rightRows) {
  const p = c.patient || {};
  doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(M, y, W - 2 * M, 22);
  const L1 = [["Patient Name", pname(p)], ["Age / Sex", ageSex(p)], ["Referred By", p.refDoctor || "Self"], ["Mobile", p.mobile || "-"]];
  doc.setFontSize(8.8);
  const draw = (rows, x) => rows.forEach((r, i) => {
    doc.setFont("helvetica", "normal"); doc.setTextColor(100); doc.text(r[0], x, y + 5.5 + i * 4.6);
    doc.setFont("helvetica", "bold"); doc.setTextColor(25); doc.text(": " + String(r[1] || "-"), x + 25, y + 5.5 + i * 4.6, { maxWidth: x < W / 2 ? 58 : 56 });
  });
  draw(L1, M + 3); draw(rightRows, W / 2 + 6);
}
// One line of text that must not run into the next column: cut it with "..." when it is wider than maxW (mm) in the current font.
function fitText(doc, t, maxW) { t = String(t); if (doc.getTextWidth(t) <= maxW) return t; while (t.length > 1 && doc.getTextWidth(t + "...") > maxW) t = t.slice(0, -1); return t.trimEnd() + "..."; }
// Space left blank when printing on the lab's own pre-printed letterhead paper.
// Auto-fit for the lab's own letterhead picture: look at the picture once and find where the header ends and where the footer begins,
// so the report fits the free middle part without the lab typing any numbers. Cached per picture. Typing your own numbers is still possible ("I will set the space myself").
const LH_FIT = new Map();
const lhKey = u => u.length + ":" + u.slice(-40);
function lhFitGet(L) { const u = safeImg(L && L.lhImg); return u && !L.lhManual ? LH_FIT.get(lhKey(u)) || null : null; }
function lhFitCompute(u) {
  u = safeImg(u); if (!u) return Promise.resolve(null);
  const k = lhKey(u); if (LH_FIT.has(k)) return Promise.resolve(LH_FIT.get(k));
  return new Promise(res => {
    const im = new Image();
    im.onload = () => { try {
      const W = 240, H = 340, mm = 297 / H, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d", { willReadFrequently: true });
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data;
      const ink = (y, a, b) => { let n = 0, t = 0; for (let i = Math.floor(W * a); i < Math.floor(W * b); i++, t++) { const p = (y * W + i) * 4; if (d[p] < 232 || d[p + 1] < 232 || d[p + 2] < 232) n++; } return n / t; };
      const free = y => ink(y, 0.33, 0.67) < 0.03;   // middle of the page is empty = the report can go here
      const freeW = y => free(y) && ink(y, 0.03, 0.97) < 0.03;   // the whole width where the report table sits must be clear too (curved headers dip lower at the sides)
      const findTop = f => { let t = 0; while (t < H && !f(t)) t++; while (t < H - 1 && !(f(t) && f(t + 1) && f(t + 2) && f(t + 3))) t++; return t; };
      let top = findTop(freeW); if (top > H * 0.42) top = findTop(free);   // a side border running down the whole page: fall back to the middle only   // first clear stretch under the header
      let bot = H - 1; while (bot > top && !free(bot)) bot--;
      while (bot > top && !(free(bot) && free(bot - 1) && free(bot - 2) && free(bot - 3))) bot--;
      let side = false; for (let y = Math.max(top, bot - Math.round(14 / mm)); y <= bot; y++) if (ink(y, 0, 0.3) > 0.03 || ink(y, 0.7, 1) > 0.03) { side = true; break; }
      const r = { top: Math.min(120, Math.max(15, Math.round(top * mm + 3))), bottom: Math.min(150, Math.max(15, Math.round((H - bot) * mm + 3 + (side ? 13 : 0)))) };
      LH_FIT.set(k, r); res(r);
    } catch (e) { res(null); } };
    im.onerror = () => res(null); im.src = u;
  });
}
function pdfLayout(L) {
  const fit = lhFitGet(L); if (fit) return { top: fit.top, bottom: fit.bottom };
  const savedTop = num(L.lhTop), top = savedTop === null || savedTop === 58 ? 70 : savedTop; // 58 was the old default
  return { top, bottom: num(L.lhBottom) ?? 40 };
}
// withLH: true = software prints the chosen letterhead on plain paper; false = leave blank for pre-printed paper.
// Default comes from Lab Settings (L.letterhead === true means pre-printed paper).
const defaultWithLH = L => L.letterhead === false;
function makeReportPDF(c, withLH, Lx, url) {
  if (!pdfReady()) return;
  if (!makeReportPDF._busy) {
    // Auto page arrangement: draw the report at the normal size, and if it needs more than one page try slightly smaller text.
    // The first (largest) size that needs fewer pages is used, so a few leftover lines never make an extra page.
    makeReportPDF._busy = true; const sink0 = window.PDF_SINK; let best = 0;
    try {
      const pagesAt = f => { let n = 99; window.PDF_SINK = (nm, d) => { n = d.internal.getNumberOfPages(); }; makeReportPDF._fs = f; try { makeReportPDF(c, withLH, Lx, url); } catch (e) { n = 99; } return n; };
      const base = pagesAt(10.2); if (base === 99) { window.PDF_SINK = sink0; makeReportPDF._fs = 0; makeReportPDF._busy = false; return; }
      if (base > 1 && (Lx || S.lab || {}).reportStyle !== "classic") for (const f of [9.8, 9.4, 9.0, 8.7, 8.4, 8.1]) { const nn = pagesAt(f); if (nn < base) { best = f; break; } }
    } catch (e) { best = 0; }
    finally { window.PDF_SINK = sink0; makeReportPDF._fs = best; }
    try { return makeReportPDF(c, withLH, Lx, url); } finally { makeReportPDF._busy = false; makeReportPDF._fs = 0; }
  }
  const doc = mkDoc({ unit: "mm", format: "a4" });
  const L = Lx || S.lab || {};
  if (withLH === undefined) withLH = defaultWithLH(L);
  const key = lhDesign(L);
  if (L.reportStyle === "classic") {
    if (!withLH) { const { top, bottom } = pdfLayout(L); return makeReportClassic(c, doc, L, top, bottom); }
    if (key === "custom") { const { top, bottom } = pdfLayout(L); return makeReportClassic(c, doc, L, top, bottom, { deco: () => drawLetterhead(doc, L, key, "soft") }); }
    return makeReportClassic(c, doc, L, LHD(key).h + 4, 36, { deco: () => drawLetterhead(doc, L, key), foot: () => drawLetterFooter(doc, L, key, true) });
  }
  if (!withLH) { const { top, bottom } = pdfLayout(L); return makeReportModern(c, doc, L, top, bottom, { pre: true, url }); }
  if (key === "custom") { const { top, bottom } = pdfLayout(L); return makeReportModern(c, doc, L, top, bottom, { pre: true, url, deco: () => drawLetterhead(doc, L, key) }); }
  return makeReportModern(c, doc, L, LHD(key).h + 3, 49, { url, deco: () => drawLetterhead(doc, L, key), band: LHD(key).color });
}

/* Modern report (default): boxed patient block with QR code, boxed result table per department,
   ▲/▼ for high/low, barcode, signatures and note at the bottom. */
function makeReportModern(c, doc, L, TOP, BOT, opt = {}) {
  const W = 210, H = 297, M = 12, p = c.patient || {}, g = p.gender;
  const dt = s => { if (!s) return "-"; const d = new Date(s); return pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + d.getFullYear() + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  const filled = byDept((c.tests || []).map(t => ({ t, rows: pickRows(t.params) })).filter(x => x.rows.length), x => x.t.category);
  if (!filled.length) { toast("Enter at least one result before downloading the report.", "err"); return; }
  const FOOT = opt.pre ? 16 : 0;            // on pre-printed paper keep room for the barcode above the blank bottom
  const LIMIT = H - BOT - FOOT;
  const BOXH = 30, Y0 = TOP + BOXH + 5, HDR = 15;
  const BASE = opt.band || [90, 90, 90], SOFT = tint(BASE, 0.94), HEAD = tint(BASE, 0.82), HEADINK = BASE.map(v => Math.round(v * 0.7));
  const hist = featOn("prevres") ? patientHistory(c) : [];
  const usePrev = hist.length > 0 && filled.some(({ t, rows }) => rows.some(x => !isHead(x) && prevPick(hist, t, x)));
  const NC = usePrev ? 5 : 4, NW = usePrev ? 66 : 86, RW = usePrev ? 30 : 33;
  const COLS = usePrev ? { 0: { cellWidth: 72 }, 1: { cellWidth: 28, halign: "center" }, 2: { cellWidth: 22, halign: "center" }, 3: { cellWidth: 30, halign: "center" }, 4: { cellWidth: W - 2 * M - 152 } }
    : { 0: { cellWidth: 92 }, 1: { cellWidth: 30, halign: "center" }, 2: { cellWidth: 26, halign: "center" }, 3: { cellWidth: W - 2 * M - 148 } };
  const ageTxt = (p.age ? p.age + " " + ({ Years: "Yrs", Y: "Yrs", Months: "Mths", M: "Mths", Days: "Days", D: "Days" }[p.ageUnit] || p.ageUnit || "Yrs") : "-") + (p.gender ? " | " + p.gender : "");
  let qr = null;
  try { if (window.makeQR) qr = window.makeQR(opt.url ? opt.url : [L.name || "Lab Report", "Reg No: " + c.regNo, "Patient: " + pname(p), "Age/Sex: " + ageTxt, "Date: " + dt(c.sampleAt || c.createdAt), "Tests: " + filled.map(x => x.t.code || x.t.name).join(", ")].join("\n")); } catch (e) { qr = null; }
  const drawn = new Set();
  const pageTop = () => {
    const n = doc.internal.getCurrentPageInfo().pageNumber; if (drawn.has(n)) return; drawn.add(n);
    if (opt.deco) opt.deco();
    if (!opt.pre) drawWatermark(doc, L);
    doc.setFillColor(...SOFT); doc.rect(M, TOP, W - 2 * M, BOXH, "F");
    doc.setDrawColor(40); doc.setLineWidth(0.3); doc.rect(M, TOP, W - 2 * M, BOXH);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9.8); doc.setTextColor(0);
    const left = [["Patient Name", pname(p)], ["Age & Sex", ageTxt], ["Address", p.address || "-"], ["Mobile No.", p.mobile || "-"], ["Referred By", (p.refDoctor || "Self").toUpperCase()]];
    left.forEach((r, i) => { const yy = TOP + 5.3 + i * 5.4; doc.text(r[0], M + 2.5, yy); doc.text(fitText(doc, ": " + String(r[1]), 63), M + 30, yy); });
    const right = [["Sl. No.", c.regNo], ["Collection Date", dt(c.sampleAt || c.createdAt)], ["Reporting Date", dt(c.completedAt || new Date().toISOString())], ["Collection Centre", c.sampleColl || "-"]];
    right.forEach((r, i) => { const yy = TOP + 5.3 + i * 5.6; doc.setFont("helvetica", "bold"); doc.text(r[0], 109, yy); doc.text(fitText(doc, ": " + String(r[1]), qr ? 31 : 60), 139, yy); });
    if (qr) { const sz = 22, x0 = W - M - sz - 2, y0 = TOP + 3.5, u = sz / qr.n; doc.setFillColor(0, 0, 0); for (let r = 0; r < qr.n; r++) for (let k = 0; k < qr.n; k++) if (qr.isDark(r, k)) doc.rect(x0 + k * u, y0 + r * u, u + 0.02, u + 0.02, "F"); }
  };
  pageTop();
  let y = Y0, lastCat = null;
  const hdrPages = new Set();
  // Department name first, then the "Test Name | Results | Units | Reference Range" bar under it.
  const deptHead = (cat, contd) => {
    hdrPages.add(doc.internal.getCurrentPageInfo().pageNumber);
    if (cat) {
      doc.setFillColor(...tint(BASE, 0.9)); doc.rect(M + 40, y - 0.4, W - 2 * M - 80, 6, "F");
      doc.setFont("helvetica", "bold"); doc.setFontSize(11.5); doc.setTextColor(...HEADINK);
      doc.text(cat + (contd ? "  (contd.)" : ""), W / 2, y + 3.8, { align: "center" });
      y += 7.5;
    }
    doc.setFillColor(...HEAD); doc.rect(M, y, W - 2 * M, 7, "F");
    doc.setDrawColor(40); doc.setLineWidth(0.3); doc.rect(M, y, W - 2 * M, 7);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...HEADINK);
    doc.text("Test Name", M + 2.5, y + 4.8);
    if (usePrev) { doc.text("Results", M + 72 + 14, y + 4.8, { align: "center" }); doc.text("Units", M + 100 + 11, y + 4.8, { align: "center" }); doc.text("Previous", M + 122 + 15, y + 4.8, { align: "center" }); doc.text("Reference Range", M + 154, y + 4.8); }
    else { doc.text("Results", M + 92 + 15, y + 4.8, { align: "center" }); doc.text("Units", M + 122 + 13, y + 4.8, { align: "center" }); doc.text("Reference Range", M + 150, y + 4.8); }
    y += 7;
  };
  const room = (need, head) => { if (y + need > LIMIT) { doc.addPage(); pageTop(); y = Y0; if (head) deptHead(lastCat, true); } };
  const refCell = x => {
    if (x.ref && String(x.ref).trim()) return String(x.ref).replace(/≥/g, ">=").replace(/≤/g, "<=");
    const hasF = num(x.lowF) !== null || num(x.highF) !== null;
    if (!hasF || g === "Male" || g === "Female") return refText(x, g || "Male");
    const fmt = (lo, hi) => (num(lo) !== null && num(hi) !== null) ? lo + "-" + hi : (num(lo) !== null ? "> " + lo : "< " + hi);
    return "M: " + fmt(x.low, x.high) + "\nF: " + fmt(num(x.lowF) !== null ? x.lowF : x.low, num(x.highF) !== null ? x.highF : x.high);
  };
  // Text size: 10.2 normally; makeReportPDF draws the report at smaller sizes first when that saves a page and passes the size here.
  const FSZ = [10.2, 9.8, 9.4, 9.0, 8.7, 8.4, 8.1], padOf = f => f >= 9.8 ? 1.4 : f >= 9 ? 1.1 : f >= 8.5 ? 0.9 : 0.8;
  const FS = makeReportPDF._fs || 10.2; let PAD = padOf(FS);
  filled.forEach(({ t, rows }) => {
    const cat = (t.category || "").toUpperCase();
    const flags = rows.map(x => flagOf(x, g, x.value));
    const titled = rows.length > 1 || (rows[0] && rows[0].name.toLowerCase() !== t.name.toLowerCase() && (t.params || []).length > 1);
    const body = [];
    if (titled) body.push([{ content: t.name.toUpperCase() + (t.method ? "   (Method: " + t.method + ")" : ""), colSpan: NC, styles: { fontStyle: "bold", fontSize: FS - 0.2, textColor: [0, 50, 45] } }]);
    const kitOn = !!L.kitBox && !usePrev && kitCard(t), kitN = rows.filter(x => !isHead(x)).length, kitSpan = kitOn && kitN > 1 && !rows.some(isHead), kitRef = !kitSpan || new Set(rows.map(x => String(refCell(x)))).size > 1, KH = kitSpan ? (kitRef ? 11 : 8) : 17, kitNote = kitOn && t.note && t.note.trim() ? (doc.setFont("helvetica", "italic"), doc.setFontSize(8.2), noteLines(doc, t, titled, W - 2 * M - 6)) : [];
    rows.forEach((x, i) => body.push(kitOn && !isHead(x) ? [{ content: (rows.some(isHead) ? "   " : "") + x.name, styles: { minCellHeight: KH } }, String(x.value), ...(kitSpan && i > 0 ? [] : [{ content: "", colSpan: NC - 2, rowSpan: kitSpan ? kitN : 1, styles: { minCellHeight: KH }, kit: true }])] : isHead(x) ? [{ content: String(x.name).toUpperCase(), colSpan: NC, styles: { fontStyle: "bold", fontSize: FS - 0.6, textColor: HEADINK, fillColor: tint(BASE, 0.95), cellPadding: { top: 1.6, bottom: 1.2, left: 2.5, right: 2 } } }] : [(rows.some(isHead) ? "   " : "") + x.name, String(x.value), x.unit || "", ...(usePrev ? [prevCell(hist, t, x)] : []), refCell(x)]));
    if (kitNote.length) body.push([{ content: kitNote.join("\n"), colSpan: NC, styles: { fontStyle: "italic", fontSize: 8.2, textColor: [60, 60, 60], cellPadding: { top: 1.8, bottom: 1.8, left: 2.5, right: 2 } } }]);
    // auto page arrangement: estimate the table height and keep a test on one page when it fits on a page
    doc.setFont("helvetica", "bold"); doc.setFontSize(FS);
    const lines = (txt, w) => doc.splitTextToSize(String(txt || ""), w).length;
    const est = (titled ? 6.6 : 0) + rows.reduce((sum, x) => sum + (isHead(x) ? 6.2 : Math.max(lines(x.name, NW), lines(refCell(x).replace(/\n/g, " \n "), RW), String(refCell(x)).split("\n").length) * (FS * 0.41) + 2 * PAD + 0.2), 0) + 1 + (kitOn ? (kitSpan ? Math.max(kitN * KH, 17) : kitN * KH) + kitNote.length * 3.6 + 4 : 0);
    const avail = LIMIT - Y0 - HDR - 2;
    if (cat && cat !== lastCat) {
      if (lastCat !== null && L.newPagePerDept) { doc.addPage(); pageTop(); y = Y0; }
      room(HDR + Math.min(est + 5, avail));   // +5 mm safety: the heading must never be left alone at the bottom of a page
      lastCat = cat; deptHead(cat, false);
    } else if (lastCat === null) { room(HDR + Math.min(est + 5, avail)); lastCat = ""; deptHead("", false); }
    if (y + est + 5 > LIMIT && est <= avail && y > Y0 + HDR + 1) { doc.addPage(); pageTop(); y = Y0; deptHead(lastCat, true); }
    else room(12, true);
    const contHead = () => { pageTop(); const n = doc.internal.getCurrentPageInfo().pageNumber; if (!hdrPages.has(n)) { const sy = y; y = Y0; deptHead(lastCat, true); y = sy; } };
    doc.autoTable({
      startY: y, margin: { top: Y0 + (lastCat ? HDR : 7), left: M, right: M, bottom: H - LIMIT }, theme: "plain",
      body, tableLineWidth: 0.3, tableLineColor: [40, 40, 40],
      styles: { font: "helvetica", fontStyle: "bold", fontSize: FS, textColor: 0, cellPadding: { top: PAD, bottom: PAD, left: 2.5, right: 2 }, valign: "middle" },
      columnStyles: COLS,
      didParseCell: d => { const i = d.row.index - (titled ? 1 : 0); if (usePrev && d.section === "body" && d.column.index === 3 && i >= 0 && d.cell.colSpan === 1) { d.cell.styles.fontStyle = "normal"; d.cell.styles.textColor = [95, 95, 95]; d.cell.styles.fontSize = Math.max(7.5, FS - 1.8); } if (d.section === "body" && d.column.index === 1 && i >= 0 && flags[i]) { d.cell.styles.fontStyle = "bold"; d.cell.styles.textColor = flags[i] === "L" ? [29, 78, 216] : [220, 20, 20]; } },
      didDrawCell: d => {
        const i = d.row.index - (titled ? 1 : 0);
        if (kitOn && d.section === "body" && d.column.index === 2 && i >= 0 && d.cell.raw && d.cell.raw.kit) {   // ONE dashed box (one kit card covers all the rows of the test)
          doc.setDrawColor(15, 118, 110); doc.setLineWidth(0.25); doc.setLineDash([1, 1], 0);
          doc.rect(d.cell.x + 2, d.cell.y + 1.5, d.cell.width - 4, d.cell.height - 3); doc.setLineDash([], 0);
          doc.setDrawColor(40, 40, 40); doc.setLineWidth(0.3); return;
        }
        if (kitOn && d.section === "body" && d.column.index === 0 && i >= 0 && rows[i] && !isHead(rows[i])) {
          if (!kitRef) return;   // reference range under the test name
          const rf = String(refCell(rows[i]) || "").replace(/\n/g, " ").trim();
          if (rf) { doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(95, 95, 95); doc.text("Ref: " + doc.splitTextToSize(rf, 80)[0], d.cell.x + 2.5 + (rows.some(isHead) ? 3 : 0), d.cell.y + d.cell.height - 1.8); doc.setTextColor(0); }
          return;
        }
        if (d.section !== "body" || d.column.index !== 1 || i < 0 || !flags[i] || flags[i] === "A") return;
        doc.setFont("helvetica", "bold"); doc.setFontSize(FS);
        const tw = doc.getTextWidth(String(rows[i].value)), cx = d.cell.x + d.cell.width / 2 - tw / 2 - 3.2, cy = d.cell.y + d.cell.height / 2;
        if (flags[i] === "L") { doc.setFillColor(29, 78, 216); doc.triangle(cx - 1.4, cy - 1.1, cx + 1.4, cy - 1.1, cx, cy + 1.2, "F"); }
        else { doc.setFillColor(220, 20, 20); doc.triangle(cx - 1.4, cy + 1.1, cx + 1.4, cy + 1.1, cx, cy - 1.2, "F"); }
      },
      willDrawPage: () => contHead(), didDrawPage: () => contHead()
    });
    y = doc.lastAutoTable.finalY + 3;
    if (!kitOn && +L.kitGap > 0 && kitCard(t)) y = Math.min(y + (+L.kitGap), LIMIT);   // blank room to paste the rapid test card
    if (!kitNote.length && t.note && t.note.trim()) {
      doc.setFont("helvetica", "italic"); doc.setFontSize(8.2); doc.setTextColor(60);
      const nl = noteLines(doc, t, titled, W - 2 * M);
      room(nl.length * 3.6 + 2); doc.setFont("helvetica", "italic"); doc.setFontSize(8.2); doc.setTextColor(60); doc.text(nl, M, y + 2); y += nl.length * 3.6 + 3; doc.setTextColor(20);
    }
    y += 2;
  });
  if (c.remarks && c.remarks.trim()) {
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); const lines = wrapText(doc, c.remarks.trim(), W - 2 * M);
    room(8 + lines.length * 4.6);
    doc.setFont("helvetica", "bold"); doc.setTextColor(20); doc.text("Remarks:", M, y + 2);
    doc.setFont("helvetica", "bold"); doc.text(lines, M, y + 6.5); y += 8 + lines.length * 4.6;
  }
  { const o = { W, M, F: "helvetica", fs: 9, y: () => y, set: v => { y = v; }, room, limit: () => LIMIT }; drawSummaryPdf(doc, c, o); drawAdvicePdf(doc, c, o); drawReviewPdf(doc, L, o); }
  room(4.5);
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(40);
  doc.text("---------- End of report ----------", W / 2, y + 3, { align: "center" });
  // footer on every page
  const bars = (() => { try { return window.code128 ? window.code128(String(c.regNo || c.id || "")).widths : null; } catch (e) { return null; } })();
  const drawBarcode = (cx, yTop, hgt) => {
    if (!bars) return; const total = bars.reduce((a, b) => a + b, 0) + 20, mod = Math.min(0.42, 62 / total), w = total * mod;
    let x = cx - w / 2 + 10 * mod; doc.setFillColor(0, 0, 0);
    bars.forEach((b, i) => { if (i % 2 === 0) doc.rect(x, yTop, b * mod, hgt, "F"); x += b * mod; });
  };
  const sig = (img, x, yy, right) => { if (!img) return; try { const wd = 30, ht = 11; doc.addImage(img, imgFmt(img), right ? x - wd : x, yy, wd, ht); } catch (e) { } };
  const note1 = L.footer || "Note: Pathological Test have technical limitations. For any disparity repeated examination are required.";
  const note2 = L.footer ? "" : "No legal liability is accepted. Clinical correlation is also requested.";
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    if (opt.pre) {
      drawBarcode(W / 2, H - BOT - 13, 8);
      doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor(30); doc.text("Page " + i + " of " + pages, W - M, H - BOT - 3, { align: "right" });
      continue;
    }
    drawBarcode(W / 2, H - 44, 9);
    doc.setFont("helvetica", "normal"); doc.setFontSize(6.5); doc.setTextColor(90); doc.text(String(c.regNo || ""), W / 2, H - 32.5, { align: "center" });
    sig(L.sigPath, M + 1, H - 45); sig(L.sigTech, W - M - 1, H - 45, true);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5); doc.setTextColor(20);
    doc.text("Lab Incharge", M + 1, H - 30); doc.text(L.pathologist || "", M + 1, H - 26);
    if (L.pathologistQual) { doc.setFont("helvetica", "normal"); doc.setFontSize(7.8); doc.text(L.pathologistQual, M + 1, H - 22.5); }
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
    const rt = [L.technicianQual, L.technician ? "(" + L.technician.toUpperCase() + ")" : "", "Lab Technician"].filter(Boolean);
    rt.forEach((s, k) => doc.text(s, W - M - 1, H - 30 + (k - rt.length + 3) * 4, { align: "right" }));
    doc.setDrawColor(...BASE); doc.setLineWidth(0.3); doc.line(M, H - 18.5, W - M, H - 18.5);
    doc.setFont("helvetica", "bold"); doc.setFontSize(7.2); doc.setTextColor(0);
    doc.text(doc.splitTextToSize(note1, W - 2 * M - 30).slice(0, 2), M + 1, H - 15); if (note2) doc.text(note2, M + 1, H - 11.8);
    doc.setFont("helvetica", "bold"); doc.text("Page " + i + " of " + pages, W - M - 1, H - 11.8, { align: "right" });
    // coloured info strip at the bottom
    doc.setFillColor(...BASE); doc.rect(0, H - 8.5, W, 8.5, "F");
    doc.setFillColor(...tint(BASE, 0.55)); doc.rect(0, H - 9.4, W, 0.9, "F");
    const fi = footInfo(L); if (fi) { doc.setFont("helvetica", "bold"); let s = 8; doc.setFontSize(s); while (doc.getTextWidth(fi) > W - 2 * M && s > 5.5) { s -= 0.2; doc.setFontSize(s); } doc.setTextColor(255); doc.text(fi, W / 2, H - 3.4, { align: "center" }); }
  }
  pdfOut(("Report_" + c.regNo + "_" + (p.name || "patient")).replace(/[^\p{L}\p{N}_\-]+/gu, "_") + ".pdf", doc);
}

/* Classic report for pre-printed letterhead: typewriter font, boxed patient block,
   department heading, "Test : Result Units Ref.Ranges" table (matches the lab's old reports). */
function makeReportClassic(c, doc, L, TOP, BOT, opt = {}) {
  const W = 210, H = 297, M = 16, F = "courier", p = c.patient || {}, g = p.gender;
  const dmy = s => { const d = new Date(s); return pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + "/" + d.getFullYear(); };
  const cut = (s, n) => { s = String(s || "-"); return s.length > n ? s.slice(0, n - 1) + "." : s; };
  const filled = byDept((c.tests || []).map(t => ({ t, rows: pickRows(t.params) })).filter(x => x.rows.length), x => x.t.category);
  if (!filled.length) { toast("Enter at least one result before downloading the report.", "err"); return; }
  const histC = featOn("prevres") ? patientHistory(c) : [];
  const usePrevC = histC.length > 0 && filled.some(({ t, rows }) => rows.some(x => !isHead(x) && prevPick(histC, t, x)));
  const invest = filled.map(x => x.t.code || x.t.name.replace(/\s*\(.*?\)\s*/g, " ").trim()).join(", ") + " test";
  const BOXH = 27, Y0 = TOP + BOXH + 6;
  const drawn = new Set();
  const pageTop = () => {
    const n = doc.internal.getCurrentPageInfo().pageNumber; if (drawn.has(n)) return; drawn.add(n);
    if (opt.deco) opt.deco();
    doc.setDrawColor(60); doc.setLineWidth(0.3); doc.rect(M, TOP, W - 2 * M, BOXH);
    doc.setFontSize(10); doc.setTextColor(20);
    const left = [["Patient Name", pname(p)], ["Age/Sex", (p.age ? p.age + " " + (p.ageUnit || "Years") : "") + (p.gender ? "/ " + p.gender : "")], ["Refd.By", p.refDoctor || "Self"], ["Investigation", invest], ["Sample Coll.", c.sampleColl || "At Lab"]];
    left.forEach((r, i) => { const yy = TOP + 5.2 + i * 4.8; doc.setFont(F, "normal"); doc.text(r[0], M + 3, yy); doc.setFont(F, i === 2 || i === 4 ? "bold" : "normal"); doc.text(": " + cut(r[1], i === 1 ? 26 : 40), M + 38, yy); });
    doc.setFont(F, "normal"); doc.text("Sample Date: " + dmy(c.sampleAt || c.createdAt), W - M - 3, TOP + 5.2 + 4.8, { align: "right" });
  };
  pageTop();
  let y = Y0, lastCat = null;
  const room = need => { if (y + need > H - BOT) { doc.addPage(); pageTop(); y = Y0; } };
  filled.forEach(({ t, rows }) => {
    const cat = (t.category || "").toUpperCase();
    doc.setFont(F, "normal"); doc.setFontSize(10.5);
    const cRef = x => { if (x.ref && String(x.ref).trim()) return String(x.ref); return (num(x.lowF) !== null || num(x.highF) !== null) ? "a\nb" : refText(x, "Male"); };
    const estC = 8 + rows.reduce((sum, x) => sum + (isHead(x) ? 7 : Math.max(doc.splitTextToSize(String(x.name), usePrevC ? 60 : 64).length, doc.splitTextToSize(cRef(x), usePrevC ? 36 : 44).length, cRef(x).split("\n").length) * 4.3 + 3.8), 0);
    const availC = H - BOT - Y0 - 14;
    if (cat && cat !== lastCat) {
      if (lastCat !== null && L.newPagePerDept) { doc.addPage(); pageTop(); y = Y0; }
      room(8 + Math.min(estC + 4, availC));
      doc.setFont(F, "bolditalic"); doc.setFontSize(11.5); doc.setTextColor(20);
      const tw = doc.getTextWidth(cat); doc.text(cat, W / 2, y + 2, { align: "center" });
      doc.setLineWidth(0.3); doc.line(W / 2 - tw / 2, y + 3, W / 2 + tw / 2, y + 3);
      y += 8; lastCat = cat;
    }
    if (y + estC > H - BOT && estC <= availC && y > Y0 + 12) { doc.addPage(); pageTop(); y = Y0; } else room(16);
    doc.setFont(F, "bold"); doc.setFontSize(10); doc.text(t.name.toUpperCase() + (t.method ? "  (Method: " + t.method + ")" : ""), M, y + 2);
    y += 4;
    const flags = rows.map(x => flagOf(x, g, x.value));
    const refCell = x => {
      if (x.ref && String(x.ref).trim()) return String(x.ref).replace(/≥/g, ">=").replace(/≤/g, "<=");
      const hasF = num(x.lowF) !== null || num(x.highF) !== null;
      if (!hasF) return refText(x, "Male");
      const fmt = (lo, hi) => (num(lo) !== null && num(hi) !== null) ? lo + " - " + hi : (num(lo) !== null ? "> " + lo : "< " + hi);
      return "M: " + fmt(x.low, x.high) + "\nF: " + fmt(num(x.lowF) !== null ? x.lowF : x.low, num(x.highF) !== null ? x.highF : x.high);
    };
    doc.autoTable({
      startY: y, margin: { top: Y0, left: M, right: M, bottom: BOT }, theme: "plain", showHead: "everyPage",
      head: [usePrevC ? ["Test", ": Result", "Units", "Previous", "Ref.Ranges"] : ["Test", ": Result", "Units", "Ref.Ranges"]],
      body: rows.map((x, i) => isHead(x) ? [{ content: String(x.name).toUpperCase(), colSpan: usePrevC ? 5 : 4, styles: { fontStyle: "bolditalic", fontSize: 10, cellPadding: { top: 2.6, bottom: 1, left: 2, right: 2 } } }] : [x.name, ": " + String(x.value) + (flags[i] ? " " + flags[i] : ""), x.unit || "", ...(usePrevC ? [prevCell(histC, t, x)] : []), refCell(x)]),
      styles: { font: F, fontSize: 10.5, textColor: 20, cellPadding: { top: 1.9, bottom: 1.9, left: 2, right: 2 }, valign: "top" },
      headStyles: { font: F, fontStyle: "normal", fontSize: 10.5, lineWidth: { top: 0.3, bottom: 0.3 }, lineColor: 60 },
      columnStyles: usePrevC ? { 0: { cellWidth: 64, fontStyle: "bold" }, 1: { cellWidth: 24 }, 2: { cellWidth: 24 }, 3: { cellWidth: 28 } } : { 0: { cellWidth: 68, fontStyle: "bold" }, 1: { cellWidth: 32 }, 2: { cellWidth: 30 } },
      didParseCell: d => { if (usePrevC && d.section === "body" && d.column.index === 3 && d.cell.colSpan === 1) { d.cell.styles.fontStyle = "normal"; d.cell.styles.textColor = [95, 95, 95]; d.cell.styles.fontSize = 9; } if (d.section === "body" && d.column.index === 1 && flags[d.row.index]) { d.cell.styles.fontStyle = "bold"; d.cell.styles.textColor = flags[d.row.index] === "L" ? [29, 78, 216] : [180, 35, 24]; } },
      willDrawPage: () => pageTop(), didDrawPage: () => pageTop()
    });
    y = doc.lastAutoTable.finalY + 6;
    if (+L.kitGap > 0 && kitCard(t)) y += +L.kitGap;
    if (t.note && t.note.trim()) {
      doc.setFont(F, "italic"); doc.setFontSize(9); doc.setTextColor(50);
      const nl = noteLines(doc, t, true, W - 2 * M);
      room(nl.length * 4.2 + 2); doc.setFont(F, "italic"); doc.setFontSize(9); doc.setTextColor(50); doc.text(nl, M, y); y += nl.length * 4.2 + 4; doc.setTextColor(20);
    }
  });
  if (c.remarks && c.remarks.trim()) {
    doc.setFont(F, "normal"); doc.setFontSize(10); const lines = wrapText(doc, c.remarks.trim(), W - 2 * M);
    room(8 + lines.length * 4.6);
    doc.setFont(F, "bold"); doc.text("Remarks:", M, y);
    doc.setFont(F, "normal"); doc.text(lines, M, y + 5); y += 7 + lines.length * 4.6;
  }
  { const o = { W, M, F, fs: 10, y: () => y, set: v => { y = v; }, room, limit: () => H - BOT }; drawSummaryPdf(doc, c, o); drawAdvicePdf(doc, c, o); drawReviewPdf(doc, L, o); }
  room(8);
  doc.setFont(F, "italic"); doc.setFontSize(9.5); doc.setTextColor(60);
  doc.text("*** End of Report ***", W / 2, y + 3, { align: "center" });
  const pages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pages; i++) { doc.setPage(i); if (opt.foot) opt.foot(); if (pages > 1) { doc.setFont(F, "normal"); doc.setFontSize(8.5); doc.setTextColor(80); doc.text("Page " + i + " of " + pages, W - M, H - BOT + 4, { align: "right" }); } }
  pdfOut(("Report_" + c.regNo + "_" + (p.name || "patient")).replace(/[^\p{L}\p{N}_\-]+/gu, "_") + ".pdf", doc);
}

/* ---------------- PDF: bill ---------------- */


/* ---------------- summary of High / Low results ---------------- */
function abnormalList(c) {
  const g = (c.patient || {}).gender, out = [];
  (c.tests || []).forEach(t => pickRows(t.params).forEach(p => { if (isHead(p)) return; const f = flagOf(p, g, p.value); if (f) out.push({ name: p.name, value: p.value, unit: p.unit || "", f, ref: p.ref && String(p.ref).trim() ? String(p.ref) : refText(p, g || "Male") }); }));
  return out;
}
const abnLine = x => x.name + ": " + x.value + (x.unit ? " " + x.unit : "") + (x.f === "A" ? "  (abnormal)" : "  (normal " + String(x.ref).replace(/≥/g, ">=").replace(/≤/g, "<=") + ")");
function drawSummaryPdf(doc, c, o) {
  if (!(c.advice && c.advice.sum)) return;
  const L = abnormalList(c), F = o.F, fs = o.fs, wid = o.W - 2 * o.M, LW = 21, lh = fs * 0.46;
  o.room(24); let y = o.y();
  doc.setFont(F, "bold"); doc.setFontSize(fs + 2); doc.setTextColor(11, 110, 120);
  doc.text("SUMMARY OF ABNORMAL RESULTS", o.W / 2, y + 3, { align: "center" });
  doc.setDrawColor(11, 110, 120); doc.setLineWidth(0.4); doc.line(o.M, y + 5, o.W - o.M, y + 5); y += 9; o.set(y);
  doc.setFontSize(fs);
  const groups = [["High", "H", [200, 20, 20], "Increased:"], ["Low", "L", [29, 78, 216], "Decreased:"], ["Abn", "A", [150, 90, 0], "Abnormal:"]];
  let any = false;
  groups.forEach(([, f, col, lab]) => {
    const items = L.filter(x => x.f === f); if (!items.length) return; any = true;
    items.forEach((x, i) => {
      const w = doc.splitTextToSize(abnLine(x), wid - LW); o.room(w.length * lh + 2); y = o.y();
      doc.setFontSize(fs); if (!i) { doc.setFont(F, "bold"); doc.setTextColor(...col); doc.text(lab, o.M, y + 2.5); }
      doc.setFont(F, "normal"); doc.setTextColor(25); doc.text(w, o.M + LW, y + 2.5); y += w.length * lh + 1.2; o.set(y);
    });
    y += 1.5; o.set(y);
  });
  if (!any) { o.room(8); y = o.y(); doc.setFont(F, "normal"); doc.setFontSize(fs); doc.setTextColor(22, 120, 60); doc.text("All reported values are within the normal range.", o.M, y + 2.5); y += 6; o.set(y); }
  doc.setTextColor(20); y += 3; o.set(y);
}

/* ---------------- health advice block on the last page of the report ---------------- */
function drawAdvicePdf(doc, c, o) {
  if (!(c.advice && c.advice.on && String(c.advice.text || "").trim() && window.parseAdvice)) return;
  if (c.advice.sum) o.set(o.y() + 2);
  const blocks = parseAdvice(c.advice.text), F = o.F, fs = o.fs, wid = o.W - 2 * o.M, LW = 14;
  o.room(26); let y = o.y();
  doc.setFont(F, "bold"); doc.setFontSize(fs + 2); doc.setTextColor(11, 110, 120);
  doc.text("HEALTH ADVICE & PRECAUTIONS", o.W / 2, y + 3, { align: "center" });
  doc.setDrawColor(11, 110, 120); doc.setLineWidth(0.4); doc.line(o.M, y + 5, o.W - o.M, y + 5); y += 9;
  o.set(y);
  const colors = { EAT: [22, 120, 60], AVOID: [190, 30, 30], NOTE: [80, 80, 80] }, names = { EAT: "Eat:", AVOID: "Avoid:", NOTE: "Note:" };
  doc.setFontSize(fs);
  blocks.forEach(b => {
    const ls = b.lines.map(l => ({ k: l.k, w: doc.splitTextToSize(l.t, wid - (l.k ? LW : 0)) }));
    const lh = fs * 0.46, need = (b.h ? lh + 3 : 0) + ls.reduce((a, l) => a + l.w.length * lh + 1.2, 0) + 2;
    o.room(Math.min(need, 60)); y = o.y();
    if (b.h) { doc.setFont(F, "bold"); doc.setFontSize(fs + 0.5); doc.setTextColor(20); doc.text(b.h, o.M, y + 2.5); y += lh + 3; }
    ls.forEach(l => {
      if (y + l.w.length * lh > o.limit()) { o.room(l.w.length * lh + 2); y = o.y(); }
      doc.setFontSize(fs);
      if (l.k) { doc.setFont(F, "bold"); doc.setTextColor(...colors[l.k]); doc.text(names[l.k], o.M, y + 2.5); }
      doc.setFont(F, l.k === "NOTE" ? "italic" : "normal"); doc.setTextColor(30);
      doc.text(l.w, o.M + (l.k ? LW : 0), y + 2.5); y += l.w.length * lh + 1.2;
    });
    y += 2; o.set(y);
  });
  o.room(12); y = o.y(); doc.setFont(F, "italic"); doc.setFontSize(fs - 1); doc.setTextColor(90);
  const dl = doc.splitTextToSize(window.ADVICE_DISCLAIMER, wid); doc.text(dl, o.M, y + 2); y += dl.length * (fs * 0.42) + 3; doc.setTextColor(20); o.set(y);
}

/* ---------------- "review us on Google" QR at the end of the report ---------------- */
function drawReviewPdf(doc, L, o) {
  const u = String((L && L.reviewUrl) || "").trim(); if (!/^https:\/\//i.test(u) || !window.makeQR) return;
  let qr = null; try { qr = window.makeQR(u); } catch (e) { } if (!qr) return;
  o.room(30); const y = o.y() + 4, W = o.W, M = o.M, F = o.F, sz = 20, x0 = W - M - sz;
  doc.setDrawColor(200); doc.setLineWidth(0.25); doc.roundedRect(M, y, W - 2 * M, sz + 6, 2, 2);
  doc.setFont(F, "bold"); doc.setFontSize(o.fs + 1.5); doc.setTextColor(20); doc.text("Happy with our service?", M + 4, y + 9);
  doc.setFont(F, "normal"); doc.setFontSize(o.fs); doc.setTextColor(70); doc.text(doc.splitTextToSize("Scan the QR code and review us on Google. It helps other patients find a trusted lab. Thank you!", x0 - M - 12), M + 4, y + 14.5);
  const q = sz / qr.n, qx = x0 - 2, qy = y + 3; doc.setFillColor(0, 0, 0);
  for (let r = 0; r < qr.n; r++) for (let k = 0; k < qr.n; k++) if (qr.isDark(r, k)) doc.rect(qx + k * q, qy + r * q, q + 0.02, q + 0.02, "F");
  doc.setTextColor(20); o.set(y + sz + 8);
}

/* ---------------- sample labels (stickers) ---------------- */
// One 50 x 25 mm label per sample type (blood, urine ...) with patient, Reg No and barcode. Print on any sticker roll or plain paper.
function makeLabelPDF(c) {
  if (!pdfReady()) return;
  const { jsPDF } = window.jspdf, p = c.patient || {};
  const groups = {};
  (c.tests || []).forEach(t => { const st = (S.tests.find(x => x.id === t.testId) || {}).sample || t.sample || "Sample"; (groups[st] = groups[st] || []).push(t.code || t.name); });
  const keys = Object.keys(groups); if (!keys.length) keys.push("Sample");
  const W = 50, H = 25, doc = mkDoc({ unit: "mm", format: [W, H], orientation: "landscape" });
  let bars = null; try { bars = window.code128 ? window.code128(String(c.regNo || c.id || "")).widths : null; } catch (e) { }
  keys.forEach((k, i) => {
    if (i) doc.addPage([W, H], "landscape");
    doc.setTextColor(0); doc.setFont("helvetica", "bold"); doc.setFontSize(7);
    { const nm = String((S.lab && S.lab.name) || ""); let fs = 7; doc.setFontSize(fs); while (fs > 4.5 && doc.getTextWidth(nm) > W - 4) { fs -= 0.5; doc.setFontSize(fs); } let t = nm; while (t.length > 1 && doc.getTextWidth(t) > W - 4) t = t.slice(0, -1); doc.text(t, 2, 3.4); }
    doc.setFontSize(8.5); doc.text((pname(p) || "").slice(0, 28), 2, 7.6);
    doc.setFont("helvetica", "normal"); doc.setFontSize(6.5);
    doc.text(ageSex(p) + "  |  " + fmtDate(c.date || ymd(new Date())), 2, 10.8);
    doc.setFont("helvetica", "bold"); doc.text(k.slice(0, 16) + ": " + (groups[k] || []).join(", ").slice(0, 26), 2, 13.8);
    if (bars) { const total = bars.reduce((a, b) => a + b, 0) + 20, mod = Math.min(0.4, 44 / total); let x = 2 + 10 * mod; bars.forEach((b, j) => { if (j % 2 === 0) doc.rect(x, 15.2, b * mod, 6, "F"); x += b * mod; }); }
    doc.setFontSize(7); doc.text(String(c.regNo || "") + "-" + (i + 1), W / 2, 23.9, { align: "center" });
  });
  saveFile(("Labels_" + c.regNo).replace(/[^\p{L}\p{N}_\-]+/gu, "_") + ".pdf", doc.output("blob"));
}

function makeBillPDF(c, withLH) {
  if (!pdfReady()) return;
  const doc = mkDoc({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 14, L = S.lab || {}, m = money(c);
  if (withLH === undefined) withLH = defaultWithLH(L);
  const key = lhDesign(L), pre = pdfLayout(L);
  const TOP = withLH ? LHD(key).h + 6 : pre.top, BOT = withLH ? (key === "custom" ? pre.bottom : 16) : pre.bottom;
  if (withLH) drawLetterhead(doc, L, key, "BILL");
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(30);
  doc.text("BILL / RECEIPT", W / 2, TOP + 4, { align: "center" });
  pdfPatientBox(doc, c, W, M, TOP + 8, [["Bill No", c.regNo], ["Date", fmtDT(c.createdAt)], ["Status", m.due > 0 ? "Balance due" : "Paid"], ["", ""]]);
  doc.autoTable({
    startY: TOP + 36, margin: { top: TOP, left: M, right: M, bottom: BOT }, theme: "striped",
    willDrawPage: d => { if (withLH && d.pageNumber > 1) drawLetterhead(doc, L, key, "BILL"); },   // later pages of a long bill get the letterhead too, drawn before the rows
    head: [["#", "Test", "Amount"]],
    body: (c.packages || []).map(k => ["", "Package: " + k.name + "\n(" + (c.tests || []).filter(t => t.pkg === k.id).map(t => t.code || t.name).join(", ") + ")", rsPdf(k.price)])
      .concat((c.tests || []).filter(t => !t.pkg).map(t => ["", t.name, rsPdf(t.price)])).map((r, i) => { r[0] = i + 1; return r; }),
    styles: { fontSize: 9.5 }, headStyles: { fillColor: withLH ? LHD(key).color : [60, 60, 60] },
    columnStyles: { 0: { cellWidth: 12 }, 2: { halign: "right", cellWidth: 40 } }
  });
  let y = doc.lastAutoTable.finalY + 6;
  const line = (k, v, bold) => { doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(bold ? 10.5 : 9.5); doc.setTextColor(30); doc.text(k, W - M - 75, y); doc.text(v, W - M, y, { align: "right" }); y += 6; };
  line("Subtotal", rsPdf(m.sub)); line("Discount", "- " + rsPdf(m.disc)); line("Net Amount", rsPdf(m.net), true);
  line("Paid", rsPdf(m.paid)); line("Balance Due", rsPdf(m.due), true);
  if ((c.payments || []).length) {
    y += 4; doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(90);
    doc.text("Payments: " + c.payments.map(p => rsPdf(p.amount) + " by " + p.mode + " on " + fmtDate(p.at)).join("; "), M, y, { maxWidth: W - 2 * M });
  }
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110); doc.text("Thank you. This is a computer-generated receipt.", W / 2, Math.min(y + 12, H - BOT - 2), { align: "center" });
  if (withLH) for (let i = 1; i <= doc.internal.getNumberOfPages(); i++) { doc.setPage(i); drawLetterFooter(doc, L, key, false); }
  saveFile(("Bill_" + c.regNo + "_" + (c.patient?.name || "patient")).replace(/[^\p{L}\p{N}_\-]+/gu, "_") + ".pdf", doc.output("blob"));
}

/* ---------------- tests master ---------------- */
views.tests = {
  html() {
    if (!S.tests.length) return `<div class="top"><h1>Tests &amp; Rates</h1><a class="btn" href="#test-new">+ Add test</a></div><div class="card empty">${S.got.tests ? `No tests yet. Add your own, or start with 18 common tests (CBC, LFT, KFT, Lipid, Thyroid, Sugar, Urine…) with normal ranges.<div style="margin-top:12px"><button class="btn" id="loadDefaults" type="button">Load 18 common tests</button></div>` : "Loading…"}</div>`;
    let html = "", last = null;
    S.tests.forEach(t => {
      const cat = t.category || "Other";
      if (cat !== last) { if (last !== null) html += "</tbody>"; html += `<tbody><tr><th colspan="4" style="background:var(--bg)">${esc(cat)}</th></tr>`; last = cat; }
      html += `<tr class="click" data-tid="${esc(t.id)}" tabindex="0"><td><b>${esc(t.name)}</b>${t.code ? ` <span class="small muted">${esc(t.code)}</span>` : ""}${t.outLab ? ` <span class="pill pending" title="Done by another lab">Outsource: ${esc(t.outLab)}</span>` : ""}</td><td class="small muted">${(t.params || []).filter(x => !x.head).length} parameters</td><td class="small muted">${esc(t.sample || "")}</td><td class="num">${inr(t.price)}</td></tr>`;
    });
    const tName = id => (S.tests.find(t => t.id === id) || {}).code || (S.tests.find(t => t.id === id) || {}).name || "";
    const pk = S.packages.map(k => { const full = (k.testIds || []).reduce((a, id) => a + (+(S.tests.find(t => t.id === id) || {}).price || 0), 0);
      return `<tr class="click" data-pid="${esc(k.id)}" tabindex="0"><td><b>${esc(k.name)}</b><div class="small muted">${esc((k.testIds || []).map(tName).filter(Boolean).join(", "))}</div></td><td class="small muted">${(k.testIds || []).length} tests</td><td class="num small muted"><s>${inr(full)}</s></td><td class="num"><b>${inr(k.price)}</b></td></tr>`; }).join("");
    return `<div class="top"><div><h1>Tests &amp; Rates</h1><div class="sub">${S.tests.length} tests, ${S.packages.length} packages. Click a row to change it.</div></div><div class="actions"><a class="btn ghost" href="#package-new">+ Add package</a><a class="btn" href="#test-new">+ Add test</a></div></div>
      ${stdOutdated() || stdMissing() > 0 ? `<div class="stdnew"><div><b>New: ${stdMissing()} more tests${stdOutdated() ? " &amp; corrected normal ranges" : ""}</b><span>All parameters in proper order with sub-headings (e.g. CBC differential count, Urine physical / chemical / microscopic). Your rates will not change.</span></div><button class="btn" id="upStd2" type="button">Update now</button></div>` : ""}
      <div class="small muted" id="rngNote" style="margin:0 0 12px;padding:8px 12px;border:1px solid var(--line);border-radius:8px">ℹ️ Default normal ranges are general guidance only. Please check and edit them for your own kit and method. Every report must be checked and signed by your pathologist.</div>
      <section class="card" style="margin-bottom:16px"><h2>Packages / health checkups</h2>${pk ? `<div class="tbl-wrap"><table><tbody>${pk}</tbody></table></div>` : `<p class="small muted" style="margin:0">Group several tests at a special price, e.g. "Full Body Checkup" or "Fever Panel". <a href="#package-new">Add a package</a></p>`}</section>
      <section class="card"><input id="tsearch" type="search" placeholder="Search tests by name or code…" autocomplete="off" style="width:100%;max-width:100%;box-sizing:border-box;margin-bottom:12px"><div class="tbl-wrap"><table>${html}</tbody></table></div><div id="tnone" class="empty" style="display:none">No test found. Try another name or code.</div>
        <div class="actions" style="margin-top:14px"><button class="btn ghost sm" id="upStd" type="button">Update standard tests &amp; normal ranges</button><span class="small muted">Correct adult normal ranges, all parameters in the right order with sub-headings, auto-calculations and result dropdowns. Adds missing standard tests. Your rates stay the same.</span></div></section>`;
  },
  bind() {
    $("#loadDefaults") && ($("#loadDefaults").onclick = async () => {
      const list = window.DEFAULT_TESTS || []; if (!list.length) { toast("default-tests.js is missing.", "err"); return; }
      $("#loadDefaults").disabled = true;
      try { const b = S.db.batch(); list.forEach(t => { const { id, ...rest } = t; b.set(S.db.doc(lp("tests/" + id)), rest); }); await waitSave(b.commit()); toast("Tests added. Check the rates before use."); }
      catch (e) { $("#loadDefaults").disabled = false; toast(errMsg(e), "err"); }
    });
    const ts = $("#tsearch");
    if (ts) {
      const run = () => {
        const q = ts.value.trim().toLowerCase(); let shown = 0;
        $$("tbody").forEach(tb => {
          const rows = [...tb.querySelectorAll("tr[data-tid]")]; if (!rows.length) return;
          let any = 0; rows.forEach(r => { const ok = !q || r.textContent.toLowerCase().includes(q); r.style.display = ok ? "" : "none"; if (ok) any++; });
          const h = tb.querySelector("th[colspan]"); if (h) h.parentElement.style.display = any ? "" : "none";
          shown += any;
        });
        const n = $("#tnone"); if (n) n.style.display = shown ? "none" : "";
      };
      ts.oninput = run; window._tq && (ts.value = window._tq, run()); ts.addEventListener("input", () => { window._tq = ts.value; });
    }
    $$("tr[data-tid]").forEach(tr => { const go = () => location.hash = "test-" + tr.dataset.tid; tr.onclick = go; tr.onkeydown = e => { if (e.key === "Enter") go(); }; });
    $$("tr[data-pid]").forEach(tr => { const go = () => location.hash = "package-" + tr.dataset.pid; tr.onclick = go; tr.onkeydown = e => { if (e.key === "Enter") go(); }; });
    const doStd = async btn => {
      const plan = stdPlan(); if (!plan) return;
      const ok = await confirmBox(`${plan.upd.length} of your tests will get the correct normal ranges and parameters${plan.add.length ? `, and ${plan.add.length} new tests will be added` : ""}.\n\nYour rates stay the same. Normal ranges, units and parameters that YOU changed are kept as you set them (only our old standard values are replaced). Tests you made yourself are not changed. Old patient reports are not changed.`, "Update tests", { title: "Update standard tests?" });
      if (!ok) return;
      btn.disabled = true;
      try {
        const b = S.db.batch();
        plan.upd.forEach(([cur, d]) => { b.set(S.db.doc(lp("tests/" + cur.id)), clean(mergeStd(cur, d))); });
        plan.add.forEach(d => { const { id, ...rest } = d; b.set(S.db.doc(lp("tests/" + id)), clean(rest)); });
        await waitSave(b.commit());
        successPop({ title: "Tests updated", msg: `${plan.upd.length} tests now have the correct normal ranges${plan.add.length ? ` and ${plan.add.length} new tests were added` : ""}. Please check the rates of the new tests.`, actions: [{ label: "OK", primary: true }] });
      } catch (e) { btn.disabled = false; toast(errMsg(e), "err"); }
    };
    $("#upStd") && ($("#upStd").onclick = () => doStd($("#upStd")));
    $("#upStd2") && ($("#upStd2").onclick = () => doStd($("#upStd2")));
  }
};

/* standard test list sync */
// Merge the new standard test into the lab's copy WITHOUT overwriting what the lab changed itself.
// A value is "the lab's own" when it is different from every standard value we ever shipped (window.STD_FP).
function mergeStd(cur, d) {
  const fp = (window.STD_FP || {})[d.id] || { t: {}, p: {} }, fpP = window.stdParamFp, fpT = window.stdTextFp;
  const ownText = k => { const v = String(cur[k] || "").trim(); return !!v && !!fpT && !(fp.t[k] || []).includes(fpT(v)); };
  const { id, price, code, params: sp, ...std } = d, { id: cid, ...rest } = cur;
  const out = { ...rest, ...std, price: rest.price ?? price, code: rest.code || code, name: rest.name || std.name };
  ["category", "sample", "method", "note"].forEach(k => { if (ownText(k)) out[k] = rest[k]; });
  const curP = (cur.params || []), used = new Set();
  const params = (sp || []).map(s => {
    if (s.head) return s;
    const c = curP.find(x => !x.head && x.name === s.name && !used.has(x)); if (!c) return s; used.add(c);
    const isStd = fpP && (fp.p[s.name] || []).includes(fpP(c));
    return isStd ? s : c;                                  // the lab changed this parameter: keep it exactly
  });
  curP.forEach(c => { if (c.head || !c.name || used.has(c) || (sp || []).some(s => s.name === c.name)) return; if (fpP && (fp.p[c.name] || []).includes(fpP(c))) return; params.push(c); });   // keep only parameters the lab added or changed itself; drop our own old ones   // parameters the lab added itself
  out.params = params;
  return out;
}
const tKey = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
// A test the lab edited itself (saved from the Edit test form, or its values differ from every standard value we shipped) is never touched by "Update standard tests".
function isCustomTest(t) {
  if (!t) return false; if (t.custom) return true;
  const fp = (window.STD_FP || {})[t.id], fpP = window.stdParamFp, fpT = window.stdTextFp; if (!fp || !fpP || !fpT) return false;
  if (["category", "sample", "method", "note"].some(k => { const v = String(t[k] || "").trim(); return !!v && !(fp.t[k] || []).includes(fpT(v)); })) return true;
  return (t.params || []).some(c => !c.head && c.name && !(fp.p[c.name] || []).includes(fpP(c)));
}
function stdPlan() {
  const defs = window.DEFAULT_TESTS || []; if (!defs.length) { toast("default-tests.js is missing.", "err"); return null; }
  const used = new Set(), upd = [], add = [];
  defs.forEach(d => { const cur = S.tests.find(t => t.id === d.id); if (cur) { used.add(cur.id); if (!isCustomTest(cur)) upd.push([cur, d]); } });
  defs.forEach(d => { if (upd.some(u => u[1] === d)) return; if (S.tests.some(t => t.id === d.id)) return; /* the lab's own edited copy stays */ const cur = S.tests.find(t => !used.has(t.id) && tKey(t.name) === tKey(d.name)); if (cur) { used.add(cur.id); if (!isCustomTest(cur)) upd.push([cur, d]); } else add.push(d); });
  return { upd, add };
}
const stdMissing = () => (window.DEFAULT_TESTS || []).filter(d => !S.tests.some(t => t.id === d.id || tKey(t.name) === tKey(d.name))).length;
const stdOutdated = () => { const ids = new Set((window.DEFAULT_TESTS || []).map(d => d.id)); return S.tests.some(t => ids.has(t.id) && (+t.std || 0) < (window.STD_TESTS_VER || 0) && !isCustomTest(t)); };

/* ---------------- packages ---------------- */
let pw = null;
views.package = {
  html(id) {
    const isNew = id === "new", k = isNew ? null : S.packages.find(x => x.id === id);
    if (!isNew && !k) pw = null;
    if (!isNew && !k) return `<div class="card empty">${S.got.tests ? "Package not found. <a href=\"#tests\">Back</a>" : "Loading…"}</div>`;
    pw = isNew ? { id: newId(), name: "", price: "", testIds: [] } : { ...clone(k), testIds: k.testIds || [] };
    return `<div class="top"><div><h1>${isNew ? "Add package" : esc(pw.name)}</h1><div class="sub"><a href="#tests">← Tests &amp; Rates</a></div></div></div>
      <div class="grid2">
        <section class="card form">
          <label for="k_name">Package name *<input id="k_name" value="${esc(pw.name)}" placeholder="e.g. Full Body Checkup"></label>
          <label for="k_price">Package price (₹) *<input id="k_price" type="number" min="0" step="any" value="${esc(pw.price)}"></label>
          <div id="k_sum" class="bill"></div>
          <div class="actions"><button class="btn" id="k_save" type="button">Save package</button>${isNew ? "" : `<button class="btn danger" id="k_del" type="button">Delete</button>`}</div>
        </section>
        <section class="card form"><h2>Tests in this package</h2><input id="pk_q" type="search" autocomplete="off" placeholder="🔍 Search a test…" aria-label="Search a test" style="margin-bottom:10px"><div class="muted" id="pk_cnt" style="font-size:12.5px;margin:-2px 0 8px"></div><div class="pick">${S.tests.map(t => `<label><input type="checkbox" data-kt="${esc(t.id)}" ${pw.testIds.includes(t.id) ? "checked" : ""}> ${esc(t.name)}<span class="price">${inr(t.price)}</span></label>`).join("")}</div></section>
      </div>`;
  },
  bind() {
    if (!pw) return;
    const sum = () => { const full = pw.testIds.reduce((a, id) => a + (+(S.tests.find(t => t.id === id) || {}).price || 0), 0); const pr = +$("#k_price").value || 0;
      $("#k_sum").innerHTML = `<div><span>${pw.testIds.length} tests, separate price</span><b>${inr(full)}</b></div><div><span>Patient saves</span><b style="color:var(--ok)">${inr(Math.max(0, full - pr))}</b></div>`; };
    sum();
    const pkCnt = () => { const n = pw.testIds.length; $("#pk_cnt").textContent = n ? n + " selected" : "Tick the tests to include"; };
    const pkNorm = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    $("#pk_q").addEventListener("input", e => { const w = pkNorm(e.target.value).split(" ").filter(Boolean); let shown = 0; $$(".pick label").forEach(l => { const hit = w.every(x => pkNorm(l.textContent).includes(x)); l.style.display = hit ? "" : "none"; if (hit) shown++; }); const nf = $("#pk_none"); if (!shown && !nf) $(".pick").insertAdjacentHTML("beforeend", '<div id="pk_none" class="muted" style="padding:12px">No test found</div>'); else if (shown && nf) nf.remove(); });
    pkCnt();
    $$("[data-kt]").forEach(cb => cb.onchange = () => { dirty = true; const id = cb.dataset.kt; pw.testIds = cb.checked ? [...pw.testIds, id] : pw.testIds.filter(x => x !== id); sum(); pkCnt(); });
    ["k_name", "k_price"].forEach(i => $("#" + i).addEventListener("input", () => { dirty = true; sum(); }));
    $("#k_save").onclick = async () => {
      const k = { name: $("#k_name").value.trim(), price: +$("#k_price").value || 0, testIds: pw.testIds.filter(id => S.tests.some(t => t.id === id)) };
      if (!k.name) { toast("Enter a package name.", "err"); return; }
      if (k.testIds.length < 2) { toast("Select at least 2 tests.", "err"); return; }
      if (await put("packages/" + pw.id, k)) { dirty = false; toast("Package saved"); location.hash = "tests"; }
    };
    $("#k_del") && ($("#k_del").onclick = async () => { if (!(await confirmBox("Delete package " + pw.name + "?"))) return; if (await del("packages/" + pw.id)) { dirty = false; toast("Package deleted"); location.hash = "tests"; } });
  }
};
let tw = null;
views.test = {
  html(id) {
    const isNew = id === "new";
    const t = isNew ? null : S.tests.find(x => x.id === id);
    if (!isNew && !t) tw = null;
    if (!isNew && !t) return S.got.tests ? `<div class="card empty">Test not found. <a href="#tests">Back</a></div>` : `<div class="card empty">Loading…</div>`;
    tw = isNew ? { id: newId(), name: "", category: "", price: "", sample: "", method: "", code: "", note: "", params: [{ name: "", unit: "", low: "", high: "", lowF: "", highF: "", ref: "", options: "", formula: "" }] } : clone(t);
    const cats = [...new Set(S.tests.map(x => x.category).filter(Boolean))];
    return `
      <div class="top"><div><h1>${isNew ? "Add test" : esc(tw.name)}</h1><div class="sub"><a href="#tests">← All tests</a></div></div></div>
      <section class="card form">
        <div class="row">
          <label for="t_name">Test name *<input id="t_name" value="${esc(tw.name)}" placeholder="e.g. Complete Blood Count"></label>
          <label for="t_cat">Department / category<input id="t_cat" list="catList" value="${esc(tw.category)}" placeholder="e.g. Haematology"></label>
        </div>
        <datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist>
        <div class="row">
          <label for="t_price">Rate (₹) *<input id="t_price" type="number" min="0" step="any" value="${esc(tw.price)}"></label>
          <label for="t_code">Short code<input id="t_code" value="${esc(tw.code)}" placeholder="e.g. CBC"></label>
          <label for="t_sample">Sample type<input id="t_sample" value="${esc(tw.sample)}" placeholder="e.g. EDTA Blood"></label>
          <label for="t_method">Method (printed)<input id="t_method" value="${esc(tw.method)}" placeholder="optional"></label>
        </div>
        ${featOn("outsource") || S.isAdmin ? `<div class="row" style="align-items:flex-end">
          <label for="t_outLab">Outsourced to (another lab) - optional<input id="t_outLab" value="${esc(tw.outLab || "")}" placeholder="Leave empty if you do this test yourself" list="outLabList"></label>
          <label for="t_outCost">Cost we pay that lab (₹)<input id="t_outCost" type="number" min="0" step="any" value="${esc(tw.outCost ?? "")}" placeholder="e.g. 250"></label>
          <datalist id="outLabList">${[...new Set(S.tests.map(x => x.outLab).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join("")}</datalist>
        </div>
        <p class="small muted" style="margin:-8px 0 0">If you fill the lab name, this test is tracked in <b>Outsource</b> (sent, report received, payment to that lab). Only new patients are tracked, old patients are not changed.</p>` : ""}
        <h2 style="margin-top:8px">Parameters &amp; normal ranges</h2>
        <p class="small muted" style="margin:-8px 0 0">Fill Low/High for numbers. Use the Female columns only if women have a different range. For text results (e.g. Negative, Nil) leave Low/High empty and write the reference text.<br>
          <b>Dropdown options</b>: choices shown while typing the result, separated by commas (e.g. <span class="num">Nil, Trace, +, ++</span>). <b>Formula</b>: the value is calculated from other parameters, written in curly brackets (e.g. <span class="num">{Total Protein} - {Albumin}</span>).</p>
        <div class="tbl-wrap"><table class="ptable"><thead><tr><th>Move</th><th>Parameter</th><th>Unit</th><th>Low</th><th>High</th><th>Low (F)</th><th>High (F)</th><th>Reference text</th><th>Dropdown options</th><th>Formula</th><th></th></tr></thead><tbody id="pRows"></tbody></table></div>
        <div><button type="button" class="btn ghost sm" id="t_addp">+ Add parameter</button> <button type="button" class="btn ghost sm" id="t_addh">+ Add sub-heading</button></div>
        <label for="t_note">Interpretation / note printed below this test (optional)<textarea id="t_note" placeholder="e.g. HbA1c reflects average blood sugar of the last 2-3 months.">${esc(tw.note || "")}</textarea></label>
        <div class="actions" style="margin-top:8px">
          <button class="btn" id="t_save" type="button">Save test</button>
          ${isNew || !(window.DEFAULT_TESTS || []).some(d => d.id === tw.id) ? "" : `<button class="btn ghost" id="t_std" type="button" title="Replace the parameters and normal ranges of this test with the latest standard ones. Your rate is kept.">Update this test to standard</button>`}
          ${isNew ? "" : `<button class="btn danger" id="t_del" type="button">Delete test</button>`}
        </div>
      </section>`;
  },
  bind(id) {
    if (!tw) return;
    const drawRows = () => {
      const last = tw.params.length - 1;
      const mv = i => `<td class="mvc" style="white-space:nowrap"><span class="grip" title="Drag to reorder" aria-hidden="true">⋮⋮</span><button type="button" class="btn ghost sm mvb" data-up="${i}" aria-label="Move up" title="Move up"${i ? "" : " disabled"}>↑</button><button type="button" class="btn ghost sm mvb" data-dn="${i}" aria-label="Move down" title="Move down"${i < last ? "" : " disabled"}>↓</button></td>`;
      $("#pRows").innerHTML = tw.params.map((p, i) => p.head ? `<tr class="phead" data-row="${i}">${mv(i)}
        <td colspan="9"><div style="display:flex;align-items:center;gap:10px"><input data-i="${i}" data-k="name" value="${esc(p.name)}" style="max-width:340px;font-weight:800;text-transform:uppercase" aria-label="Sub-heading" placeholder="Sub-heading, e.g. Differential count"><span class="small muted" style="text-transform:none;font-weight:500;letter-spacing:0">Sub-heading (no result)</span></div></td>
        <td style="white-space:nowrap"><button type="button" class="btn danger sm" data-del="${i}" aria-label="Remove sub-heading">✕</button></td></tr>` : `<tr data-row="${i}">${mv(i)}
        <td><input data-i="${i}" data-k="name" value="${esc(p.name)}" style="min-width:150px" aria-label="Parameter name"></td>
        <td><input data-i="${i}" data-k="unit" value="${esc(p.unit)}" style="min-width:80px" aria-label="Unit"></td>
        ${["low","high","lowF","highF"].map(k => `<td><input data-i="${i}" data-k="${k}" value="${esc(p[k] ?? "")}" inputmode="decimal" style="width:76px" aria-label="${k}"></td>`).join("")}
        <td><input data-i="${i}" data-k="ref" value="${esc(p.ref)}" style="min-width:130px" aria-label="Reference text"></td>
        <td><input data-i="${i}" data-k="options" value="${esc(p.options || "")}" style="min-width:140px" aria-label="Dropdown options"></td>
        <td><input data-i="${i}" data-k="formula" value="${esc(p.formula || "")}" style="min-width:180px" aria-label="Formula"></td>
        <td style="white-space:nowrap"><button type="button" class="btn danger sm" data-del="${i}" aria-label="Remove parameter">✕</button></td></tr>`).join("");
      const swap = (a, b) => { if (a < 0 || b < 0 || a > last || b > last) return; dirty = true; [tw.params[a], tw.params[b]] = [tw.params[b], tw.params[a]]; drawRows(); const nb = document.querySelector(`#pRows [data-${b < a ? "up" : "dn"}="${b}"]`); if (nb && !nb.disabled) nb.focus(); };
      $$("#pRows [data-dn]").forEach(b => b.onclick = () => swap(+b.dataset.dn, +b.dataset.dn + 1));
      let dragI = null;
      $$("#pRows tr[data-row]").forEach(tr => {
        const gr = tr.querySelector(".grip");
        gr.onmousedown = () => tr.draggable = true;
        tr.ondragstart = e => { dragI = +tr.dataset.row; tr.classList.add("dragging"); try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(dragI)); } catch (x) {} };
        tr.ondragend = () => { tr.draggable = false; tr.classList.remove("dragging"); $$("#pRows .dropov").forEach(x => x.classList.remove("dropov")); };
        tr.ondragover = e => { if (dragI === null) return; e.preventDefault(); $$("#pRows .dropov").forEach(x => x.classList.remove("dropov")); tr.classList.add("dropov"); };
        tr.ondrop = e => { e.preventDefault(); const to = +tr.dataset.row; if (dragI === null || dragI === to) return; dirty = true; const [m] = tw.params.splice(dragI, 1); tw.params.splice(to, 0, m); dragI = null; drawRows(); };
      });
      $$("#pRows [data-up]").forEach(b => b.onclick = () => { const i = +b.dataset.up; if (!i) return; dirty = true; [tw.params[i - 1], tw.params[i]] = [tw.params[i], tw.params[i - 1]]; drawRows(); });
      $$("#pRows input").forEach(inp => inp.oninput = () => { dirty = true; tw.params[+inp.dataset.i][inp.dataset.k] = inp.value; });
      $$("#pRows [data-del]").forEach(b => b.onclick = () => { dirty = true; tw.params.splice(+b.dataset.del, 1); drawRows(); });
    };
    drawRows();
    $("#t_addp").onclick = () => { dirty = true; tw.params.push({ name: "", unit: "", low: "", high: "", lowF: "", highF: "", ref: "", options: "", formula: "" }); drawRows(); const ins = $$("#pRows input[data-k=name]"); ins[ins.length - 1].focus(); };
    $("#t_addh").onclick = () => { dirty = true; tw.params.push({ name: "", head: true }); drawRows(); const ins = $$("#pRows input[data-k=name]"); ins[ins.length - 1].focus(); };
    $$("section input, section textarea").forEach(i => { if (!i.dataset.k) i.addEventListener("input", () => dirty = true); });
    const isNew0 = id === "new";
    $("#t_save").onclick = async () => {
      const t = { name: $("#t_name").value.trim(), category: $("#t_cat").value.trim(), price: +$("#t_price").value || 0, code: $("#t_code").value.trim(), sample: $("#t_sample").value.trim(), method: $("#t_method").value.trim(), note: $("#t_note").value.trim(), ...($("#t_outLab") ? { outLab: $("#t_outLab").value.trim(), outCost: Math.max(0, +$("#t_outCost").value || 0) } : (tw.outLab ? { outLab: tw.outLab, outCost: tw.outCost || 0 } : {})),
        params: tw.params.filter(p => String(p.name).trim()).map(p => p.head ? { name: p.name.trim(), head: true } : ({ ...(p.soft ? { soft: true } : {}), ...(p.calc ? { calc: p.calc } : {}), name: p.name.trim(), unit: (p.unit || "").trim(), low: String(p.low ?? "").trim(), high: String(p.high ?? "").trim(), lowF: String(p.lowF ?? "").trim(), highF: String(p.highF ?? "").trim(), ref: (p.ref || "").trim(), options: (p.options || "").trim(), formula: (p.formula || "").trim() })) };
      if (!t.name) { toast("Enter a test name.", "err"); return; }
      const bad = t.params.find(p => !p.head && ["low","high","lowF","highF"].some(k => p[k] !== "" && num(p[k]) === null));
      if (bad) { toast(`Low/High for “${bad.name}” must be numbers. Put text in Reference text.`, "err"); return; }
      const badF = t.params.find(p => p.formula && !/^[\d\s.+\-*/()]*$/.test(p.formula.replace(/\{[^}]+\}/g, "1")));
      if (badF) { toast(`Formula for “${badF.name}” can use only {Parameter name}, numbers and + - * / ( ).`, "err"); return; }
      t.custom = true; if (!isNew0) t.std = window.STD_TESTS_VER || 0;   // edited by the lab: from now on it stays exactly as the lab set it
      if (await put("tests/" + tw.id, t)) { dirty = false; toast("Test saved"); location.hash = "tests"; }
    };
    $("#t_std") && ($("#t_std").onclick = async () => {
      const d = (window.DEFAULT_TESTS || []).find(x => x.id === tw.id), cur = S.tests.find(x => x.id === tw.id); if (!d || !cur) return;
      if (!(await confirmBox(`This test will get the latest standard parameters, units and normal ranges. Your changes in this test will be replaced.\n\nYour rate (₹${cur.price || 0}) and code stay the same.`, "Update this test", { title: "Update this test to standard?" }))) return;
      const { id, ...rest } = d; const nt = clean({ ...rest, price: cur.price ?? rest.price, code: cur.code || rest.code, std: window.STD_TESTS_VER || 0, ...(cur.outLab ? { outLab: cur.outLab, outCost: cur.outCost || 0 } : {}) });
      try { await waitSave(S.db.doc(lp("tests/" + tw.id)).set(nt)); dirty = false; toast("Test updated to the standard version"); location.hash = "tests"; } catch (e) { toast(errMsg(e), "err"); }
    });
    $("#t_del") && ($("#t_del").onclick = async () => {
      if (!(await confirmBox(`Delete the test “${tw.name}”? Old patient reports keep their results.`))) return;
      if (await del("tests/" + tw.id)) { dirty = false; toast("Test deleted"); location.hash = "tests"; }
    });
  }
};

/* ---------------- doctors & commission ---------------- */
const docKey = s => String(s || "").trim().toLowerCase().replace(/^dr\.?\s*/, "");
const commissionPct = name => { const d = S.doctors.find(x => docKey(x.name) === docKey(name)); return d ? (+d.commission || 0) : 0; };
let docEdit = null;
views.doctors = {
  html() {
    const ms = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const month = S.cases.filter(c => c.date >= ms);
    const stat = name => { const l = month.filter(c => docKey(c.patient?.refDoctor) === docKey(name)); const amt = l.reduce((a, c) => a + money(c).net, 0); return { n: l.length, amt }; };
    const d = docEdit ? S.doctors.find(x => x.id === docEdit) || {} : {};
    return `<div class="top"><div><h1>Referring Doctors</h1><div class="sub">Commission is worked out on the net bill of patients they refer</div></div></div>
      <section class="card form" style="margin-bottom:16px">
        <h2>${docEdit ? "Edit doctor" : "Add doctor"}</h2>
        <div class="row">
          <label for="dc_name">Doctor / hospital name *<input id="dc_name" value="${esc(d.name || "")}" placeholder="e.g. Dr. R.K. Singh"></label>
          <label for="dc_mobile">Mobile<input id="dc_mobile" value="${esc(d.mobile || "")}" inputmode="numeric"></label>
          <label for="dc_pct">Commission %<input id="dc_pct" type="number" min="0" max="100" step="any" value="${esc(d.commission ?? "")}" placeholder="e.g. 20"></label>
        </div>
        <div class="actions"><button class="btn" id="dc_save" type="button">${docEdit ? "Save changes" : "Add doctor"}</button>${docEdit ? `<button class="btn ghost" id="dc_cancel" type="button">Cancel</button>` : ""}</div>
      </section>
      <section class="card"><h2>This month</h2>
        ${S.doctors.length ? `<div class="tbl-wrap"><table><thead><tr><th>Doctor</th><th>Mobile</th><th class="num">Commission</th><th class="num">Patients</th><th class="num">Business</th><th class="num">Commission due</th><th></th></tr></thead><tbody>
        ${S.doctors.map(x => { const s = stat(x.name); return `<tr><td><b>${esc(x.name)}</b></td><td>${esc(x.mobile || "")}</td><td class="num">${+x.commission || 0}%</td><td class="num">${s.n}</td><td class="num">${inr(s.amt)}</td><td class="num"><b>${inr(Math.round(s.amt * (+x.commission || 0) / 100))}</b></td>
          <td><div class="actions"><button class="btn ghost sm" data-ed="${esc(x.id)}">Edit</button><button class="btn danger sm" data-dd="${esc(x.id)}">Delete</button></div></td></tr>`; }).join("")}
        </tbody></table></div>` : `<div class="empty">No doctors yet. Add the doctors who send you patients to track their business and commission.</div>`}
        <p class="small muted">For any other period, open Summary and pick the dates.</p>
      </section>`;
  },
  bind() {
    $$("#view input").forEach(i => i.addEventListener("input", () => dirty = true));
    $("#dc_save").onclick = async () => {
      if (badMobile($("#dc_mobile").value)) { toast("Mobile number must be exactly 10 digits.", "err"); return; }
      const d = { name: $("#dc_name").value.trim(), mobile: $("#dc_mobile").value.trim(), commission: Math.min(100, Math.max(0, +$("#dc_pct").value || 0)) };
      if (!d.name) { toast("Enter the doctor's name.", "err"); return; }
      if (!docEdit && S.doctors.some(x => docKey(x.name) === docKey(d.name))) { toast("This doctor is already added.", "err"); return; }
      if (await put("doctors/" + (docEdit || newId()), d)) { dirty = false; docEdit = null; toast("Doctor saved"); render(); }
    };
    $("#dc_cancel") && ($("#dc_cancel").onclick = () => { dirty = false; docEdit = null; render(); });
    $$("[data-ed]").forEach(b => b.onclick = () => { dirty = false; docEdit = b.dataset.ed; render(); window.scrollTo(0, 0); });
    $$("[data-dd]").forEach(b => b.onclick = async () => { const x = S.doctors.find(d => d.id === b.dataset.dd); if (!(await confirmBox("Delete " + x.name + "? Old patient records keep the name."))) return; if (await del("doctors/" + x.id)) toast("Doctor deleted"); });
  }
};


/* ---------------- home collection bookings ---------------- */
const BK_ST = { booked: ["pending", "Booked"], collected: ["completed", "Sample collected"], cancelled: ["due", "Cancelled"] };
let bkEdit = null, bkFilter = "upcoming";
// Support numbers: supportPhone = CALL number (only shown, not a link). supportWa = WhatsApp number (opens WhatsApp). If no WhatsApp number is set the call number is used.
const supWa = () => S.app.supportWa || S.app.supportPhone || window.SUPPORT_PHONE || "";
const waTo = (mobile, msg) => { const m = String(mobile || "").replace(/\D/g, "").slice(-10); return m.length === 10 ? "https://wa.me/91" + m + "?text=" + encodeURIComponent(msg) : ""; };
// A clear, professional WhatsApp message for the software provider. Lab details are added so support can reply without asking again.
function supportMsg(topic, extra) {
  const app = S.app.appName || window.APP_NAME || "PathoSathi", end = licEnd();
  const plan = S.isAdmin || !end ? "" : S.licState === "expired" ? "Expired on " + fmtDate(end) : isTrial() ? "Free demo till " + fmtDate(end) : "Active till " + fmtDate(end);
  const lines = ["Namaste,", "I am contacting you from " + app + " (pathology lab software).", "", "*Subject:* " + topic, "",
    "*Lab:* " + (S.profile.labName || S.lab.name || "-")];
  if (S.profile.ownerName) lines.push("*Owner:* " + S.profile.ownerName);
  if (S.profile.mobile) lines.push("*Mobile:* " + S.profile.mobile);
  lines.push("*Login email:* " + (S.user ? S.user.email : "-"));
  if (plan) lines.push("*Plan:* " + plan);
  if (extra) lines.push("", extra);
  lines.push("", "Please help me with this. Thank you.");
  return lines.join("\n");
}
views.bookings = {
  html() {
    const today = ymd(new Date()), all = S.bookings.slice().sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    const list = all.filter(b => bkFilter === "all" ? true : bkFilter === "today" ? b.date === today : b.status === "booked" && b.date >= today);
    const todayN = all.filter(b => b.date === today && b.status === "booked").length, upN = all.filter(b => b.status === "booked" && b.date >= today).length;
    const d = bkEdit ? S.bookings.find(x => x.id === bkEdit) || {} : {};
    return `<div class="top"><div><h1>Home Collection</h1><div class="sub">Book sample pick-ups from patients' homes and keep track of them</div></div></div>
      <div class="kpis"><div class="kpi ik">${ic("clock", "c4")}<div><span>Today</span><b>${todayN}</b><em>pick-ups to do</em></div></div><div class="kpi ik">${ic("lab", "c2")}<div><span>Upcoming</span><b>${upN}</b><em>booked</em></div></div></div>
      <section class="card form" style="margin-bottom:16px"><h2>${bkEdit ? "Edit booking" : "New booking"}</h2>
        <div class="row"><label for="bk_name">Patient name *<input id="bk_name" value="${esc(d.name || "")}"></label><label for="bk_mobile">Mobile *<input id="bk_mobile" inputmode="numeric" inputmode="numeric" maxlength="15" value="${esc(d.mobile || "")}"></label></div>
        <label for="bk_addr">Home address *<input id="bk_addr" value="${esc(d.address || "")}" placeholder="House, street, landmark"></label>
        <div class="row"><label for="bk_date">Date *<input id="bk_date" type="date" value="${esc(d.date || today)}"></label><label for="bk_time">Time<input id="bk_time" type="time" value="${esc(d.time || "")}"></label><label for="bk_by">Collected by<input id="bk_by" value="${esc(d.by || "")}" placeholder="Phlebotomist name"></label></div>
        <label for="bk_tests">Tests / notes<input id="bk_tests" value="${esc(d.tests || "")}" placeholder="e.g. CBC, Sugar fasting (8 hrs fasting)"></label>
        <div class="actions"><button class="btn" id="bk_save" type="button">${bkEdit ? "Save changes" : "Add booking"}</button>${bkEdit ? `<button class="btn ghost" id="bk_cancel" type="button">Cancel</button>` : ""}</div>
      </section>
      <section class="card"><div class="actions" style="margin-bottom:12px"><div class="seg" id="bk_f">${[["upcoming", "Upcoming"], ["today", "Today"], ["all", "All"]].map(([k, l]) => `<button type="button" data-k="${k}" class="${bkFilter === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
        ${list.length ? `<div class="tbl-wrap"><table><thead><tr><th>When</th><th>Patient</th><th>Address</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(b => `<tr><td class="small"><b>${esc(fmtDate(b.date))}</b><div class="muted">${esc(b.time || "")}</div></td>
          <td><b>${esc(b.name)}</b><div class="small muted">${esc(b.mobile || "")}${b.tests ? " · " + esc(b.tests) : ""}</div></td>
          <td class="small">${esc(b.address || "")}${b.by ? `<div class="muted">By ${esc(b.by)}</div>` : ""}</td>
          <td><span class="pill ${BK_ST[b.status || "booked"][0]}">${BK_ST[b.status || "booked"][1]}</span></td>
          <td><div class="actions" style="gap:6px">${(b.status || "booked") === "booked" ? `<button class="btn sm" data-reg="${esc(b.id)}" type="button">Register patient</button>` : ""}
            ${waTo(b.mobile, "") ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waTo(b.mobile, `Namaste ${b.name}, aapka home sample collection ${fmtDate(b.date)}${b.time ? " " + b.time : ""} ko booked hai. ${S.lab.name || ""}`))}">WhatsApp</a>` : ""}
            <button class="btn ghost sm" data-be="${esc(b.id)}" type="button">Edit</button>
            ${(b.status || "booked") === "booked" ? `<button class="btn ghost sm" data-bc="${esc(b.id)}" type="button">Cancel</button>` : ""}
            <button class="btn danger sm" data-bd="${esc(b.id)}" type="button" aria-label="Delete booking">✕</button></div></td></tr>`).join("")}
        </tbody></table></div>` : `<div class="empty">No bookings here. Add a booking above when a patient asks for home collection.</div>`}
      </section>`;
  },
  bind() {
    $$("#view input").forEach(i => i.addEventListener("input", () => dirty = true));
    $$("#bk_f button").forEach(b => b.onclick = () => { bkFilter = b.dataset.k; render(); });
    $("#bk_save").onclick = async () => {
      if (badMobile($("#bk_mobile").value, true)) { toast("Enter the 10 digit mobile number.", "err"); return; }
      const d = { name: $("#bk_name").value.trim(), mobile: $("#bk_mobile").value.trim(), address: $("#bk_addr").value.trim(), date: $("#bk_date").value, time: $("#bk_time").value, by: $("#bk_by").value.trim(), tests: $("#bk_tests").value.trim() };
      if (!d.name || !d.address || !d.date) { toast("Enter the patient name, address and date.", "err"); return; }
      const old = bkEdit ? S.bookings.find(x => x.id === bkEdit) : null;
      d.status = old ? old.status || "booked" : "booked"; d.createdAt = old ? old.createdAt : new Date().toISOString();
      if (await put("bookings/" + (bkEdit || newId()), d)) { dirty = false; bkEdit = null; toast(`Booking saved · Pick-up for ${d.name} on ${fmtDate(d.date)}`); render(); }
    };
    $("#bk_cancel") && ($("#bk_cancel").onclick = () => { dirty = false; bkEdit = null; render(); });
    $$("[data-be]").forEach(b => b.onclick = () => { dirty = false; bkEdit = b.dataset.be; render(); window.scrollTo(0, 0); });
    $$("[data-bc]").forEach(b => b.onclick = async () => { const x = S.bookings.find(q => q.id === b.dataset.bc); if (!(await confirmBox("Cancel the booking for " + x.name + "?", "Cancel booking"))) return; if (await put("bookings/" + x.id, { ...x, status: "cancelled" })) toast("Booking cancelled"); });
    $$("[data-bd]").forEach(b => b.onclick = async () => { const x = S.bookings.find(q => q.id === b.dataset.bd); if (!(await confirmBox("Delete the booking for " + x.name + "?"))) return; if (await del("bookings/" + x.id)) toast("Booking deleted"); });
    $$("[data-reg]").forEach(b => b.onclick = async () => { const x = S.bookings.find(q => q.id === b.dataset.reg); S.regPrefill = { name: x.name, mobile: x.mobile, address: x.address }; await put("bookings/" + x.id, { ...x, status: "collected" }); location.hash = "register"; });
  }
};

/* ---------------- pending dues ---------------- */
views.dues = {
  html() {
    const rows = S.cases.map(c => ({ c, m: money(c) })).filter(x => x.m.due > 0).sort((a, b) => String(a.c.date).localeCompare(String(b.c.date)));
    const tot = rows.reduce((a, x) => a + x.m.due, 0);
    return `<div class="top"><div><h1>Pending Dues</h1><div class="sub">Patients who still have to pay. Oldest first.</div></div><div class="actions"><button class="btn ghost" id="du_csv" type="button">Download CSV</button>${rows.length ? `<button class="btn" id="du_clear" type="button">Clear all dues</button>` : ""}</div></div>
      <div class="kpis"><div class="kpi ik">${ic("alert", "c5")}<div><span>Total pending</span><b>${inr(tot)}</b><em>${rows.length} patient${rows.length === 1 ? "" : "s"}</em></div></div></div>
      <section class="card">${rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Mobile</th><th class="num">Bill</th><th class="num">Paid</th><th class="num">Due</th><th></th></tr></thead><tbody>
        ${rows.map(({ c, m }) => { const p = c.patient || {}, days = Math.max(0, Math.floor((Date.now() - new Date(c.date + "T00:00:00").getTime()) / 864e5)); return `<tr class="click" data-id="${esc(c.id)}" tabindex="0"><td class="small">${esc(fmtDate(c.date))}<div class="muted">${days} day${days === 1 ? "" : "s"} ago</div></td><td><b>${esc(pname(p))}</b><div class="small muted">Reg ${esc(c.regNo)}</div></td><td>${esc(p.mobile || "—")}</td><td class="num">${inr(m.net)}</td><td class="num">${inr(m.paid)}</td><td class="num"><b style="color:var(--high)">${inr(m.due)}</b></td>
          <td>${waTo(p.mobile, "") ? `<a class="btn ghost sm" target="_blank" rel="noopener" onclick="event.stopPropagation()" href="${esc(waTo(p.mobile, `Namaste ${pname(p)}, ${S.lab.name || "hamari lab"} me aapka ${inr(m.due)} baaki hai (Reg ${c.regNo}). Kripya jaldi jama kar dijiye. Dhanyawad.`))}">WhatsApp reminder</a>` : ""}</td></tr>`; }).join("")}
        </tbody></table></div>` : `<div class="empty">No pending dues. Everyone has paid in full. ✓</div>`}</section>`;
  },
  bind() {
    bindCaseClicks();
    if ($("#du_clear")) $("#du_clear").onclick = async () => {
      const rows = S.cases.map(c => ({ c, m: money(c) })).filter(x => x.m.due > 0), tot = rows.reduce((a, x) => a + x.m.due, 0);
      if (!rows.length) return;
      if (!(await confirmBox(`Clear ALL pending dues? ${rows.length} patient${rows.length === 1 ? "" : "s"}, total ${inr(tot)} will be marked as paid in full (recorded as Cash received today). This cannot be undone in one click.`, "Yes, clear all"))) return;
      const at = new Date().toISOString(); let ok = 0;
      for (const { c, m } of rows) { const w = clone(c); w.payments = (w.payments || []).concat([{ amount: r2(m.due), mode: "Cash", at }]); if (await put("cases/" + c.id, stripId(w))) ok++; else break; }
      toast(ok === rows.length ? `All dues cleared (${ok} patient${ok === 1 ? "" : "s"}, ${inr(tot)})` : `${ok} of ${rows.length} cleared. Please try again for the rest.`, ok === rows.length ? undefined : "warn");
      render();
    };
    $("#du_csv").onclick = () => { const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"'; const rows = S.cases.map(c => ({ c, m: money(c) })).filter(x => x.m.due > 0); saveFile("Pending_Dues_" + ymd(new Date()) + ".csv", "\ufeff" + [["Date", "Reg No", "Patient", "Mobile", "Bill", "Paid", "Due"], ...rows.map(({ c, m }) => [c.date, c.regNo, pname(c.patient || {}), (c.patient || {}).mobile || "", m.net, m.paid, m.due])].map(r => r.map(q).join(",")).join("\n")); };
  }
};


/* ---------------- staff logins ---------------- */
// Staff must confirm their email first, so nobody else can sign up with a staff member's email and get into the lab.
let verifySent = false;
function staffVerifyScreen(user, labName) {
  document.body.classList.add("auth"); $("#banner").innerHTML = "";
  if (!verifySent) { verifySent = true; user.sendEmailVerification().catch(() => {}); }
  $("#view").innerHTML = `<div class="card login" style="margin:60px auto;max-width:460px;text-align:center"><h1>Confirm your email</h1><p class="muted">You are added as staff${labName ? " of <b>" + esc(labName) + "</b>" : ""}. We sent a link to <b>${esc(user.email)}</b>. Open it, then press the button below. (Check the spam folder too.)</p>
    <div class="actions" style="justify-content:center"><button class="btn" id="vf_ok" type="button">I have confirmed</button><button class="btn ghost" id="vf_re" type="button">Send again</button><button class="btn ghost" id="vf_out" type="button">Log out</button></div></div>`;
  $("#vf_ok").onclick = async () => { try { await user.reload(); } catch (e) {} if (firebase.auth().currentUser && firebase.auth().currentUser.emailVerified) location.reload(); else toast("Email is not confirmed yet. Open the link in the email first.", "warn"); };
  $("#vf_re").onclick = async () => { try { await user.sendEmailVerification(); toast("Email sent again"); } catch (e) { toast("Please wait a minute and try again.", "warn"); } };
  $("#vf_out").onclick = () => firebase.auth().signOut();
}
const STAFF_ROLES = { staff: "Staff (can add patients, results, billing)", viewer: "View only (can see, cannot change)" };
views.staff = {
  html() {
    return `<div class="top"><div><h1>Staff</h1><div class="sub">Give your receptionist or technician their own login. They work in your lab's data under your plan.</div></div></div>
      <section class="card form" style="margin-bottom:16px"><h2>Add staff member</h2>
        <div class="row"><label for="st_name">Name<input id="st_name" placeholder="e.g. Ramesh (Technician)"></label><label for="st_email">Their email *<input id="st_email" type="email" placeholder="staff@gmail.com" autocomplete="off"></label>
          <label for="st_role">Access<select id="st_role">${Object.entries(STAFF_ROLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></label></div>
        <div class="actions"><button class="btn" id="st_add" type="button">Add staff</button></div>
        <p class="small muted" style="margin:0"><b>How it works:</b> add their email here. Then they open the lab website, tap <b>Create an account</b> with the <b>same email</b> and log in. They will see your lab's data. Staff cannot open Lab Settings, Plan, Summary, Expenses or this Staff page.</p>
      </section>
      <section class="card"><h2>Your staff</h2>${S.staff.length ? `<div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Access</th><th></th></tr></thead><tbody>${S.staff.map(s => `<tr><td><b>${esc(s.name || "—")}</b></td><td>${esc(s.email)}</td><td><select data-role="${esc(s.id)}" style="width:auto">${Object.entries(STAFF_ROLES).map(([k, v]) => `<option value="${k}" ${s.role === k ? "selected" : ""}>${k === "staff" ? "Staff" : "View only"}</option>`).join("")}</select></td><td><button class="btn danger sm" data-rm="${esc(s.id)}" type="button">Remove</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No staff yet. Add the first one above.</div>`}</section>`;
  },
  bind() {
    $$("#view input").forEach(i => i.addEventListener("input", () => dirty = true));
    $("#st_add").onclick = async () => {
      const email = $("#st_email").value.trim().toLowerCase(), name = $("#st_name").value.trim(), role = $("#st_role").value;
      if (!/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(email)) { toast("Enter a valid email address.", "err"); return; }
      if (email === String(S.user.email).toLowerCase()) { toast("This is your own email. Add your staff member's email.", "err"); return; }
      const b = $("#st_add"); b.disabled = true;
      try {
        const batch = S.db.batch();
        batch.set(S.db.doc(lp("staff/" + email)), { email, name, role, addedAt: new Date().toISOString() });
        batch.set(S.db.doc("staffLinks/" + email), { email, ownerUid: S.user.uid, role, labName: (S.lab && S.lab.name) || S.profile.labName || "" });
        await batch.commit(); dirty = false;
        successPop({ title: "Staff added ✓", msg: `${name || email} can now create an account with ${email} on the lab website and start working.`, actions: [{ label: "OK", primary: true }] }); render();
      } catch (e) { toast(e && e.code === "permission-denied" ? "Could not add. This email may already be staff in another lab, or your plan is not active." : errMsg(e), "err"); }
      b.disabled = false;
    };
    $$("[data-role]").forEach(s => s.onchange = async () => { const x = S.staff.find(q => q.id === s.dataset.role); try { const batch = S.db.batch(); batch.update(S.db.doc(lp("staff/" + x.id)), { role: s.value }); batch.update(S.db.doc("staffLinks/" + x.id), { role: s.value }); await batch.commit(); toast("Access updated"); } catch (e) { toast(errMsg(e), "err"); } });
    $$("[data-rm]").forEach(b => b.onclick = async () => { const x = S.staff.find(q => q.id === b.dataset.rm); if (!(await confirmBox("Remove " + (x.name || x.email) + "? They will not be able to open your lab any more.", "Remove"))) return; try { const batch = S.db.batch(); batch.delete(S.db.doc(lp("staff/" + x.id))); batch.delete(S.db.doc("staffLinks/" + x.id)); await batch.commit(); toast("Staff removed"); } catch (e) { toast(errMsg(e), "err"); } });
  }
};

/* ---------------- help & support ---------------- */
views.help = {
  html() {
    const sup = S.app.supportPhone, T = S.tickets || [];
    return `<div class="top"><div><h1>Help &amp; Support</h1><div class="sub">Send your question to the software team. We reply here.${S.app.supportHours ? ` <b>Support hours: ${esc(S.app.supportHours)}.</b>` : ""}</div></div></div>
      <div class="grid2">
        <section class="card form"><h2>Send a message</h2>
          <label for="h_sub">Subject<select id="h_sub">${["Question about the software", "Problem / error", "Plan, payment or activation", "Change login email", "Change password", "New feature request", "Other"].map(x => `<option>${x}</option>`).join("")}</select></label>
          <div id="h_em_box" hidden><label for="h_newem">New email *<input id="h_newem" type="email" autocomplete="off" placeholder="the correct email you want to log in with"></label><p class="small muted" style="margin:4px 0 0">Your login email now: <b>${esc(S.user ? S.user.email : "")}</b>. We will change it and send you the new login details on WhatsApp.</p></div>
          <p id="h_pw_note" class="small muted" hidden style="margin:0">We will set a temporary password and send it to your registered mobile on WhatsApp. Please do <b>not</b> type your password here. You can also use "Forgot password" on the login page if you can receive email.</p>
          <input id="hp_help" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
          <label for="h_msg"><span id="h_msg_l">Your message *</span><textarea id="h_msg" rows="5" maxlength="2900" placeholder="Write what you need. Mention the page or the patient if it is a problem."></textarea></label>
          <div class="actions"><button class="btn" id="h_send" type="button">Send message</button>${S.app.supportEmail ? `<a class="btn ghost" href="mailto:${esc(S.app.supportEmail)}">Email us</a>` : ""}${supWa() ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(waTo(supWa(), supportMsg("Help needed", "My query:\n(please type your problem here)")) || "#")}">WhatsApp us</a>` : ""}</div>
        </section>
        <section class="card form"><h2>Check my connection</h2>
          <p class="small muted" style="margin:-6px 0 0">If saving is slow, fails, or old data comes back after saving, press this. It tests your internet, plan and saving, and shows what is wrong.</p>
          <div class="actions"><button class="btn ghost" id="h_diag" type="button">Check my connection</button></div><div id="h_diag_out" class="small" style="line-height:1.7"></div>
        </section>
        <section class="card"><h2>Your messages</h2>
          ${T.length ? T.map(t => `<div class="tkt"><div class="tkt-h"><b>${esc(t.subject || "Message")}</b><span class="pill ${t.status === "resolved" ? "completed" : "pending"}">${t.status === "resolved" ? "Resolved" : t.reply ? "Replied" : "Open"}</span></div><div class="small muted">${esc(fmtDT(t.createdAt))}</div><p>${esc(t.message)}</p>${t.reply ? `<div class="tkt-r"><b>Reply from support</b><p>${esc(t.reply)}</p></div>` : ""}</div>`).join("") : `<div class="empty">No messages yet.</div>`}
        </section>
      </div>`;
  },
  bind() {
    $$("#view textarea").forEach(i => i.addEventListener("input", () => dirty = true));
    $("#h_diag") && ($("#h_diag").onclick = async () => {
      const box = $("#h_diag_out"), lines = []; const show = () => box.innerHTML = lines.map(l => `<div>${esc(l)}</div>`).join("");
      const step = async (name, fn) => { const t0 = Date.now(); try { const r = await Promise.race([fn(), new Promise((_, rj) => setTimeout(() => rj({ code: "timeout (more than 12 seconds)" }), 12000))]); lines.push("✅ " + name + " (" + (Date.now() - t0) + " ms)" + (r ? " - " + r : "")); } catch (e) { lines.push("❌ " + name + ": " + ((e && (e.code || e.message)) || e)); } show(); };
      $("#h_diag").disabled = true; lines.push("Internet: " + (navigator.onLine ? "connected" : "OFFLINE")); lines.push("Logged in as: " + (S.user && S.user.email) + (S.isStaff ? " (staff)" : "")); show();
      const base = S.labUid || S.user.uid;
      await step("Read plan", async () => { const s = await S.db.doc("licenses/" + base).get({ source: "server" }); return s.exists ? "valid till " + new Date(s.data().validUntil && s.data().validUntil.toDate ? s.data().validUntil.toDate() : s.data().validUntil).toLocaleDateString("en-IN") + (s.data().suspended ? " (PAUSED)" : "") : "no plan found"; });
      await step("Read your data from server", async () => { const s = await S.db.collection("labs/" + base + "/cases").limit(1).get({ source: "server" }); return "ok"; });
      await step("Save a test record to server", async () => { await S.db.doc("labs/" + base + "/diag/ping").set({ at: new Date().toISOString() }); return "saved"; });
      await step("Read it back", async () => { const s = await S.db.doc("labs/" + base + "/diag/ping").get({ source: "server" }); return s.exists ? "found" : "missing"; });
      lines.push("If any line shows ❌, send this screen to the software team."); show(); $("#h_diag").disabled = false;
    });
    const subKind = () => $("#h_sub").value === "Change login email" ? "email" : $("#h_sub").value === "Change password" ? "password" : "";
    const subUi = () => { const k = subKind(); $("#h_em_box").hidden = k !== "email"; $("#h_pw_note").hidden = k !== "password"; $("#h_msg_l").textContent = k ? "Anything else we should know (optional)" : "Your message *"; };
    $("#h_sub").onchange = subUi; subUi();
    $("#h_send").onclick = async () => {
      const kind = subKind(); let msg = $("#h_msg").value.trim(), newEmail = "";
      if (kind === "email") {
        newEmail = $("#h_newem").value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail)) { toast("Type the new email correctly.", "err"); $("#h_newem").focus(); return; }
        if (S.user && newEmail === String(S.user.email || "").toLowerCase()) { toast("This is already your login email.", "err"); return; }
        msg = "Please change my login email.\nNow: " + (S.user ? S.user.email : "") + "\nNew: " + newEmail + (msg ? "\n\n" + msg : "");
      } else if (kind === "password") {
        msg = "Please set a new temporary password for my login and send it to my registered mobile." + (msg ? "\n\n" + msg : "");
      } else {
        if (!msg) { toast("Write your message first.", "err"); return; }
        if (msg.length < 5) { toast("Please write a little more so we can help.", "err"); return; }
      }
      if ($("#hp_help") && $("#hp_help").value) return;
      { const last = +localStorage.getItem("lastSupport") || 0; if (Date.now() - last < 60000) { toast("Please wait a minute before sending another message.", "warn"); return; } localStorage.setItem("lastSupport", String(Date.now())); }
      const b = $("#h_send"); b.disabled = true;
      try {
        const id = newId();
        await S.db.doc("support/" + id).set({ uid: S.user.uid, email: S.user.email || "", labName: S.lab.name || S.profile.labName || "", mobile: S.profile.mobile || "", subject: $("#h_sub").value, message: msg, status: "open", createdAt: new Date().toISOString(), ...(kind ? { kind, newEmail } : {}) });
        dirty = false; successPop({ title: "Message sent ✓", msg: "We will reply here soon. You can see the reply on this page.", actions: [{ label: "OK", primary: true }] }); $("#h_msg").value = ""; if ($("#h_newem")) $("#h_newem").value = "";
      } catch (e) { toast(errMsg(e), "err"); }
      b.disabled = false;
    };
  }
};

/* ---------------- expenses ---------------- */
const EXP_CATS = ["Reagents / kits", "Salary", "Rent", "Electricity", "Doctor commission paid", "Machine maintenance", "Consumables", "Outsource lab", "Other"];
views.expenses = {
  html() {
    const ms = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const month = S.expenses.filter(e => e.date >= ms);
    const total = month.reduce((a, e) => a + (+e.amount || 0), 0);
    const byCat = {}; month.forEach(e => byCat[e.category] = (byCat[e.category] || 0) + (+e.amount || 0));
    return `<div class="top"><div><h1>Expenses</h1><div class="sub">This month: <b>${inr(total)}</b>. Profit is shown in Summary.</div></div></div>
      <div class="grid-reg">
        <section class="card form">
          <h2>Add expense</h2>
          <div class="row">
            <label for="ex_date">Date<input id="ex_date" type="date" value="${today()}"></label>
            <label for="ex_amt">Amount (₹) *<input id="ex_amt" type="number" min="0" step="any"></label>
          </div>
          <label for="ex_cat">Category<select id="ex_cat">${EXP_CATS.map(c => `<option>${esc(c)}</option>`).join("")}</select></label>
          <label for="ex_note">Note<input id="ex_note" placeholder="e.g. CBC reagent from XYZ"></label>
          <div><button class="btn" id="ex_save" type="button">Add expense</button></div>
        </section>
        <section class="card"><h2>This month by category</h2>${Object.keys(byCat).length ? `<div class="bill">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${esc(k)}</span><b>${inr(v)}</b></div>`).join("")}<div class="tot"><span>Total</span><b>${inr(total)}</b></div></div>` : `<div class="empty">No expenses this month.</div>`}</section>
      </div>
      <section class="card" style="margin-top:16px"><h2>Recent expenses</h2>
        ${S.expenses.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Category</th><th>Note</th><th class="num">Amount</th><th></th></tr></thead><tbody>${S.expenses.slice(0, 100).map(e => `<tr><td class="small">${esc(fmtDate(e.date))}</td><td>${esc(e.category)}</td><td class="small">${esc(e.note || "")}</td><td class="num">${inr(e.amount)}</td><td><button class="btn danger sm" data-xd="${esc(e.id)}">Delete</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No expenses added yet.</div>`}
      </section>`;
  },
  bind() {
    $$("#view input, #view select").forEach(i => i.addEventListener("input", () => dirty = true));
    $("#ex_save").onclick = async () => {
      const e = { date: $("#ex_date").value || today(), amount: Math.max(0, r2(+$("#ex_amt").value || 0)), category: $("#ex_cat").value, note: $("#ex_note").value.trim(), createdAt: new Date().toISOString() };
      if (!(e.amount > 0)) { toast("Enter an amount above zero.", "err"); return; }
      if (await put("expenses/" + newId(), e)) { dirty = false; toast("Expense of " + inr(e.amount) + " added"); render(); }
    };
    $$("[data-xd]").forEach(b => b.onclick = async () => { if (!(await confirmBox("Delete this expense?"))) return; if (await del("expenses/" + b.dataset.xd)) toast("Expense deleted"); });
  }
};

/* ---------------- outsource tests ----------------
   A test can be marked "done by another lab" (tests/{id}: outLab, outCost). A new patient's test keeps a copy (cases/{id}.tests[]: outLab, outCost).
   Progress is kept in cases/{id}.out.{testKey} = { s: "sent"|"got", sAt, cost, paid, paidAt, exp }  (updated field by field, results are never touched).
   Paying a lab adds one expense (category "Outsource lab"), so profit in Summary is correct. Undo removes that expense again. */
const outKey = id => String(id || "x").replace(/[^A-Za-z0-9_-]/g, "_");
const OUT_ST = { todo: ["pending", "To send"], sent: ["pending", "Sent to lab"], got: ["completed", "Report received"] };
let outF = { st: "open", lab: "", q: "" };
function outItems() {
  const rows = [];
  S.cases.forEach(c => (c.tests || []).forEach(t => {
    if (!t.outLab) return;
    const k = outKey(t.testId), o = (c.out || {})[k] || {};
    rows.push({ c, t, k, o, st: OUT_ST[o.s] ? o.s : "todo", cost: Math.max(0, +(o.cost ?? t.outCost) || 0), paid: !!o.paid, lab: String(t.outLab).trim() });
  }));
  return rows.sort((a, b) => String(b.c.date || "").localeCompare(String(a.c.date || "")) || String(b.c.createdAt || "").localeCompare(String(a.c.createdAt || "")));
}
const outBlocked = () => { if (S.isStaff && S.staffRole === "viewer") { toast("You have view-only access. Ask the lab owner to change your role.", "warn"); return true; } if (!S.db) { toast("Database is not connected, so nothing can be saved.", "err"); return true; } return false; };
async function outSet(c, k, patch) {
  if (outBlocked()) return false;
  const u = {}; Object.entries(patch).forEach(([f, v]) => { u[`out.${k}.${f}`] = v; });
  try { await waitSave(S.db.doc(lp("cases/" + c.id)).update(u)); return true; } catch (e) { toast(errMsg(e), "err"); return false; }
}
async function outPay(rows, pay) {
  if (outBlocked()) return false;
  const FV = firebase.firestore.FieldValue; let n = 0;
  try {
    for (let i = 0; i < rows.length; i += 100) {
      const b = S.db.batch(); let any = false;
      rows.slice(i, i + 100).forEach(r => {
        const cr = S.db.doc(lp("cases/" + r.c.id));
        if (pay) {
          if (r.paid) return; const u = { [`out.${r.k}.paid`]: true, [`out.${r.k}.paidAt`]: today() };
          if (r.cost > 0) { const eid = newId(); b.set(S.db.doc(lp("expenses/" + eid)), clean({ date: today(), amount: r2(r.cost), category: "Outsource lab", note: `${r.t.name} - ${r.lab} (Reg ${r.c.regNo})`, createdAt: new Date().toISOString() })); u[`out.${r.k}.exp`] = eid; }
          b.update(cr, u); any = true; n++;
        } else {
          if (!r.paid) return; if (r.o.exp) b.delete(S.db.doc(lp("expenses/" + r.o.exp)));
          b.update(cr, { [`out.${r.k}.paid`]: false, [`out.${r.k}.exp`]: FV.delete(), [`out.${r.k}.paidAt`]: FV.delete() }); any = true; n++;
        }
      });
      if (any) await waitSave(b.commit());
    }
    return n;
  } catch (e) { toast(errMsg(e), "err"); return false; }
}
views.outsource = {
  html() {
    const labs = [...new Set(outItems().map(r => r.lab))].sort();
    return `<div class="top"><div><h1>Outsource tests</h1><div class="sub">Tests that another lab does for you: what to send, what is back, and what you owe that lab.</div></div><button class="btn ghost" id="ou_csv" type="button">Download CSV</button></div>
      <div id="ouSum"></div>
      <section class="card">
        <div class="row" style="align-items:flex-end;margin-bottom:10px">
          <label for="ou_st">Show<select id="ou_st">${[["open", "Not received yet"], ["todo", "To send"], ["sent", "Sent, waiting for report"], ["got", "Report received"], ["unpaid", "Not paid to the lab"], ["all", "All"]].map(([v, l]) => `<option value="${v}"${outF.st === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
          <label for="ou_lab">Lab<select id="ou_lab"><option value="">All labs</option>${labs.map(l => `<option value="${esc(l)}"${outF.lab === l ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
          <label for="ou_q">Search<input id="ou_q" type="search" value="${esc(outF.q)}" placeholder="Patient, Reg No or test" autocomplete="off"></label>
        </div>
        <div id="ouBody"></div>
      </section>`;
  },
  bind() {
    const filt = () => outItems().filter(r => (!outF.lab || r.lab === outF.lab) && (outF.st === "all" || (outF.st === "open" ? r.st !== "got" : outF.st === "unpaid" ? !r.paid : r.st === outF.st)) &&
      (!outF.q || (pname(r.c.patient) + " " + r.c.regNo + " " + r.t.name + " " + r.lab).toLowerCase().includes(outF.q.toLowerCase())));
    const paint = () => {
      const all = outItems(), rows = filt();
      const unpaid = all.filter(r => !r.paid), owe = unpaid.reduce((a, r) => a + r.cost, 0);
      const byLab = {}; all.forEach(r => { const l = byLab[r.lab] = byLab[r.lab] || { n: 0, wait: 0, owe: 0, rows: [] }; l.n++; if (r.st !== "got") l.wait++; if (!r.paid) { l.owe += r.cost; l.rows.push(r); } });
      $("#ouSum").innerHTML = all.length ? `<div class="kpis">
        ${kpiI("flask", "c6", "To send", all.filter(r => r.st === "todo").length, "samples not sent yet")}
        ${kpiI("clock", "c3", "Waiting for report", all.filter(r => r.st === "sent").length, "sent to lab")}
        ${kpiI("alert", "c5", "You owe labs", inr(owe), unpaid.length + " test" + (unpaid.length === 1 ? "" : "s") + " not paid")}</div>
        <section class="card" style="margin-bottom:16px"><h2>Labs</h2><div class="tbl-wrap"><table><thead><tr><th>Lab</th><th class="num">Tests</th><th class="num">Waiting</th><th class="num">You owe</th><th></th></tr></thead><tbody>
        ${Object.entries(byLab).sort().map(([l, v]) => `<tr><td><b>${esc(l)}</b></td><td class="num">${v.n}</td><td class="num">${v.wait}</td><td class="num">${inr(v.owe)}</td><td>${v.rows.length ? `<button class="btn ghost sm" data-payall="${esc(l)}" type="button">Pay all (${v.rows.length})</button>` : `<span class="small muted">All paid</span>`}</td></tr>`).join("")}</tbody></table></div></section>` : "";
      $("#ouBody").innerHTML = rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Patient</th><th>Test</th><th>Lab</th><th class="num">Cost (₹)</th><th>Status</th><th>Payment</th></tr></thead><tbody>
        ${rows.map((r, i) => `<tr><td class="small">${esc(fmtDate(r.c.date))}</td>
          <td><a href="#case-${esc(r.c.id)}"><b>${esc(pname(r.c.patient))}</b></a><div class="small muted num">${esc(r.c.regNo)}</div></td>
          <td>${esc(r.t.name)}</td><td>${esc(r.lab)}</td>
          <td class="num">${r.paid ? inr(r.cost) : `<input type="number" min="0" step="any" value="${esc(r.cost)}" data-cost="${i}" style="width:84px" aria-label="Cost">`}</td>
          <td><span class="pill ${OUT_ST[r.st][0]}">${OUT_ST[r.st][1]}</span><div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">
            ${r.st === "todo" ? `<button class="btn ghost sm" data-set="sent" data-i="${i}" type="button">Mark sent</button>` : ""}
            ${r.st === "sent" ? `<button class="btn sm" data-set="got" data-i="${i}" type="button">Report received</button><button class="btn ghost sm" data-set="todo" data-i="${i}" type="button">Undo</button>` : ""}
            ${r.st === "got" ? `<a class="btn ghost sm" href="#case-${esc(r.c.id)}">Enter result</a><button class="btn ghost sm" data-set="sent" data-i="${i}" type="button">Undo</button>` : ""}</div></td>
          <td>${r.paid ? `<span class="pill completed">Paid</span> <button class="btn ghost sm" data-unpay="${i}" type="button">Undo</button>` : `<button class="btn ghost sm" data-pay="${i}" type="button">Mark paid</button>`}</td></tr>`).join("")}</tbody></table></div>`
        : `<div class="empty">${all.length ? "Nothing in this list." : "No outsourced tests yet. Open <a href=\"#tests\">Tests &amp; Rates</a>, click a test and fill <b>Outsourced to</b> and the cost. Every new patient with that test will appear here."}</div>`;
      $$("#ouBody [data-set]").forEach(b => b.onclick = async () => { const r = rows[+b.dataset.i], st = b.dataset.set; b.disabled = true; if (await outSet(r.c, r.k, st === "todo" ? { s: FieldDelete(), sAt: FieldDelete() } : { s: st, sAt: today() })) toast(st === "sent" ? "Marked as sent" : st === "got" ? "Report received. Enter the result in the patient's report." : "Status changed"); else b.disabled = false; });
      $$("#ouBody [data-cost]").forEach(inp => inp.onchange = async () => { const r = rows[+inp.dataset.cost]; const v = Math.max(0, r2(+inp.value || 0)); if (await outSet(r.c, r.k, { cost: v })) toast("Cost saved"); });
      $$("#ouBody [data-pay]").forEach(b => b.onclick = async () => { const r = rows[+b.dataset.pay]; b.disabled = true; const n = await outPay([r], true); if (n === false) b.disabled = false; else toast(r.cost > 0 ? `Paid ${inr(r.cost)} to ${r.lab}. Added to Expenses.` : "Marked as paid"); });
      $$("#ouBody [data-unpay]").forEach(b => b.onclick = async () => { const r = rows[+b.dataset.unpay]; if (!(await confirmBox(`Undo this payment? The expense of ${inr(r.cost)} will be removed.`))) return; const n = await outPay([r], false); if (n !== false) toast("Payment undone"); });
      $$("#ouSum [data-payall]").forEach(b => b.onclick = async () => { const l = b.dataset.payall, list = outItems().filter(r => r.lab === l && !r.paid), tot = list.reduce((a, r) => a + r.cost, 0); if (!list.length) return; if (!(await confirmBox(`Mark ${list.length} test${list.length === 1 ? "" : "s"} as paid to ${l}?\n\nTotal ${inr(tot)} will be added to Expenses (Outsource lab).`, "Pay all", { title: "Pay " + l + "?" }))) return; b.disabled = true; const n = await outPay(list, true); if (n === false) b.disabled = false; else toast(`${n} paid. ${inr(tot)} added to Expenses.`); });
    };
    $("#ou_st").onchange = e => { outF.st = e.target.value; paint(); };
    $("#ou_lab").onchange = e => { outF.lab = e.target.value; paint(); };
    $("#ou_q").oninput = e => { outF.q = e.target.value; paint(); };
    $("#ou_csv").onclick = () => { const q = v => '"' + String(v ?? "").replace(/"/g, '""') + '"'; const rows = filt(); saveFile("Outsource_" + ymd(new Date()) + ".csv", "﻿" + [["Date", "Reg No", "Patient", "Test", "Lab", "Cost", "Status", "Paid"], ...rows.map(r => [r.c.date, r.c.regNo, pname(r.c.patient), r.t.name, r.lab, r.cost, OUT_ST[r.st][1], r.paid ? "Yes" : "No"])].map(r => r.map(q).join(",")).join("\n")); };
    paint();
  }
};
const FieldDelete = () => firebase.firestore.FieldValue.delete();

/* ---------------- partner certificate ----------------
   Every lab gets a certificate in its own name (Account > Certificate). The admin sets the signature image and name in Website Control
   (app/settings: certSign, certName). The PDF is drawn here from an SVG, so nothing is stored per lab. The number comes from the lab's id, so it never changes. */
const CERT_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function certData() {
  const t0 = tsMs(S.profile && S.profile.createdAt) || tsMs(S.license && S.license.activatedAt) || nowMs(), d = new Date(t0);
  let h = 5381; for (const ch of String(S.user ? S.user.uid : "x")) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
  return { lab: String((S.lab && S.lab.name) || (S.profile && S.profile.labName) || "").trim(), date: d.getDate() + " " + CERT_MONTHS[d.getMonth()] + " " + d.getFullYear(), no: "PS-" + d.getFullYear() + "-" + h.toString(36).toUpperCase().padStart(6, "0").slice(-6), sig: (S.app && S.app.certSign) || "", signer: String((S.app && S.app.certName) || "").trim() };
}
function certSvg(c) {
  const NAVY = "#14284b", GOLD = "#b8903a", shield = "M0 -17 L15 -11 V3 C15 12 8 18 0 21 C-8 18 -15 12 -15 3 V-11 Z";
  const logo = (x, y, k, f, st, tk) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="${shield}" fill="${f}" stroke="${st}" stroke-width="2"/><path d="M-7 1 L-2 7 L8 -6" fill="none" stroke="${tk}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const pts = []; for (let i = 0; i < 56; i++) { const a = Math.PI * i / 28 - Math.PI / 2, r = i % 2 ? 43 : 48; pts.push((421 + r * Math.cos(a)).toFixed(1) + "," + (470 + r * Math.sin(a)).toFixed(1)); }
  const name = c.lab.toUpperCase(), len = name.length; let nameSvg, ul, bodyY;
  if (len <= 34) { const fs = Math.min(40, 640 / (len * 0.62)); nameSvg = `<text x="421" y="338" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${fs.toFixed(1)}" fill="${NAVY}">${esc(name)}</text>`; ul = 352; bodyY = 383; }
  else { const mid = name.length / 2; let cut = name.lastIndexOf(" ", mid); if (cut < 8) cut = name.indexOf(" ", mid); if (cut < 0) cut = Math.floor(mid); const l1 = name.slice(0, cut).trim(), l2 = name.slice(cut).trim(), fs = Math.min(32, 640 / (Math.max(l1.length, l2.length) * 0.62));
    nameSvg = `<text x="421" y="322" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${fs.toFixed(1)}" fill="${NAVY}">${esc(l1)}</text><text x="421" y="${(322 + fs * 1.15).toFixed(0)}" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="${fs.toFixed(1)}" fill="${NAVY}">${esc(l2)}</text>`; ul = +(322 + fs * 1.15 + 12).toFixed(0); bodyY = ul + 28; }
  const corner = (x, y, sx, sy) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><path d="M0 46 A46 46 0 0 0 46 0" fill="none" stroke="${GOLD}" stroke-width="2"/><path d="M0 32 A32 32 0 0 0 32 0" fill="none" stroke="${GOLD}" stroke-width="1"/><circle cx="6" cy="6" r="3.5" fill="${GOLD}"/></g>`;
  const T = (x, y, sz, fill, txt, extra) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${sz}" fill="${fill}" ${extra || ""}>${esc(txt)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 842 595" width="842" height="595">
<defs><pattern id="dm" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M4.5 0L9 4.5L4.5 9L0 4.5Z" fill="none" stroke="${GOLD}" stroke-width="0.8"/></pattern></defs>
<rect width="842" height="595" fill="#fdfaf2"/><g transform="translate(421 300) scale(9)" opacity="0.05"><path d="${shield}" fill="${NAVY}"/></g>
<rect x="12" y="12" width="818" height="571" fill="none" stroke="${NAVY}" stroke-width="5"/>
<path fill-rule="evenodd" fill="url(#dm)" d="M22 22H820V573H22ZM38 38V557H804V38Z"/>
<rect x="22" y="22" width="798" height="551" fill="none" stroke="${GOLD}" stroke-width="1.2"/><rect x="38" y="38" width="766" height="519" fill="none" stroke="${GOLD}" stroke-width="1.2"/><rect x="44" y="44" width="754" height="507" fill="none" stroke="${NAVY}" stroke-width="1"/>
${corner(44, 44, 1, 1)}${corner(798, 44, -1, 1)}${corner(44, 551, 1, -1)}${corner(798, 551, -1, -1)}
${logo(421, 92, 1.15, NAVY, GOLD, "#fdfaf2")}
<text x="421" y="130" text-anchor="middle" font-family="Georgia,serif" font-size="17" letter-spacing="7" fill="${NAVY}" font-weight="bold">PATHOSATHI</text>
${T(421, 147, 9.5, GOLD, "PATHOLOGY LAB SOFTWARE", 'letter-spacing="3.5"')}
<text x="421" y="205" text-anchor="middle" font-family="Georgia,serif" font-size="50" letter-spacing="9" fill="${NAVY}">CERTIFICATE</text>
<text x="421" y="233" text-anchor="middle" font-family="Georgia,serif" font-size="17" letter-spacing="8" fill="${GOLD}">OF ASSOCIATION</text>
<path d="M270 252H398M444 252H572" stroke="${GOLD}" stroke-width="1.2"/><path d="M421 245L428 252L421 259L414 252Z" fill="${GOLD}"/>
<text x="421" y="290" text-anchor="middle" font-family="Georgia,serif" font-style="italic" font-size="16" fill="#4a5568">This is to certify that</text>
${nameSvg}<path d="M190 ${ul}H652" stroke="${GOLD}" stroke-width="1.3"/>
<text x="421" y="${bodyY}" text-anchor="middle" font-family="Georgia,serif" font-size="15.5" fill="#3b4656">is a registered laboratory associated with PathoSathi and has been using the</text>
<text x="421" y="${bodyY + 21}" text-anchor="middle" font-family="Georgia,serif" font-size="15.5" fill="#3b4656">software for reports, billing and records since <tspan font-weight="bold" fill="${NAVY}">${esc(c.date)}</tspan>.</text>
<path d="M396 500L380 552L396 544L408 556L418 504Z" fill="#8f6f26"/><path d="M424 504L434 556L446 544L462 552L446 500Z" fill="#a47d2e"/>
<polygon points="${pts.join(" ")}" fill="${GOLD}" stroke="#8f6f26" stroke-width="1.5"/><circle cx="421" cy="470" r="34" fill="${NAVY}" stroke="#fdfaf2" stroke-width="2"/><circle cx="421" cy="470" r="29" fill="none" stroke="${GOLD}" stroke-width="1"/>${logo(421, 470, 1.05, GOLD, GOLD, NAVY)}
${c.sig ? `<image href="${esc(c.sig)}" x="110" y="438" width="170" height="58" preserveAspectRatio="xMidYMax meet"/>` : ""}
<path d="M110 498H280" stroke="#6b7685" stroke-width="1"/>
<g transform="translate(195 464) rotate(-14)" opacity="0.82" fill="none" stroke="#1d3f8f">
<circle r="40" stroke-width="2.4"/><circle r="36.5" stroke-width="0.8"/><circle r="22" stroke-width="1.2"/>
<defs><path id="stp" d="M-29.5 0A29.5 29.5 0 1 1 29.5 0A29.5 29.5 0 1 1 -29.5 0"/></defs>
<text font-family="Arial,sans-serif" font-size="7.6" font-weight="bold" letter-spacing="1.6" fill="#1d3f8f" stroke="none"><textPath href="#stp" startOffset="0">PATHOSATHI ★ LAB SOFTWARE ★ </textPath></text>
<g transform="translate(0 -1) scale(0.55)"><path d="${shield}" fill="none" stroke-width="2.6"/><path d="M-7 1 L-2 7 L8 -6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>
<text y="17" text-anchor="middle" font-family="Arial,sans-serif" font-size="4.7" font-weight="bold" letter-spacing="0.6" fill="#1d3f8f" stroke="none">REGISTERED</text>
</g>
${T(195, 513, 11.5, NAVY, "Authorised signatory", 'font-weight="bold"')}${c.signer ? T(195, 527, 11, "#4a5568", c.signer) : ""}${T(195, c.signer ? 541 : 527, 10.5, "#6b7685", "PathoSathi")}
<path d="M600 498H730" stroke="#6b7685" stroke-width="1"/>
${T(665, 489, 14, NAVY, c.no, 'font-weight="bold"')}${T(665, 513, 11.5, "#4a5568", "Certificate no.")}${T(665, 527, 10.5, "#6b7685", "Issued " + c.date)}
</svg>`;
}
function certCanvas(c, k) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(new Blob([certSvg(c)], { type: "image/svg+xml;charset=utf-8" })), im = new Image();
    im.onload = () => { const cv = document.createElement("canvas"); cv.width = 842 * k; cv.height = 595 * k; const x = cv.getContext("2d"); x.fillStyle = "#fdfaf2"; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(im, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("render")); }; im.src = url;
  });
}
views.certificate = {
  html() {
    const c = certData();
    if (!c.lab) return `<div class="top"><div><h1>Certificate</h1></div></div><div class="card empty">First write your lab name in <a href="#settings">Lab Settings</a>. It is printed on the certificate.</div>`;
    return `<div class="top"><div><h1>Your PathoSathi certificate</h1><div class="sub">Issued in the name of your lab. Print it and display it at your lab.</div></div>
      <div class="actions"><button class="btn" id="ce_pdf" type="button">⬇ Download PDF</button><button class="btn ghost" id="ce_png" type="button">Download image</button></div></div>
      <section class="card" style="padding:12px"><div id="ce_prev" style="max-width:900px;margin:0 auto;border:1px solid var(--line);box-shadow:var(--shadow-sm,none)">${certSvg(c).replace(/ width="842" height="595"/, ' style="width:100%;height:auto;display:block"')}</div>
        <p class="small muted" style="text-align:center;margin:10px 0 0">Certificate no. <b>${esc(c.no)}</b> · With PathoSathi since ${esc(c.date)}</p>
        <p class="small muted" style="text-align:center;margin:6px 0 0">This certificate only confirms that your lab uses PathoSathi software. It is not a medical, NABL or government accreditation certificate.</p></section>`;
  },
  bind() {
    const c = certData(); if (!c.lab) return;
    const nm = "PathoSathi_Certificate_" + c.lab.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
    $("#ce_pdf").onclick = async () => {
      if (!pdfReady()) return; const b = $("#ce_pdf"); b.disabled = true;
      try { const cv = await certCanvas(c, 3), doc = mkDoc({ orientation: "landscape", unit: "mm", format: "a4" }); doc.addImage(cv.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, 297, 210); pdfOut(nm + ".pdf", doc); toast("Certificate downloaded"); }
      catch (e) { toast("Could not make the certificate. Please try again.", "err"); } finally { b.disabled = false; }
    };
    $("#ce_png").onclick = async () => { try { const cv = await certCanvas(c, 3); cv.toBlob(bl => { saveFile(nm + ".png", bl); toast("Certificate downloaded"); }, "image/png"); } catch (e) { toast("Could not make the certificate. Please try again.", "err"); } };
  }
};

/* ---------------- stock / kits ----------------
   items/{id}:    { name, testsPerKit, perTest, testIds[], minKits, addedTests, usedTests }
   stockin/{id}:  purchase { itemId, date, kits, tests, cost, supplier, batch, expiry }
   stocklog/{id}: usage    { itemId, tests, date, type: report|waste, regNo, caseId, note }
   Tests left = addedTests − usedTests (kept as counters so no history has to be read). */
const inc = n => firebase.firestore.FieldValue.increment(n);
const itemLeft = it => r2((+it.addedTests || 0) - (+it.usedTests || 0));
const itemKits = it => (+it.testsPerKit > 0 ? itemLeft(it) / +it.testsPerKit : 0);
function itemStats(it) {
  const buys = S.stockin.filter(x => x.itemId === it.id), tests = buys.reduce((a, x) => a + (+x.tests || 0), 0), cost = buys.reduce((a, x) => a + (+x.cost || 0), 0);
  const perTest = tests > 0 ? cost / tests : 0;
  const since = ymd(new Date(Date.now() - 30 * 864e5));
  const used30 = S.stocklog.filter(x => x.itemId === it.id && x.date >= since).reduce((a, x) => a + (+x.tests || 0), 0);
  const left = itemLeft(it), kits = itemKits(it), days = used30 > 0 ? Math.floor(left / (used30 / 30)) : null;
  const status = left <= 0 ? "out" : (kits < (+it.minKits || 0) || (days !== null && days < 7)) ? "low" : "ok";
  const soon = ymd(new Date(Date.now() + 30 * 864e5));
  const expiring = left > 0 ? buys.filter(x => x.expiry && x.expiry <= soon).sort((a, b) => a.expiry.localeCompare(b.expiry))[0] : null;
  return { perTest, used30, left, kits, days, status, expiring, lastBuy: buys[0] };
}
const lowItems = () => S.items.filter(it => itemStats(it).status !== "ok");
// Called once when a report is marked ready: takes the linked kits out of stock.
async function deductStock(cw) {
  try {
    if (cw.stockDone || !S.items.length || !S.db) return;
    const use = {};
    (cw.tests || []).forEach(t => S.items.forEach(it => { if ((it.testIds || []).includes(t.testId)) use[it.id] = (use[it.id] || 0) + (+it.perTest || 1); }));
    const ids = Object.keys(use); if (!ids.length) return;
    const b = S.db.batch(), now = new Date().toISOString();
    ids.forEach(id => { b.update(S.db.doc(lp("items/" + id)), { usedTests: inc(use[id]) }); b.set(S.db.doc(lp("stocklog/" + newId())), { itemId: id, tests: use[id], date: today(), type: "report", regNo: cw.regNo || "", caseId: cw.id, createdAt: now }); });
    b.update(S.db.doc(lp("cases/" + cw.id)), { stockDone: true });
    await waitSave(b.commit()); cw.stockDone = true;
    // Routine, so no popup. Only a low or out-of-stock warning below.
    const low = ids.map(id => S.items.find(x => x.id === id)).filter(it => it && itemLeft(it) - use[it.id] <= 0);
    if (low.length) setTimeout(() => toast("Out of stock: " + low.map(x => x.name).join(", ") + ". Add stock on the Stock / Kits page.", "warn"), 1800);
  } catch (e) { console.warn("deductStock", e); toast("Report saved, but stock could not be updated: " + errMsg(e), "err"); }
}
let stockUI = { form: null, itemId: null, tab: "buy" };
const WASTE_REASONS = ["Wastage / spilled", "Repeat test", "Quality control (QC)", "Expired", "Damaged", "Other"];
views.stock = {
  html() {
    const st = S.items.map(it => ({ it, s: itemStats(it) }));
    const ms = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const buyMonth = S.stockin.filter(x => x.date >= ms).reduce((a, x) => a + (+x.cost || 0), 0);
    const value = st.reduce((a, x) => a + Math.max(0, x.s.left) * x.s.perTest, 0);
    const low = st.filter(x => x.s.status !== "ok"), exp = st.filter(x => x.s.expiring);
    const it = stockUI.itemId ? S.items.find(x => x.id === stockUI.itemId) : null;
    const tName = id => { const t = S.tests.find(x => x.id === id) || {}; return t.code || t.name || id; };
    const iName = id => (S.items.find(x => x.id === id) || {}).name || "(deleted kit)";
    const pill = s => s === "out" ? `<span class="pill due">Out of stock</span>` : s === "low" ? `<span class="pill pending">Low</span>` : `<span class="pill completed">OK</span>`;
    let form = "";
    if (stockUI.form === "item") {
      const x = it || { testsPerKit: "", perTest: 1, minKits: 1, testIds: [] };
      form = `<section class="card form" style="margin-bottom:16px"><h2>${it ? "Edit kit" : "Add new kit / reagent"}</h2>
        <div class="row">
          <label for="k_name">Kit name *<input id="k_name" value="${esc(x.name || "")}" placeholder="e.g. Glucose kit (GOD-POD) 500 ml"></label>
          <label for="k_co">Company / brand<input id="k_co" value="${esc(x.company || "")}" maxlength="60" placeholder="e.g. Erba, Span, Transasia"></label>
          <label for="k_tpk">Tests in one kit *<input id="k_tpk" type="number" min="1" step="any" value="${esc(x.testsPerKit)}" placeholder="e.g. 500"></label>
        </div>
        <div class="row">
          <label for="k_per">Used per test<input id="k_per" type="number" min="0.01" step="any" value="${esc(x.perTest ?? 1)}"></label>
          <label for="k_min">Warn when kits left below<input id="k_min" type="number" min="0" step="any" value="${esc(x.minKits ?? 1)}"></label>
          ${it ? "" : `<label for="k_open">Stock you have now (kits)<input id="k_open" type="number" min="0" step="any" placeholder="e.g. 1.5"></label>`}
        </div>
        <div><span class="small muted">Which tests use this kit? Stock goes down by one test each time one of these reports is marked ready.</span>
          <div class="kitgrid">${S.tests.map(t => `<label class="kitchk"><input type="checkbox" value="${esc(t.id)}" ${(x.testIds || []).includes(t.id) ? "checked" : ""}> ${esc(t.name)}</label>`).join("")}</div></div>
        <div class="actions"><button class="btn" id="k_save" type="button">${it ? "Save changes" : "Add kit"}</button><button class="btn ghost" id="k_cancel" type="button">Cancel</button></div></section>`;
    } else if (stockUI.form === "in") {
      form = `<section class="card form" style="margin-bottom:16px"><h2>Add stock (kit purchase)</h2>
        <div class="row">
          <label for="b_item">Kit *<select id="b_item">${S.items.map(x => `<option value="${esc(x.id)}" ${x.id === stockUI.itemId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
          <label for="b_date">Date<input id="b_date" type="date" value="${today()}"></label>
        </div>
        <div class="row">
          <label for="b_kits">Number of kits *<input id="b_kits" type="number" min="0" step="any" placeholder="e.g. 2"></label>
          <label for="b_cost">Total price paid (₹)<input id="b_cost" type="number" min="0" step="any" placeholder="e.g. 1800"></label>
          <label for="b_sup">Supplier<input id="b_sup" list="supList" placeholder="e.g. Sharma Medical Agency"></label>
        </div>
        <datalist id="supList">${[...new Set(S.stockin.map(x => x.supplier).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join("")}</datalist>
        <div class="row">
          <label for="b_batch">Batch / Lot no.<input id="b_batch"></label>
          <label for="b_exp">Expiry date<input id="b_exp" type="date"></label>
        </div>
        <div class="small muted" id="b_calc"></div>
        <label for="b_expense" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="b_expense" type="checkbox" style="width:auto" checked> Also add this amount to Expenses (Reagents / kits)</label>
        <div class="actions"><button class="btn" id="b_save" type="button">Add stock</button><button class="btn ghost" id="k_cancel" type="button">Cancel</button></div></section>`;
    } else if (stockUI.form === "use") {
      form = `<section class="card form" style="margin-bottom:16px"><h2>Take out stock (wastage, repeat, QC)</h2>
        <p class="small muted" style="margin:-6px 0 0">Reports take stock out automatically. Use this only for extra use.</p>
        <div class="row">
          <label for="u_item">Kit<select id="u_item">${S.items.map(x => `<option value="${esc(x.id)}" ${x.id === stockUI.itemId ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
          <label for="u_n">Number of tests *<input id="u_n" type="number" min="0" step="any" placeholder="e.g. 5"></label>
          <label for="u_r">Reason<select id="u_r">${WASTE_REASONS.map(x => `<option>${esc(x)}</option>`).join("")}</select></label>
        </div>
        <label for="u_note">Note<input id="u_note"></label>
        <div class="actions"><button class="btn" id="u_save" type="button">Take out</button><button class="btn ghost" id="k_cancel" type="button">Cancel</button></div></section>`;
    }
    const days = d => d === null ? "—" : d > 365 ? "1 yr+" : d + " days";
    return `<div class="top"><div><h1>Stock / Kits</h1><div class="sub">Kits go down automatically when a report is marked ready</div></div>
        <div class="actions">${S.items.length ? `<button class="btn ghost" id="s_use" type="button">Wastage / extra use</button><button class="btn ghost" id="s_in" type="button">+ Add stock</button>` : ""}<button class="btn" id="s_new" type="button">+ New kit</button></div></div>
      ${low.length ? `<div class="banner" style="margin-bottom:14px">⚠️ <b>${low.length} kit${low.length > 1 ? "s" : ""} need ordering:</b> ${low.map(x => esc(x.it.name)).join(", ")}</div>` : ""}
      <div class="kpis">
        ${kpiI("flask", "c1", "Kits tracked", S.items.length, S.items.length ? "Linked to your tests" : "Add your first kit")}
        ${kpiI("alert", "c5", "Low / out of stock", low.length, low.length ? "Order soon" : "All good", low.length ? "alert" : "")}
        ${kpiI("clock", "c4", "Expiring in 30 days", exp.length, exp.length ? "Use these first" : "None", exp.length ? "alert" : "")}
        ${kpiI("wallet", "c3", "Stock value", inr(Math.round(value)), "Tests left × cost per test")}
        ${kpiI("bill", "c2", "Kits bought this month", inr(buyMonth), S.stockin.filter(x => x.date >= ms).length + " purchases")}
      </div>
      ${form}
      <section class="card" style="margin-bottom:16px"><h2>Your kits</h2>
        ${S.items.length ? `<div class="tbl-wrap"><table><thead><tr><th>Kit</th><th>Used for</th><th class="num">Tests left</th><th class="num">Kits left</th><th class="num">Cost / test</th><th class="num">Used (30 days)</th><th class="num">Will last</th><th>Status</th><th></th></tr></thead><tbody>
        ${st.map(({ it, s }) => `<tr><td style="min-width:190px"><b>${esc(it.name)}</b>${it.company ? ` <span class="small muted">· ${esc(it.company)}</span>` : ""}<div class="small muted">${+it.testsPerKit || 0} tests per kit${s.expiring ? ` · <span style="color:var(--high,#b42318)">expires ${esc(fmtDate(s.expiring.expiry))}</span>` : ""}</div></td>
          <td class="small">${(it.testIds || []).map(tName).map(esc).join(", ") || `<span class="muted">No test linked</span>`}</td>
          <td class="num"><b>${s.left}</b></td><td class="num">${s.kits > 0 && s.kits < 0.1 ? "&lt;0.1" : s.kits.toFixed(1)}</td><td class="num">${s.perTest ? "₹" + s.perTest.toFixed(2) : "—"}</td><td class="num">${s.used30}</td><td class="num">${days(s.days)}</td><td>${pill(s.status)}</td>
          <td><div class="actions" style="flex-wrap:nowrap"><button class="btn sm" data-in="${esc(it.id)}">+ Stock</button><button class="btn ghost sm" data-use="${esc(it.id)}">Use</button><button class="btn ghost sm" data-edit="${esc(it.id)}">Edit</button><button class="btn danger sm" data-del="${esc(it.id)}">Delete</button></div></td></tr>`).join("")}
        </tbody></table></div>` : `<div class="empty">No kits yet. Click <b>+ New kit</b>, give its name (e.g. "Glucose kit"), how many tests one kit does (e.g. 500) and tick the tests that use it (FBS, PPBS, RBS). Then every time one of those reports is marked ready, stock goes down by itself.</div>`}
      </section>
      <section class="card">
        <div class="top" style="margin-bottom:8px"><h2 style="margin:0">History</h2><div class="seg"><button data-tab="buy" class="${stockUI.tab === "buy" ? "on" : ""}">Purchases</button><button data-tab="use" class="${stockUI.tab === "use" ? "on" : ""}">Usage</button></div></div>
        ${stockUI.tab === "buy" ? (S.stockin.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Kit</th><th class="num">Kits</th><th class="num">Price</th><th class="num">Per kit</th><th>Supplier</th><th>Batch</th><th>Expiry</th><th></th></tr></thead><tbody>${S.stockin.slice(0, 100).map(x => `<tr><td class="small">${esc(fmtDate(x.date))}</td><td>${esc(iName(x.itemId))}</td><td class="num">${+x.kits}</td><td class="num">${inr(x.cost || 0)}</td><td class="num">${x.kits > 0 && x.cost ? inr(Math.round(x.cost / x.kits)) : "—"}</td><td class="small">${esc(x.supplier || "")}</td><td class="small">${esc(x.batch || "")}</td><td class="small">${x.expiry ? esc(fmtDate(x.expiry)) : ""}</td><td><button class="btn danger sm" data-bdel="${esc(x.id)}">Delete</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No purchases added yet.</div>`)
        : (S.stocklog.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Kit</th><th class="num">Tests</th><th>Reason</th><th></th></tr></thead><tbody>${S.stocklog.slice(0, 150).map(x => `<tr><td class="small">${esc(fmtDate(x.date))}</td><td>${esc(iName(x.itemId))}</td><td class="num">−${+x.tests}</td><td class="small">${x.type === "report" ? "Report " + esc(x.regNo || "") : esc(x.reason || "Wastage") + (x.note ? " · " + esc(x.note) : "")}</td><td><button class="btn ghost sm" data-ldel="${esc(x.id)}" title="Put these tests back into stock">Undo</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No usage yet. It appears here when reports are marked ready.</div>`)}
      </section>`;
  },
  bind() {
    const open = (form, id) => { dirty = false; stockUI.form = form; stockUI.itemId = id || null; render(); window.scrollTo(0, 0); };
    $("#s_new").onclick = () => open("item");
    $("#s_in") && ($("#s_in").onclick = () => open("in"));
    $("#s_use") && ($("#s_use").onclick = () => open("use"));
    $$("[data-in]").forEach(b => b.onclick = () => open("in", b.dataset.in));
    $$("[data-use]").forEach(b => b.onclick = () => open("use", b.dataset.use));
    $$("[data-edit]").forEach(b => b.onclick = () => open("item", b.dataset.edit));
    $$("[data-tab]").forEach(b => b.onclick = () => { stockUI.tab = b.dataset.tab; render(); });
    $("#k_cancel") && ($("#k_cancel").onclick = () => open(null));
    $$("#view .form input, #view .form select").forEach(i => i.addEventListener("input", () => dirty = true));
    const batchGo = async (fn, msg) => { try { const b = S.db.batch(); fn(b); await waitSave(b.commit()); dirty = false; stockUI.form = null; toast(msg); render(); } catch (e) { toast(errMsg(e), "err"); } };
    $("#k_save") && ($("#k_save").onclick = async () => {
      const name = $("#k_name").value.trim(), tpk = +$("#k_tpk").value, per = +$("#k_per").value || 1, min = Math.max(0, +$("#k_min").value || 0);
      const testIds = $$(".kitchk input:checked").map(x => x.value);
      if (!name) { toast("Enter the kit name.", "err"); return; }
      if (!(tpk > 0)) { toast("Enter how many tests one kit does.", "err"); return; }
      if (stockUI.itemId) {
        try { await S.db.doc(lp("items/" + stockUI.itemId)).set({ name, company: ($("#k_co").value || "").trim().slice(0, 60), testsPerKit: tpk, perTest: per, minKits: min, testIds }, { merge: true }); dirty = false; stockUI.form = null; toast("Kit saved"); render(); } catch (e) { toast(errMsg(e), "err"); }
        return;
      }
      if (S.items.some(x => x.name.toLowerCase() === name.toLowerCase())) { toast("A kit with this name already exists.", "err"); return; }
      const open = Math.max(0, +($("#k_open") || {}).value || 0);
      if (await put("items/" + newId(), { name, company: ($("#k_co").value || "").trim().slice(0, 60), testsPerKit: tpk, perTest: per, minKits: min, testIds, addedTests: r2(open * tpk), usedTests: 0, createdAt: new Date().toISOString() })) { dirty = false; stockUI.form = null; toast("Kit added"); render(); }
    });
    const calc = () => { const x = S.items.find(i => i.id === $("#b_item").value), k = +$("#b_kits").value || 0, c = +$("#b_cost").value || 0; if (!x || !k) { $("#b_calc").textContent = ""; return; } const t = k * (+x.testsPerKit || 0); $("#b_calc").textContent = "Adds " + t + " tests" + (c ? " · ₹" + (c / k).toFixed(0) + " per kit · ₹" + (t ? (c / t).toFixed(2) : 0) + " per test" : ""); };
    if ($("#b_item")) { ["#b_item", "#b_kits", "#b_cost"].forEach(s => $(s).addEventListener("input", calc)); }
    $("#b_save") && ($("#b_save").onclick = () => {
      const x = S.items.find(i => i.id === $("#b_item").value), kits = +$("#b_kits").value || 0, cost = r2(+$("#b_cost").value || 0);
      if (!x) { toast("Choose a kit.", "err"); return; }
      if (!(kits > 0)) { toast("Enter the number of kits.", "err"); return; }
      const tests = r2(kits * (+x.testsPerKit || 0)), date = $("#b_date").value || today(), now = new Date().toISOString(), sup = $("#b_sup").value.trim();
      batchGo(b => {
        b.set(S.db.doc(lp("stockin/" + newId())), clean({ itemId: x.id, date, kits, tests, cost, supplier: sup, batch: $("#b_batch").value.trim(), expiry: $("#b_exp").value || "", createdAt: now }));
        b.update(S.db.doc(lp("items/" + x.id)), { addedTests: inc(tests) });
        if (cost > 0 && $("#b_expense").checked) b.set(S.db.doc(lp("expenses/" + newId())), { date, amount: cost, category: "Reagents / kits", note: x.name + " × " + kits + (sup ? " (" + sup + ")" : ""), createdAt: now });
      }, "Stock added: " + x.name + " +" + kits + " kit" + (kits === 1 ? "" : "s"));
    });
    $("#u_save") && ($("#u_save").onclick = () => {
      const x = S.items.find(i => i.id === $("#u_item").value), n = r2(+$("#u_n").value || 0);
      if (!x || !(n > 0)) { toast("Enter the number of tests.", "err"); return; }
      batchGo(b => {
        b.set(S.db.doc(lp("stocklog/" + newId())), { itemId: x.id, tests: n, date: today(), type: "waste", reason: $("#u_r").value, note: $("#u_note").value.trim(), createdAt: new Date().toISOString() });
        b.update(S.db.doc(lp("items/" + x.id)), { usedTests: inc(n) });
      }, x.name + ": " + n + " tests taken out");
    });
    $$("[data-del]").forEach(b => b.onclick = async () => { const x = S.items.find(i => i.id === b.dataset.del); if (!(await confirmBox("Delete kit \"" + x.name + "\"? Its stock count will be removed. Purchase history stays."))) return; if (await del("items/" + x.id)) toast("Kit deleted"); });
    $$("[data-bdel]").forEach(b => b.onclick = async () => {
      const x = S.stockin.find(i => i.id === b.dataset.bdel); if (!(await confirmBox("Delete this purchase? Its " + x.tests + " tests will be removed from stock. (Any expense entry stays; delete it in Expenses if needed.)"))) return;
      batchGo(bb => { bb.delete(S.db.doc(lp("stockin/" + x.id))); if (S.items.some(i => i.id === x.itemId)) bb.update(S.db.doc(lp("items/" + x.itemId)), { addedTests: inc(-(+x.tests || 0)) }); }, "Purchase deleted");
    });
    $$("[data-ldel]").forEach(b => b.onclick = async () => {
      const x = S.stocklog.find(i => i.id === b.dataset.ldel); if (!(await confirmBox("Put " + x.tests + " tests back into stock?", "Put back"))) return;
      batchGo(bb => { bb.delete(S.db.doc(lp("stocklog/" + x.id))); if (S.items.some(i => i.id === x.itemId)) bb.update(S.db.doc(lp("items/" + x.itemId)), { usedTests: inc(-(+x.tests || 0)) }); }, "Tests put back into stock");
    });
  }
};

/* ---------------- online report (opened by scanning the QR code) ---------------- */
const reportUrl = id => location.origin + location.pathname.replace(/[^/]*$/, "") + "?r=" + id;
const newToken = () => { const a = new Uint8Array(15); crypto.getRandomValues(a); return Array.from(a, b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join(""); };
const PUB_KEYS = ["services","timings","homeCollection","watermark","name","tagline","address","phone","email","pathologist","pathologistQual","technician","technicianQual","footer","reviewUrl","logo","noLogo","sigPath","sigTech","lhDesign","badge24","reportStyle","newPagePerDept","kitGap","lhImg","lhManual","lhTop","lhBottom"];

// Asks for the patient's 10 digit mobile number when it is missing, and saves it on the record.
function ensureMobileFor(c) {
  return new Promise(res => {
    const have = String(c.patient.mobile || "").replace(/\D/g, "").slice(-10);
    if (have.length === 10) return res(have);
    const m = $("#modal");
    m.innerHTML = `<div class="mback"><div class="mbox pop" role="dialog" aria-modal="true"><h3>Patient's mobile number</h3><p class="small muted" style="margin:6px 0 12px">Enter the 10 digit WhatsApp / mobile number. It is saved on this patient.</p><input id="wa_num" type="tel" inputmode="numeric" maxlength="10" placeholder="10 digit number" style="width:100%"><div class="actions" style="margin-top:14px"><button class="btn" id="wa_ok" type="button">Continue</button><button class="btn ghost" id="wa_no" type="button">Cancel</button></div></div></div>`;
    const inp = $("#wa_num"); inp.focus();
    const close = v => { m.innerHTML = ""; res(v); };
    const go = async () => { const v = inp.value.replace(/\D/g, ""); if (v.length !== 10) { toast("Enter exactly 10 digits.", "err"); return; } c.patient.mobile = v; await put("cases/" + c.id, stripId(c)); close(v); };
    $("#wa_ok").onclick = go; $("#wa_no").onclick = () => close(null); inp.onkeydown = e => { if (e.key === "Enter") go(); };
  });
}
// Opens WhatsApp chat with the patient with the report link already typed. The lab only has to press Send.
async function waSendFor(c, saveFn) {
  const mob = await ensureMobileFor(c); if (!mob) return;
  const w = window.open("", "_blank");
  const url = await publishReport(c, saveFn), m = money(c);
  const msg = window.fillTpl ? fillTpl("wa", c, url) : "Namaste " + pname(c.patient) + ", report taiyaar hai. " + (url || "");
  const href = "https://wa.me/91" + mob + "?text=" + encodeURIComponent(msg);
  if (w) w.location.href = href; else location.href = href;
  toast("WhatsApp khul gaya. Message me report ka link hai. Bas Send dabaiye.");
}
// Saves a read-only copy of the report at reports/{shareId}; returns its link ("" if it couldn't be saved).
async function publishReport(cw, saveCase) {
  try {
    if (!S.user || !S.db) return "";
    if (!cw.shareId) { cw.shareId = newToken(); if (!(await saveCase())) { delete cw.shareId; return ""; } }
    const L = S.lab || {}, lab = {}; PUB_KEYS.forEach(k => { if (L[k] !== undefined) lab[k] = L[k]; }); if (String(lab.lhImg || "").length > 450000) delete lab.lhImg;
    const cs = { regNo: cw.regNo, createdAt: cw.createdAt, sampleAt: cw.sampleAt || "", completedAt: cw.completedAt || "", sampleColl: cw.sampleColl || "", status: cw.status || "pending", patient: (() => { const q = { ...(cw.patient || {}) }; const m = String(q.mobile || "").replace(/\D/g, ""); q.mobile = m.length >= 6 ? "XXXXXX" + m.slice(-4) : ""; delete q.address; return q; })(), remarks: cw.remarks || "", advice: cw.advice && ((cw.advice.on && String(cw.advice.text || "").trim()) || cw.advice.sum) ? { on: !!(cw.advice.on && String(cw.advice.text || "").trim()), sum: !!cw.advice.sum, text: cw.advice.on ? cw.advice.text : "" } : null,
      tests: (cw.tests || []).map(t => ({ name: t.name, code: t.code || "", category: t.category || "", method: t.method || "", note: t.note || "", params: pickRows(t.params) })).filter(t => t.params.length) };
    await waitSave(S.db.doc("reports/" + cw.shareId).set(clean({ owner: S.labUid || S.user.uid, lab, case: cs, updatedAt: new Date().toISOString() })));
    return reportUrl(cw.shareId);
  } catch (e) { console.warn("publishReport", e); return ""; }
}
const PUB_ID = (() => { try { return (new URLSearchParams(location.search).get("r") || "").replace(/[^a-z0-9]/gi, ""); } catch (e) { return ""; } })();
let PUB = PUB_ID ? { status: "loading" } : null;
function renderPublic() {
  document.body.classList.add("auth", "pub");
  const v = $("#view"); $("#banner").innerHTML = "";
  if (PUB.status === "loading") { v.innerHTML = `<div class="pubwrap"><div class="card pubmsg">Loading report…</div></div>`; return; }
  if (PUB.status !== "ok") { v.innerHTML = `<div class="pubwrap"><div class="card pubmsg"><h1>Report not found</h1><p class="muted">This link is wrong or the report was removed. Please contact the lab.</p></div></div>`; return; }
  const L = PUB.data.lab || {}, c = PUB.data.case || {}, p = c.patient || {}, g = p.gender, lg = labLogo(L);
  const dt = s => s ? fmtDT(s) : "-";
  let cat = null;
  const tests = byDept(c.tests || [], t => t.category).map(t => {
    const head = (t.category || "").toUpperCase() !== cat ? (cat = (t.category || "").toUpperCase(), cat ? `<h3 class="pubdept">${esc(cat)}</h3>` : "") : "";
    return head + `<div class="pubtest"><div class="pubtname">${esc(t.name)}${t.method ? ` <span class="muted small">(Method: ${esc(t.method)})</span>` : ""}</div>
      <div class="tbl-wrap"><table class="ptab"><thead><tr><th>Test</th><th class="num">Result</th><th>Reference range</th></tr></thead><tbody>${t.params.map(x => { if (isHead(x)) return `<tr class="phead"><td colspan="3">${esc(x.name)}</td></tr>`; const f = flagOf(x, g, x.value); return `<tr class="${f ? (f === "L" ? "L" : "A") : ""}"><td class="n">${esc(x.name)}</td><td class="r"><b class="${f === "L" ? "low" : f ? "high" : ""}">${f === "L" ? "▼ " : f ? "▲ " : ""}${esc(x.value)}</b> <span class="u">${esc(x.unit || "")}</span></td><td class="f"><i>Normal:</i> ${esc(x.ref && String(x.ref).trim() ? x.ref : refText(x, g || "Male"))}</td></tr>`; }).join("")}</tbody></table></div>
      ${t.note ? `<p class="small muted" style="margin:6px 0 0">Note: ${esc(t.note)}</p>` : ""}</div>`;
  }).join("");
  v.innerHTML = `<div class="pubwrap">
    <div class="card pubhead">${lg ? `<img src="${lg}" alt="">` : ""}<div><h1>${esc(L.name || "Lab Report")}</h1><div class="small">${esc([String(L.address || "").replace(/\s*\n\s*/g, ", "), L.phone ? "Ph: " + L.phone : ""].filter(Boolean).join("  ·  "))}</div></div></div>
    <div class="card">
      <div class="pubgrid">
        <div><span>Patient</span><b>${esc(pname(p))}</b></div><div><span>Age / Sex</span><b>${esc(ageSex(p))}</b></div>
        <div><span>Reg. No</span><b class="num">${esc(c.regNo || "")}</b></div><div><span>Referred by</span><b>${esc(p.refDoctor || "Self")}</b></div>
        <div><span>Collected</span><b>${esc(dt(c.sampleAt || c.createdAt))}</b></div><div><span>Reported</span><b>${esc(c.status === "completed" ? dt(c.completedAt) : "Pending")}</b></div><div><span>Status</span><b><span class="pill ${c.status === "completed" ? "completed" : "pending"}">${c.status === "completed" ? "Report ready" : "In progress"}</span></b></div>
      </div>
      <div class="actions" style="margin-top:14px"><button class="btn" id="pubPdf" type="button">${L.lhImg ? "Download report (on lab letterhead)" : "Download PDF report"}</button>${L.phone ? `<a class="btn" style="background:#16a34a;border-color:#16a34a;color:#fff" href="tel:${esc(String(L.phone).split(/[,/]/)[0].replace(/[^\d+]/g, ""))}">📞 Call lab</a>` : ""}</div>
      ${c.status !== "completed" ? `<div class="banner" style="margin-top:12px">Some results may still be pending. Final report will be updated here.</div>` : ""}
    </div>
    <div class="card">${tests || `<div class="empty">Results are not ready yet.</div>`}${c.remarks ? `<p><b>Remarks:</b> ${esc(c.remarks)}</p>` : ""}</div>
    ${c.advice && c.advice.sum ? (() => { const A = abnormalList(c), blk = (f, lab, cls) => { const it = A.filter(x => x.f === f); return it.length ? `<div class="advb"><b class="${cls}">${lab}</b>${it.map(x => `<p>${esc(abnLine(x))}</p>`).join("")}</div>` : ""; }; return `<div class="card advpub"><h2>📋 Summary of abnormal results</h2>${blk("H", "▲ Increased (High)", "high") + blk("L", "▼ Decreased (Low)", "low") + blk("A", "Abnormal", "high") || `<p>All reported values are within the normal range. ✓</p>`}</div>`; })() : ""}
    ${c.advice && c.advice.on && window.parseAdvice ? `<div class="card advpub"><h2>🥗 Health advice &amp; precautions</h2>${parseAdvice(c.advice.text).map(b => `<div class="advb">${b.h ? `<b>${esc(b.h)}</b>` : ""}${b.lines.map(l => `<p class="${l.k.toLowerCase()}">${l.k ? `<i>${l.k === "EAT" ? "Eat" : l.k === "AVOID" ? "Avoid" : "Note"}</i> ` : ""}${esc(l.t)}</p>`).join("")}</div>`).join("")}<p class="small muted">${esc(window.ADVICE_DISCLAIMER || "")}</p></div>` : ""}
    <div class="pubsign card">${L.pathologist || L.technician ? `<div>${L.pathologist ? `<b>${esc(L.pathologist)}</b><span>Pathologist</span>` : ""}</div><div style="text-align:right">${L.technician ? `<b>${esc(L.technician)}</b><span>Lab Technician</span>` : ""}</div>` : ""}<p class="small muted" style="grid-column:1/-1;margin:0"><b class="high">▲ High</b> and <b class="low">▼ Low</b> values are outside the normal range.</p></div>
    <p class="small muted" style="text-align:center"><a href="privacy.html">Privacy</a> · <a href="terms.html">Terms</a></p>
    <p class="small muted" style="text-align:center">This online report is shared by ${esc(L.name || "the lab")}. Please consult your doctor for advice.</p>
  </div>`;
  $("#pubPdf").onclick = () => makeReportPDF({ ...c, id: PUB_ID }, true, L, reportUrl(PUB_ID));
}


/* ---------------- report viewer: opens after Save. Choose letterhead, print (all / chosen pages), download, WhatsApp ---------------- */
views.view = {
  html(id) {
    const c = S.cases.find(x => x.id === id);
    if (!c) return S.got.cases ? `<div class="card empty">This patient record was not found. <a href="#cases">Back to list</a></div>` : `<div class="card empty">Loading…</div>`;
    const lh = S.rvLH !== undefined ? S.rvLH : defaultWithLH(S.lab || {});
    return `<div class="top"><div><h1>Report · ${esc(pname(c.patient))}</h1><div class="sub">Reg No <b>${esc(c.regNo)}</b> · ${c.status === "completed" ? "Report ready" : "Draft (results still pending)"}</div></div><a class="btn ghost" href="#case-${esc(c.id)}">← Back to patient</a></div>
      <div class="card rvbar">
        <div class="seg" id="rv_lh" role="group" aria-label="Letterhead"><button type="button" data-lh="1" class="${lh ? "on" : ""}">With letterhead</button><button type="button" data-lh="0" class="${lh ? "" : "on"}">Without letterhead</button></div>
        <div class="rvact"><button class="btn" id="rv_print" type="button">🖨 Print</button><button class="btn ghost" id="rv_dl" type="button">⬇ Download PDF</button><button class="btn ghost" id="rv_wa" type="button">WhatsApp</button><button class="btn ghost" id="rv_share" type="button" style="display:none" title="Share the PDF file itself (WhatsApp, Gmail, Drive...)">Send PDF file</button><button class="btn ghost" id="rv_sms" type="button">SMS</button><button class="btn ghost" id="rv_link" type="button">Copy link</button></div>
      </div>
      <div class="card" style="padding:8px" id="rv_stage"><div class="empty" id="rv_load">Preparing the report…</div></div>`;
  },
  async bind() {
    const id = cur().arg, c0 = S.cases.find(x => x.id === id); if (!c0) return;
    let lh = S.rvLH !== undefined ? S.rvLH : defaultWithLH(S.lab || {}), url = "", pdf = null, token = 0, blobUrl = "";
    const c = clone(c0), saveFn = async () => put("cases/" + c.id, stripId(c));
    const make = (v = lh) => { let got = null; window.PDF_SINK = (n, d) => { got = { name: n, doc: d }; }; try { makeReportPDF(c, v, undefined, url); } finally { window.PDF_SINK = null; } return got; };
    const cache = {};   // both letterhead versions are kept, so switching With / Without is instant
    const show = async () => {
      const my = ++token;
      if (!cache[lh]) { $("#rv_stage").innerHTML = `<div class="empty">Preparing the report…</div>`; await new Promise(r => setTimeout(r, 30)); cache[lh] = make(); if (my !== token) return; }
      pdf = cache[lh];
      if (!pdf) { delete cache[lh]; $("#rv_stage").innerHTML = `<div class="empty">Could not make the report. Please try again.</div>`; return; }
      if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = URL.createObjectURL(pdf.doc.output("blob"));
      const phone = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      $("#rv_stage").innerHTML = phone ? `<div class="empty"><p>Your report is ready (${pdf.doc.getNumberOfPages()} page${pdf.doc.getNumberOfPages() > 1 ? "s" : ""}).</p><a class="btn" href="${blobUrl}" target="_blank" rel="noopener">Open report</a></div>` : `<iframe title="Report" src="${blobUrl}#view=FitH" style="width:100%;height:78vh;border:0;border-radius:8px;background:#fff"></iframe>`;
    };
    // The online report link (QR code on the report) is made first so the QR is printed on the report.
    try { url = (await publishReport(c, saveFn)) || ""; } catch (e) { url = ""; }
    await show();
    setTimeout(() => { if (cur().name === "view" && !cache[!lh]) { try { cache[!lh] = make(!lh); } catch (e) { } } }, 800);   // get the other letterhead version ready in the background
    $$("#rv_lh [data-lh]").forEach(b => b.onclick = async () => { lh = b.dataset.lh === "1"; S.rvLH = lh; $$("#rv_lh [data-lh]").forEach(x => x.classList.toggle("on", x === b)); await show(); });
    $("#rv_dl").onclick = () => { if (pdf) saveFile(pdf.name, pdf.doc.output("blob")); };
    if (!S.isAdmin) [["wa", "#rv_wa"], ["sms", "#rv_sms"]].forEach(([k, sel]) => { if (!featOn(k)) $$(sel).forEach(b => b.style.display = "none"); });
    $("#rv_wa").onclick = () => waSendFor(c, saveFn);
    // Phones that support it: opens the share sheet with the PDF attached, so WhatsApp gets the real file (choose the patient there).
    try { const probe = new File(["x"], "r.pdf", { type: "application/pdf" }); if (navigator.canShare && navigator.canShare({ files: [probe] }) && (S.isAdmin || featOn("wa"))) $("#rv_share").style.display = ""; } catch (e) { }
    $("#rv_share").onclick = async () => {
      if (!pdf) { toast("Report is still being prepared. Try again in a moment.", "warn"); return; }
      const file = new File([pdf.doc.output("blob")], pdf.name, { type: "application/pdf" });
      let u = url; try { if (!u) u = await publishReport(c, saveFn); } catch (e) { }
      try { await navigator.share({ files: [file], title: "Report - " + pname(c.patient), text: fillTpl("wa", c, u || "") }); }
      catch (e) { if (e && e.name !== "AbortError") toast("Could not open the share sheet. Use Download PDF and attach it.", "err"); }
    };
    $("#rv_sms").onclick = async () => {
      const mob = await ensureMobileFor(c); if (!mob) return; const u = url || await publishReport(c, saveFn), m = money(c);
      const msg = window.fillTpl ? fillTpl("sms", c, u) : "Report: " + (u || "");
      location.href = "sms:+91" + mob + (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? "&" : "?") + "body=" + encodeURIComponent(msg);
    };
    $("#rv_link").onclick = async () => { const u = url || await publishReport(c, saveFn); if (!u) { toast("Online link could not be made.", "err"); return; } try { await navigator.clipboard.writeText(u); toast("Report link copied. Paste it in WhatsApp or SMS."); } catch (e) { prompt("Copy this report link:", u); } };
    $("#rv_print").onclick = () => {
      if (!pdf) return; const total = pdf.doc.getNumberOfPages(), m = $("#modal");
      m.innerHTML = `<div class="mback"><div class="mbox pop" role="dialog" aria-modal="true"><h3>Print report</h3><p class="small muted" style="margin:6px 0 10px">This report has ${total} page${total > 1 ? "s" : ""}. Which pages do you want to print?</p>
        <label style="flex-direction:row;align-items:center;gap:8px;font-size:14px;margin-bottom:8px"><input type="radio" name="pp" value="all" checked style="width:auto"> All pages (1 - ${total})</label>
        <label style="flex-direction:row;align-items:center;gap:8px;font-size:14px"><input type="radio" name="pp" value="some" style="width:auto"> Only these pages <input id="pp_txt" placeholder="e.g. 1,3 or 2-4" style="max-width:150px"></label>
        <div class="actions" style="margin-top:16px"><button class="btn" id="pp_ok" type="button">Print</button><button class="btn ghost" id="pp_no" type="button">Cancel</button></div></div></div>`;
      $("#pp_txt").onfocus = () => { document.querySelector("input[name=pp][value=some]").checked = true; };
      $("#pp_no").onclick = () => { m.innerHTML = ""; };
      $("#pp_ok").onclick = () => {
        let keep = null;
        if (document.querySelector("input[name=pp]:checked").value === "some") {
          keep = new Set(); const txt = $("#pp_txt").value.replace(/\s+/g, "");
          for (const part of txt.split(",").filter(Boolean)) { const mm = part.match(/^(\d+)(?:-(\d+))?$/); if (!mm) { toast("Write pages like 1,3 or 2-4.", "err"); return; } const a = +mm[1], b = +(mm[2] || mm[1]); if (a < 1 || b > total || a > b) { toast("Pages must be between 1 and " + total + ".", "err"); return; } for (let i = a; i <= b; i++) keep.add(i); }
          if (!keep.size) { toast("Write the page numbers to print.", "err"); return; }
        }
        m.innerHTML = "";
        const out = make(); if (!out) return;
        if (keep) for (let i = total; i >= 1; i--) if (!keep.has(i)) out.doc.deletePage(i);
        const u = URL.createObjectURL(out.doc.output("blob")), f = document.createElement("iframe");
        f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; f.src = u; document.body.appendChild(f);
        f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(u, "_blank"); } setTimeout(() => { f.remove(); }, 60000); }, 500);
        toast("Choose your printer in the print window.");
      };
    };
  }
};

/* ---------------- letterhead previews ---------------- */
function lhPreview(k, L) {
  const nm = esc(L.name || "Your Lab Name"), tg = esc(L.tagline || "Pathology & Diagnostic Centre"), lg = labLogo(L), ini = lg ? `<img src="${lg}" alt="" style="width:100%;height:100%;object-fit:contain;border-radius:50%;background:#fff">` : esc((L.name || "L").trim().charAt(0).toUpperCase());
  const body = `<div class="pv-body"><i style="width:70%"></i><i></i><i style="width:85%"></i><i style="width:60%"></i></div>`;
  const c = { ribbon: "#10806e", classic: "#0b6e78", banner: "#17326e", elegant: "#801828", modern: "#16804a", royal: "#12224c", noir: "#1e1e22", emerald: "#065f4e" }[k];
  if (k === "royal") return `<div class="lhprev"><div class="pv-row" style="background:${c};padding:8px;border-bottom:3px solid #c99e3e"><span class="pv-logo" style="background:#fff;color:${c};box-shadow:0 0 0 2px #c99e3e">${ini}</span><div class="pv-t"><div class="pv-name" style="color:#fff;font-family:Georgia,serif">${nm}</div><div class="pv-tag" style="color:#c99e3e;font-family:Georgia,serif;font-style:italic">${tg}</div></div></div><div style="background:#faf6ec;height:9px"></div>${body}<div class="pv-foot" style="background:${c};border-top:2px solid #c99e3e"></div></div>`;
  if (k === "noir") return `<div class="lhprev"><div style="height:3px;background:#c99e3e"></div><div class="pv-row" style="background:${c};padding:8px"><div class="pv-t"><div class="pv-name" style="color:#c99e3e;font-family:Georgia,serif;text-transform:uppercase">${nm}</div><div class="pv-tag" style="color:#ddd">${tg}</div></div><span class="pv-logo" style="background:#c99e3e;color:${c};border-radius:4px">${ini}</span></div><div style="height:2px;background:#c99e3e"></div><div style="background:#f6f3ec;height:8px"></div>${body}<div class="pv-foot" style="background:${c};border-top:2px solid #c99e3e"></div></div>`;
  if (k === "emerald") return `<div class="lhprev"><div class="pv-row" style="background:linear-gradient(115deg,#0a7a64 0%,${c} 40%,${c} 80%,#d6ac48 100%);padding:8px"><span class="pv-logo" style="background:#fff;color:${c};border-radius:4px">${ini}</span><div class="pv-t"><div class="pv-name" style="color:#fff">${nm}</div><div class="pv-tag" style="color:#f1dca2;font-style:italic">${tg}</div></div></div><div style="height:2px;background:#d6ac48"></div><div style="background:#e7f2ef;height:9px"></div>${body}<div class="pv-foot" style="background:${c};border-top:2px solid #d6ac48"></div></div>`;
  if (k === "ribbon") return `<div class="lhprev"><div class="pv-row" style="padding:7px 8px 3px"><span class="pv-logo" style="background:${c}">${ini}</span><div class="pv-t" style="text-align:center"><div class="pv-name" style="color:#0c4842;font-style:italic;text-transform:uppercase">${nm}</div></div>${L.badge24 !== false ? `<span class="pv-logo" style="background:#fff;border:2.5px solid #2478c8;color:#14509f;font-size:7px;font-style:italic">24</span>` : ""}</div><div style="position:relative;height:10px;margin:2px 4px 0"><div style="position:absolute;left:0;right:0;top:4px;height:5px;background:#168c78;border-radius:4px"></div><div style="position:absolute;left:12%;right:12%;top:0;height:8px;background:#b6e9d6"></div></div><div style="margin:0 auto;width:26%;height:5px;background:#6ecdaa"></div>${body}<div class="pv-foot" style="background:transparent;display:flex;justify-content:center"><span style="width:30%;height:5px;background:repeating-linear-gradient(90deg,#222 0 1px,#fff 1px 2px,#222 2px 4px,#fff 4px 5px)"></span></div></div>`;
  if (k === "classic") return `<div class="lhprev"><div style="height:5px;background:${c}"></div><div class="pv-row"><span class="pv-logo" style="background:${c}">${ini}</span><div class="pv-t"><div class="pv-name" style="color:${c}">${nm}</div><div class="pv-tag">${tg}</div></div><div class="pv-addr"><i></i><i></i><i></i></div></div><div style="border-top:2px solid ${c};border-bottom:1px solid ${c};height:2px;margin:0 8px"></div>${body}<div class="pv-foot" style="background:${c}"></div></div>`;
  if (k === "banner") return `<div class="lhprev"><div class="pv-row" style="background:${c};padding:8px"><span class="pv-logo" style="background:#fff;color:${c}">${ini}</span><div class="pv-t" style="text-align:center"><div class="pv-name" style="color:#fff">${nm}</div><div class="pv-tag" style="color:#cdd8f0">${tg}</div></div></div><div style="background:#e8eefa;height:9px;border-bottom:2px solid #d9820f"></div>${body}<div class="pv-foot" style="background:${c};border-top:2px solid #d9820f"></div></div>`;
  if (k === "elegant") return `<div class="lhprev"><div style="text-align:center;padding:8px 6px 4px"><div class="pv-name" style="color:${c};font-family:Georgia,serif;font-size:11px">${nm}</div><div class="pv-tag" style="font-family:Georgia,serif;font-style:italic">${tg}</div><div class="pv-addr" style="align-items:center;margin-top:3px"><i style="width:60%"></i></div></div><div style="border-top:2px solid ${c};border-bottom:1px solid ${c};height:2px;margin:0 8px;position:relative"><span style="position:absolute;left:50%;top:-5px;width:7px;height:7px;background:${c};transform:translateX(-50%) rotate(45deg);outline:3px solid #fff"></span></div>${body}<div style="border-top:1px solid ${c};border-bottom:2px solid ${c};height:2px;margin:6px 8px 4px"></div></div>`;
  return `<div class="lhprev" style="border-left:7px solid ${c};box-shadow:inset 2px 0 0 #aadcbe"><div class="pv-row"><span class="pv-logo" style="background:${c};border-radius:4px">${ini}</span><div class="pv-t"><div class="pv-name" style="color:#193023">${nm}</div><div class="pv-tag" style="color:${c}">${tg}</div></div><div class="pv-addr"><i></i><i></i><i></i></div></div><div style="height:3px;background:${c};border-bottom:2px solid #aadcbe;margin:0 8px"></div>${body}<div class="pv-foot" style="background:${c}"></div></div>`;
}
// A dummy CBC report used for "Preview sample" in Lab Settings.
function sampleCase() {
  const t = S.tests.find(x => x.id === "cbc") || (window.DEFAULT_TESTS || []).find(x => x.id === "cbc") || S.tests[0];
  const val = (p, i) => num(p.low) !== null && num(p.high) !== null ? String(r2(i === 0 ? +p.high * 1.15 : i === 2 ? +p.low * 0.9 : (+p.low + +p.high) / 2)) : (p.options ? String(p.options).split(",")[0].trim() : "Normal");
  return { id: "sample", regNo: "SAMPLE-001", createdAt: new Date().toISOString(), date: today(), status: "completed",
    patient: { title: "Mr.", name: "Sample Patient", age: "35", ageUnit: "Years", gender: "Male", mobile: "9999999999", refDoctor: "Self", address: "Main Road" }, sampleColl: "At Lab",
    tests: t ? [{ ...caseTest(t, 0), params: (t.params || []).map((p, i) => ({ ...p, value: val(p, i) })) }] : [], remarks: "" };
}

/* ---------------- settings ---------------- */
views.settings = {
  html() {
    const L = { ...S.lab }; if (!L.name && S.profile.labName) L.name = S.profile.labName;
    if (!L.phone && S.profile.mobile) L.phone = S.profile.mobile;
    const f = (id, label, ph) => `<label for="s_${id}">${label}<input id="s_${id}" value="${esc(L[id])}" placeholder="${esc(ph || "")}"></label>`;
    return `
      <div class="top"><div><h1>Lab Settings</h1><div class="sub">These details print on every report and bill.</div></div></div>
      <section class="card form" style="max-width:760px;margin-bottom:16px" id="backupCard">
        <h2>💾 Backup &amp; Restore</h2>
        <p class="small muted" style="margin:-6px 0 0">Your data is saved online. Also keep a copy on your own computer: download a backup now and then, and use Restore if you ever need the data back. <b id="bk_last">${(() => { const t = +localStorage.getItem("lastBackup") || 0; return t ? "Last backup: " + new Date(t).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "No backup downloaded from this device yet."; })()}</b></p>
        <div class="actions"><button class="btn" id="bk_json" type="button">Download full backup</button><button class="btn ghost" id="bk_csv" type="button">Download patients (Excel / CSV)</button>${S.isStaff ? "" : `<label class="btn ghost" for="bk_file" style="cursor:pointer">Restore from backup file</label><input id="bk_file" type="file" accept=".json,application/json" style="display:none">`}</div>
        <p class="small muted" style="margin:0">Restore adds the patients, tests, doctors and other records from a backup file. It never deletes what you already have.</p>
      </section>
      <section class="card form" style="max-width:760px">
        <h2>Letterhead</h2>
        ${f("name", "Lab name *", "e.g. Shree Diagnostic & Pathology Lab")}
        ${f("tagline", "Tagline (empty = Fully Computerised Pathology Laboratory)", "e.g. Fully computerised pathology lab")}
        <label for="s_address">Address<textarea id="s_address" placeholder="Shop no, street, city, PIN">${esc(L.address)}</textarea></label>
        <div class="row">${f("phone", "Phone", "")}${f("email", "Email", "")}</div>
        <label for="s_services">Services line on letterhead (empty = none)<input id="s_services" value="${esc(L.services ?? DEFAULT_SERVICES)}"></label>
        <div class="row">${f("timings", "Timing (shown at the bottom)", "e.g. 7:00 AM - 9:00 PM, Sunday open")}
          <div class="stack" style="gap:8px;justify-content:flex-end;padding-bottom:6px">
            <label for="s_home" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="s_home" type="checkbox" style="width:auto" ${L.homeCollection !== false ? "checked" : ""}> Show "Home Collection Available"</label>
            <label for="s_wm" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="s_wm" type="checkbox" style="width:auto" ${L.watermark !== false ? "checked" : ""}> Faded logo watermark behind results</label>
          </div></div>
        <h2 style="margin-top:8px">Signatures</h2>
        <div class="row">${f("pathologist", "Pathologist name", "Dr. …")}${f("pathologistQual", "Pathologist qualification", "MBBS, MD (Pathology)")}</div>
        <div class="row">${f("technician", "Technician name", "")}${f("technicianQual", "Technician qualification", "DMLT")}</div>
        <div class="row">
          <div class="sigup"><span class="small muted">Lab Incharge signature (optional)</span><div class="sigbox" id="sigPathBox">${L.sigPath ? `<img src="${safeImg(L.sigPath)}" alt="">` : "No signature"}</div><div class="actions"><label class="btn ghost sm" for="s_sigPath" style="cursor:pointer">Upload</label><input id="s_sigPath" type="file" accept="image/*" style="display:none"><button class="btn ghost sm" type="button" data-sigclr="sigPath">Remove</button></div></div>
          <div class="sigup"><span class="small muted">Technician signature (optional)</span><div class="sigbox" id="sigTechBox">${L.sigTech ? `<img src="${safeImg(L.sigTech)}" alt="">` : "No signature"}</div><div class="actions"><label class="btn ghost sm" for="s_sigTech" style="cursor:pointer">Upload</label><input id="s_sigTech" type="file" accept="image/*" style="display:none"><button class="btn ghost sm" type="button" data-sigclr="sigTech">Remove</button></div></div>
        </div>
        <p class="small muted" style="margin:0">Sign on white paper with a dark pen, take a photo, crop it close and upload.</p>
        ${f("footer", "Footer note on reports (leave empty for the standard note)", "Note: Pathological Test have technical limitations. For any disparity repeated examination are required.")}
        ${f("reviewUrl", "Google review link (optional). A \"Review us on Google\" QR code is printed at the end of every report", "https://g.page/r/your-lab/review")}
        <h2 style="margin-top:8px">Logo</h2>
        <div class="logo-row">
          <div class="logo-box" id="logoBox">${labLogo(L) ? `<img src="${labLogo(L)}" alt="Logo">` : "No logo"}</div>
          <div class="stack" style="gap:8px">
            <div class="actions"><label class="btn ghost" for="s_logoFile" style="cursor:pointer">Upload your logo</label><input id="s_logoFile" type="file" accept="image/*" style="display:none"><button class="btn ghost" id="s_logoDef" type="button">Use default logo</button></div>
            <label for="s_noLogo" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="s_noLogo" type="checkbox" style="width:auto" ${L.noLogo ? "checked" : ""}> Don't print a logo</label>
            <span class="small muted">A square or round logo works best (JPG or PNG). It prints on every letterhead design and shows in the menu.</span>
          </div>
        </div>
        <h2 style="margin-top:8px">Report style</h2>
        <div class="pmode">
          <label class="lhopt"><input type="radio" name="rs" value="modern" ${L.reportStyle !== "classic" ? "checked" : ""}><div><b>Modern</b><small>Boxed table, QR code, barcode, ▲▼ for high/low, signatures at the bottom</small></div></label>
          <label class="lhopt"><input type="radio" name="rs" value="classic" ${L.reportStyle === "classic" ? "checked" : ""}><div><b>Classic typewriter</b><small>Old style report with typewriter font</small></div></label>
        </div>
        <h2 style="margin-top:8px">Letterhead design</h2>
        <p class="small muted" style="margin:-6px 0 0">Used when you print on plain A4 paper. Pick one. Your lab name, tagline, address, phone, signatures and footer above are filled in automatically.</p>
        <div class="lhgrid" id="lhgrid">${Object.keys(LH_DESIGNS).map(k => `<label class="lhcard ${k === (LH_DESIGNS[L.lhDesign] ? L.lhDesign : "ribbon") ? "on" : ""}"><input type="radio" name="lhd" value="${k}" ${k === (LH_DESIGNS[L.lhDesign] ? L.lhDesign : "ribbon") ? "checked" : ""}>${lhPreview(k, L)}<b>${esc(LH_DESIGNS[k].name)}</b></label>`).join("")}</div>
        <h2 style="margin-top:8px">My own letterhead (optional)</h2>
        <p class="small muted" style="margin:-6px 0 0">Already have a printed letterhead? Upload its picture (JPG or PNG). A full A4 page picture is used as the whole page. A short header picture is placed at the top. It is printed when you choose "With letterhead". Then set the top and bottom space below so the results stay clear of your header and footer.</p>
        <div class="logo-row"><div class="logo-box" id="lhImgBox" style="width:110px;height:150px"></div>
          <div class="stack" style="gap:8px"><div class="actions"><label class="btn ghost" for="s_lhImgFile" style="cursor:pointer">Upload my letterhead</label><input id="s_lhImgFile" type="file" accept="image/*" style="display:none"><button class="btn ghost" id="s_lhImgDel" type="button">Remove</button></div>
          <span class="small muted" id="s_lhImgNote"></span></div></div>
        <label for="s_dlcAuto" style="flex-direction:row;align-items:flex-start;gap:8px;color:var(--ink);font-size:14px"><input id="s_dlcAuto" type="checkbox" style="width:auto;margin-top:3px" ${L.dlcAuto === true ? "checked" : ""}> <span>Fill <b>Monocytes</b> automatically in the differential count (100 minus Neutrophils, Lymphocytes, Eosinophils and Basophils). You can still type your own counted value in that box. Off by default.</span></label>
        <label for="s_badge" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="s_badge" type="checkbox" style="width:auto" ${L.badge24 !== false ? "checked" : ""}> Show "24 Hour Emergency Service" badge (Ribbon design)</label>
        <div class="actions"><button class="btn ghost" id="s_prevLH" type="button">Preview sample – with letterhead</button><button class="btn ghost" id="s_prevPlain" type="button">Preview sample – without letterhead</button></div>
        <h2 style="margin-top:8px">Printing</h2>
        <p class="small muted" style="margin:-6px 0 0">Every patient page has both report buttons (with and without letterhead). This choice is used for the bill.</p>
        <div class="pmode">
          <label class="lhopt"><input type="radio" name="pm" value="plain" ${L.letterhead === false ? "checked" : ""}><div><b>Plain A4 paper (with letterhead)</b><small>Software prints the letterhead design, signatures and footer</small></div></label>
          <label class="lhopt"><input type="radio" name="pm" value="pre" ${L.letterhead !== false ? "checked" : ""}><div><b>My pre-printed letterhead (without letterhead)</b><small>Top and bottom are left blank for your own printed pad</small></div></label>
        </div>
        <div class="row">
          <label for="s_lhManual" style="flex-direction:row;align-items:center;gap:8px;color:var(--ink);font-size:14px"><input id="s_lhManual" type="checkbox" style="width:auto" ${L.lhManual ? "checked" : ""}> I will set the top and bottom space myself (if you add your own letterhead picture, the space is otherwise set automatically)</label>
          <label for="s_lhTop">Blank space at top (mm, pre-printed paper)<input id="s_lhTop" type="number" min="10" max="120" value="${esc((lhFitGet(L) || {}).top ?? L.lhTop ?? 70)}"></label>
          <label for="s_lhBottom">Blank space at bottom (mm, pre-printed paper)<input id="s_lhBottom" type="number" min="10" max="120" value="${esc((lhFitGet(L) || {}).bottom ?? L.lhBottom ?? 40)}"></label>
        </div>
        <p class="small muted" style="margin:0">If the report overlaps your letterhead's header, increase the top space. If it touches the signatures, increase the bottom space. Print at 100% scale (not "Fit to page").</p>
        <label for="s_kitGap">Blank space under rapid kit tests (HIV, HCV, HBsAg, Dengue card…) to paste the kit
          <select id="s_kitGap">${[[0, "Normal (no extra space)"], [10, "10 mm"], [15, "15 mm"], [20, "20 mm"], [25, "25 mm"], [30, "30 mm"]].map(([v, t]) => `<option value="${v}"${(+L.kitGap || 0) === v ? " selected" : ""}>${t}</option>`).join("")}</select></label>
        <label for="s_kitBox" style="flex-direction:row;align-items:center;gap:10px;color:var(--ink);font-size:14px"><input id="s_kitBox" type="checkbox" style="width:auto" ${L.kitBox ? "checked" : ""}> Rapid kit tests (HIV, HCV, HBsAg, Dengue, VDRL…): box beside the test to paste the kit card, description inside the table (new report style only)</label>
        <label for="s_newPage" style="flex-direction:row;align-items:center;gap:10px;color:var(--ink);font-size:14px"><input id="s_newPage" type="checkbox" style="width:auto" ${L.newPagePerDept ? "checked" : ""}> Start each department (Haematology, Biochemistry…) on a new page</label>
        <div><button class="btn" id="s_save" type="button">Save settings</button></div>
      </section>
    `;
  },
  bind() {
    // Quick jump bar: one chip per section so a long settings page is easy to move around (no option is hidden or removed).
    try {
      const root = $("#view") || document.querySelector("main") || document, secs = [...root.querySelectorAll("section.card, .card")].filter(c => c.querySelector("h2, h3") && c.closest("main, #view, body"));
      const seen = new Set(), chips = [];
      secs.forEach((c, k) => { const h = c.querySelector("h2, h3"), t = (h.textContent || "").replace(/[^\w &/()-]/g, "").trim(); if (!t || seen.has(t) || t.length > 28 || !c.querySelector("input, select, textarea, button")) return; seen.add(t); c.id = c.id || "sec" + k; chips.push([c.id, t]); });
      const first = secs[0];
      if (first && chips.length > 2 && !document.getElementById("setNav")) { const n = document.createElement("div"); n.id = "setNav"; n.setAttribute("role", "navigation"); n.setAttribute("aria-label", "Settings sections"); n.innerHTML = chips.map(([id, t]) => `<a href="#" data-j="${id}">${esc(t)}</a>`).join(""); n.addEventListener("click", e => { const a = e.target.closest("a[data-j]"); if (!a) return; e.preventDefault(); const el = document.getElementById(a.dataset.j); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }); first.parentNode.insertBefore(n, first); }
    } catch (e) { console.warn("setNav", e); }
    $$("#view input, #view textarea").forEach(i => i.addEventListener("input", () => dirty = true));
    $$("input[name=lhd]").forEach(i => i.addEventListener("change", () => { dirty = true; $$(".lhcard").forEach(c => c.classList.toggle("on", c.contains(i) && i.checked)); }));
    $$("input[name=pm]").forEach(i => i.addEventListener("change", () => dirty = true));
    let logoDraft = S.lab.logo || "";
    let lhDraft = safeImg(S.lab.lhImg);
    const showLhImg = () => { $("#lhImgBox").innerHTML = lhDraft ? `<img src="${lhDraft}" alt="Letterhead" style="max-width:100%;max-height:100%">` : "None"; $("#s_lhImgNote").textContent = lhDraft ? "Your letterhead is added. Press Save settings. Use the preview buttons to check it." : "No letterhead picture added. The design chosen above is used."; };
    showLhImg();
    ["#s_lhTop", "#s_lhBottom"].forEach(q => { const e = $(q); if (e) e.addEventListener("input", () => { const m = $("#s_lhManual"); if (m && !m.checked) { m.checked = true; dirty = true; } }); });
    $("#s_lhImgDel").onclick = () => { lhDraft = ""; dirty = true; showLhImg(); toast("Removed. Press Save settings."); };
    $("#s_lhImgFile").onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { toast("Choose an image file (JPG or PNG). For a PDF letterhead, take a screenshot or save it as a picture first.", "err"); return; } if (f.size > 12e6) { toast("This image is too big. Choose one under 12 MB.", "err"); return; }
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => {
        const full = im.height / im.width >= 1.3, W = 1240, H = 1754, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
        if (full) x.drawImage(im, 0, 0, W, H); else x.drawImage(im, 0, 0, W, Math.min(H, Math.round(im.height * W / im.width)));
        let q = 0.85, u = cv.toDataURL("image/jpeg", q); while (u.length > 330000 && q > 0.4) { q -= 0.1; u = cv.toDataURL("image/jpeg", q); }
        if (u.length > 420000) { toast("This picture is too heavy. Please use a simpler or smaller image.", "err"); return; }
        lhDraft = u; dirty = true; showLhImg(); lhFitCompute(u).then(f => { if (f) { $("#s_lhTop").value = f.top; $("#s_lhBottom").value = f.bottom; } }); toast(full ? "Letterhead added as a full page. Press Save settings." : "Header picture added at the top of the page. Press Save settings.");
      }; im.onerror = () => toast("This image could not be read. Try another file.", "err"); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    const sigDraft = { sigPath: S.lab.sigPath || "", sigTech: S.lab.sigTech || "" };
    const showSig = k => { $("#" + k + "Box").innerHTML = sigDraft[k] ? `<img src="${sigDraft[k]}" alt="">` : "No signature"; };
    ["sigPath", "sigTech"].forEach(k => {
      $("#s_" + k).onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) { toast("Choose an image file (JPG or PNG).", "err"); return; } if (f.size > 8e6) { toast("This image is too big. Choose one under 8 MB.", "err"); return; }
        const rd = new FileReader();
        rd.onload = () => { const im = new Image(); im.onload = () => {
          const k2 = Math.min(1, 480 / im.width, 180 / im.height), w = Math.max(1, Math.round(im.width * k2)), hh = Math.max(1, Math.round(im.height * k2));
          const cv = document.createElement("canvas"); cv.width = w; cv.height = hh; const x = cv.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, hh); x.drawImage(im, 0, 0, w, hh);
          sigDraft[k] = cv.toDataURL("image/jpeg", 0.9); dirty = true; showSig(k); toast("Signature added. Press Save settings.");
        }; im.onerror = () => toast("This image could not be read. Try another file.", "err"); im.src = rd.result; };
        rd.readAsDataURL(f);
      };
    });
    $$("[data-sigclr]").forEach(b => b.onclick = () => { sigDraft[b.dataset.sigclr] = ""; dirty = true; showSig(b.dataset.sigclr); });
    $$("input[name=rs]").forEach(i => i.addEventListener("change", () => dirty = true));
    const showLogo = () => { const u = $("#s_noLogo").checked ? "" : (logoDraft || reportLogo()); $("#logoBox").innerHTML = u ? `<img src="${u}" alt="Logo">` : "No logo"; };
    $("#s_noLogo").addEventListener("change", showLogo);
    $("#s_logoDef").onclick = () => { logoDraft = ""; $("#s_noLogo").checked = false; dirty = true; showLogo(); toast("Default logo selected. Press Save settings."); };
    $("#s_logoFile").onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) { toast("Choose an image file (JPG or PNG).", "err"); return; } if (f.size > 8e6) { toast("This image is too big. Choose one under 8 MB.", "err"); return; }
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => {
        const s = 320, k = Math.min(1, s / Math.max(im.width, im.height)), w = Math.round(im.width * k), hh = Math.round(im.height * k), sq = Math.max(w, hh);
        const cv = document.createElement("canvas"); cv.width = sq; cv.height = sq; const x = cv.getContext("2d");
        x.fillStyle = "#fff"; x.fillRect(0, 0, sq, sq); x.drawImage(im, (sq - w) / 2, (sq - hh) / 2, w, hh);
        logoDraft = cv.toDataURL("image/jpeg", 0.88); $("#s_noLogo").checked = false; dirty = true; showLogo(); toast("Logo added. Press Save settings.");
      }; im.onerror = () => toast("This image could not be read. Try another file.", "err"); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    const formLab = () => { const x = { ...S.lab, lhImg: lhDraft, lhManual: $("#s_lhManual").checked, lhTop: num($("#s_lhTop").value) ?? 70, lhBottom: num($("#s_lhBottom").value) ?? 40 }; ["name","tagline","address","phone","email","pathologist","pathologistQual","technician","technicianQual","footer","services","timings","reviewUrl"].forEach(k => x[k] = $("#s_" + k).value.trim()); x.homeCollection = $("#s_home").checked; x.watermark = $("#s_wm").checked; x.lhDesign = ($("input[name=lhd]:checked") || {}).value || "ribbon"; x.logo = logoDraft; x.noLogo = $("#s_noLogo").checked; x.sigPath = sigDraft.sigPath; x.sigTech = sigDraft.sigTech; x.reportStyle = ($("input[name=rs]:checked") || {}).value || "modern"; x.badge24 = $("#s_badge").checked; x.newPagePerDept = $("#s_newPage").checked; x.lhTop = num($("#s_lhTop").value) ?? 70; x.lhBottom = num($("#s_lhBottom").value) ?? 40; return x; };
    $("#s_prevLH").onclick = () => makeReportPDF(sampleCase(), true, formLab());
    $("#s_prevPlain").onclick = () => makeReportPDF(sampleCase(), false, formLab());
    $("#s_save").onclick = async () => {
      const keys = ["name","tagline","address","phone","email","pathologist","pathologistQual","technician","technicianQual","footer","services","timings","reviewUrl"];
      const L = {}; keys.forEach(k => L[k] = $("#s_" + k).value.trim());
      if (L.reviewUrl && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(L.reviewUrl)) { toast("The Google review link must start with https:// . Copy it from Google Business Profile > Get more reviews.", "err"); return; }
      L.homeCollection = $("#s_home").checked; L.watermark = $("#s_wm").checked;
      L.letterhead = ($("input[name=pm]:checked") || {}).value !== "plain";
      L.lhDesign = ($("input[name=lhd]:checked") || {}).value || "ribbon";
      L.logo = logoDraft; L.noLogo = $("#s_noLogo").checked; L.lhImg = lhDraft; L.lhManual = $("#s_lhManual").checked;
      L.sigPath = sigDraft.sigPath; L.sigTech = sigDraft.sigTech;
      L.reportStyle = ($("input[name=rs]:checked") || {}).value || "modern"; L.badge24 = $("#s_badge").checked; L.dlcAuto = $("#s_dlcAuto").checked;
      L.lhTop = Math.min(120, Math.max(10, num($("#s_lhTop").value) ?? 70));
      L.lhBottom = Math.min(120, Math.max(10, num($("#s_lhBottom").value) ?? 40));
      L.newPagePerDept = $("#s_newPage").checked; L.kitGap = +$("#s_kitGap").value || 0; L.kitBox = $("#s_kitBox").checked;
      if (!L.name) { toast("Enter your lab name.", "err"); return; }
      const prevName = (S.lab && S.lab.name) || "", prevProf = (S.profile && S.profile.labName) || "";
      if (await put("config/lab", L)) { dirty = false; toast("Settings saved"); if (!S.isStaff && (L.name !== prevName || L.name !== prevProf)) syncLabName(L.name); if (!S.isStaff) setTimeout(() => syncLabLH(), 1500); }
    };
    const allCases = async () => (await S.db.collection(lp("cases")).get()).docs.map(d => ({ ...d.data(), id: d.id }));
    $("#bk_csv").onclick = async () => {
      try {
        const list = (await allCases()).sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
        const q = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
        const rows = [["Reg No", "Date", "Patient", "Age", "Gender", "Mobile", "Referred By", "Tests", "Net", "Paid", "Due", "Status"]].concat(list.map(c => { const p = c.patient || {}, m = money(c); return [c.regNo, c.date, pname(p), (p.age || "") + " " + (p.ageUnit || ""), p.gender, p.mobile, p.refDoctor, (c.packages || []).map(k => k.name).concat((c.tests || []).filter(t => !t.pkg).map(t => t.name)).join(" + "), m.net, m.paid, m.due, c.status === "completed" ? "Ready" : "Pending"]; }));
        saveFile("All_Patients_" + today() + ".csv", "\ufeff" + rows.map(r => r.map(q).join(",")).join("\n"));
      } catch (e) { toast(errMsg(e), "err"); }
    };
    const BK_COLS = ["cases", "tests", "packages", "doctors", "expenses", "bookings", "items", "stockin", "stocklog"];
    $("#bk_json").onclick = async () => {
      try {
        const out = { app: "LabReporting", version: 2, exportedAt: new Date().toISOString(), lab: S.lab };
        for (const c of BK_COLS) out[c] = (await S.db.collection(lp(c)).get()).docs.map(d => ({ ...d.data(), id: d.id }));
        localStorage.setItem("lastBackup", String(Date.now())); $("#bk_last").textContent = "Last backup: just now";
        saveFile("Lab_Backup_" + today() + ".json", JSON.stringify(out));
        toast("Backup downloaded ✓ Keep the file safe (pen drive / Google Drive).");
      } catch (e) { toast(errMsg(e), "err"); }
    };
    $("#bk_file") && ($("#bk_file").onchange = async ev => {
      const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
      if (f.size > 60e6) { toast("This file is too big to be a backup.", "err"); return; }
      let data; try { data = JSON.parse(await f.text()); } catch (e) { toast("This file is not a valid backup.", "err"); return; }
      if (!data || typeof data !== "object" || !BK_COLS.some(c => Array.isArray(data[c]))) { toast("This file is not a backup of this software.", "err"); return; }
      const counts = BK_COLS.filter(c => Array.isArray(data[c]) && data[c].length).map(c => data[c].length + " " + c).join(", ");
      if (!(await confirmBox("Restore this backup (" + (data.exportedAt ? new Date(data.exportedAt).toLocaleDateString("en-IN") : "unknown date") + ")?\n\n" + counts + "\n\nRecords with the same ID are replaced by the backup copy. Nothing else is deleted.", "Restore"))) return;
      try {
        const ops = [];
        BK_COLS.forEach(c => (data[c] || []).forEach(r => { if (!r || !r.id) return; const { id, ...rest } = r; ops.push([lp(c + "/" + id), rest]); if (c === "cases" && rest.regNo) ops.push([lp("regs/" + String(rest.regNo).replace(/\//g, "-")), { caseId: id, at: new Date().toISOString() }]); }));
        if (data.lab && typeof data.lab === "object" && !S.lab.name) ops.push([lp("config/lab"), data.lab]);
        for (let i = 0; i < ops.length; i += 400) { const b = S.db.batch(); ops.slice(i, i + 400).forEach(([p, d]) => b.set(S.db.doc(p), clean(d))); await waitSave(b.commit()); }
        successPop({ title: "Backup restored ✓", msg: ops.length + " records were restored.", actions: [{ label: "OK", primary: true }] });
      } catch (e) { toast(errMsg(e), "err"); }
    });
  }
};

/* ---------------- summary ---------------- */
let sumQ = { preset: "month", from: "", to: "" }, sumData = null, sumSeq = 0;
function sumRange() {
  const n = new Date(); let f, t;
  if (sumQ.preset === "today") f = t = today();
  else if (sumQ.preset === "yesterday") { const d = new Date(n); d.setDate(d.getDate() - 1); f = t = ymd(d); }
  else if (sumQ.preset === "month") { f = ymd(new Date(n.getFullYear(), n.getMonth(), 1)); t = today(); }
  else if (sumQ.preset === "lastmonth") { f = ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)); t = ymd(new Date(n.getFullYear(), n.getMonth(), 0)); }
  else { f = sumQ.from || today(); t = sumQ.to || today(); if (f > t) [f, t] = [t, f]; }
  return { f, t };
}
async function fetchRange(f, t, depth = 0) {
  const snap = await S.db.collection(lp("cases")).where("date", ">=", f).where("date", "<=", t).limit(1000).get();
  if (snap.size < 1000 || f === t || depth > 8) return snap.docs.map(d => ({ ...d.data(), id: d.id }));
  const a = new Date(f + "T00:00:00"), b = new Date(t + "T00:00:00");
  const mid = new Date((a.getTime() + b.getTime()) / 2); const m1 = ymd(mid); const m2d = new Date(mid); m2d.setDate(m2d.getDate() + 1);
  const [x, y] = await Promise.all([fetchRange(f, m1, depth + 1), fetchRange(ymd(m2d), t, depth + 1)]);
  return x.concat(y);
}
views.summary = {
  html() {
    const { f, t } = sumRange();
    return `
      <div class="top"><div><h1>Summary</h1><div class="sub">${esc(fmtDate(f))}${f !== t ? " to " + esc(fmtDate(t)) : ""}</div></div>
        <button class="btn ghost" id="s_csv" type="button">Download CSV</button></div>
      <div class="actions" style="margin-bottom:16px">
        <div class="seg" id="s_pre">${[["today","Today"],["yesterday","Yesterday"],["month","This month"],["lastmonth","Last month"],["custom","Custom"]].map(([k,l]) => `<button type="button" data-k="${k}" class="${sumQ.preset===k?"on":""}">${l}</button>`).join("")}</div>
        ${sumQ.preset === "custom" ? `<input type="date" id="s_from" value="${esc(f)}" style="max-width:165px" aria-label="From date"><input type="date" id="s_to" value="${esc(t)}" style="max-width:165px" aria-label="To date">` : ""}
      </div>
      <div id="sumBox"><div class="card empty">Calculating…</div></div>`;
  },
  bind() {
    $$("#s_pre button").forEach(b => b.onclick = () => { sumQ.preset = b.dataset.k; render(); });
    $("#s_from") && ($("#s_from").onchange = e => { sumQ.from = e.target.value; render(); });
    $("#s_to") && ($("#s_to").onchange = e => { sumQ.to = e.target.value; render(); });
    $("#s_csv").onclick = () => sumCSV();
    loadSummary();
  }
};
async function loadSummary() {
  const { f, t } = sumRange(); const seq = ++sumSeq;
  let list;
  const oldest = S.cases.length ? S.cases[S.cases.length - 1].date : "9999";
  if (S.cases.length < LIVE_LIMIT || f >= oldest) list = S.cases.filter(c => c.date >= f && c.date <= t);
  else if (S.db) { try { list = await fetchRange(f, t); } catch (e) { list = S.cases.filter(c => c.date >= f && c.date <= t); toast("Showing only recent records for this period.", "err"); } }
  else list = [];
  if (seq !== sumSeq || !$("#sumBox")) return;
  // payments collected in range (from all loaded cases + range list)
  const pool = new Map(); S.cases.concat(list).forEach(c => pool.set(c.id, c));
  const modes = {}; let collected = 0; const dayColl = {};
  pool.forEach(c => (c.payments || []).forEach(p => { const d = p.at ? ymd(p.at) : c.date; if (d >= f && d <= t) { collected += +p.amount || 0; modes[p.mode || "Other"] = (modes[p.mode || "Other"] || 0) + (+p.amount || 0); dayColl[d] = (dayColl[d] || 0) + (+p.amount || 0); } }));
  let gross = 0, disc = 0, net = 0, dues = 0, testsCount = 0;
  const tests = {}, docs = {}, days = {};
  list.forEach(c => {
    const m = money(c); gross += m.sub; disc += m.disc; net += m.net; dues += m.due;
    (c.tests || []).forEach(x => { testsCount++; const k = x.name; tests[k] = tests[k] || { n: 0, amt: 0 }; tests[k].n++; tests[k].amt += +x.price || 0; });
    (c.packages || []).forEach(x => { const k = "Package: " + x.name; tests[k] = tests[k] || { n: 0, amt: 0 }; tests[k].n++; tests[k].amt += +x.price || 0; });
    const d = c.patient?.refDoctor || "Self"; docs[d] = docs[d] || { n: 0, amt: 0 }; docs[d].n++; docs[d].amt += m.net;
    days[c.date] = days[c.date] || { n: 0, amt: 0 }; days[c.date].n++; days[c.date].amt += m.net;
  });
  const exps = S.expenses.filter(e => e.date >= f && e.date <= t);
  const expTotal = exps.reduce((a, e) => a + (+e.amount || 0), 0);
  let commTotal = 0; Object.entries(docs).forEach(([k, v]) => { v.comm = Math.round(v.amt * commissionPct(k) / 100); commTotal += v.comm; });
  sumData = { list, f, t };
  const tbl = (head, rows) => rows.length ? `<div class="tbl-wrap"><table><thead><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}">${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((v, i) => `<td class="${i ? "num" : ""}">${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : `<div class="empty">No data for this period.</div>`;
  const allDays = [...new Set(Object.keys(days).concat(Object.keys(dayColl)))].sort().reverse();
  $("#sumBox").innerHTML = `
    <div class="kpis">
      <div class="kpi"><span>Patients</span><b>${list.length}</b></div>
      <div class="kpi"><span>Tests done</span><b>${testsCount}</b></div>
      <div class="kpi"><span>Gross billing</span><b>${inr(gross)}</b></div>
      <div class="kpi"><span>Discount given</span><b>${inr(disc)}</b></div>
      <div class="kpi"><span>Net billing</span><b>${inr(net)}</b></div>
      <div class="kpi"><span>Collected</span><b>${inr(collected)}</b></div>
      <div class="kpi ${dues > 0 ? "alert" : ""}"><span>Dues pending</span><b>${inr(dues)}</b></div>
      <div class="kpi"><span>Doctor commission</span><b>${inr(commTotal)}</b></div>
      <div class="kpi"><span>Expenses</span><b>${inr(expTotal)}</b></div>
      <div class="kpi"><span>Profit (collected − expenses − commission)</span><b style="color:${collected - expTotal - commTotal >= 0 ? "var(--ok)" : "var(--high)"}">${inr(collected - expTotal - commTotal)}</b></div>
    </div>
    <div class="grid2">
      <section class="card"><h2>Test-wise</h2>${tbl(["Test", "Count", "Amount"], Object.entries(tests).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [esc(k), v.n, inr(v.amt)]))}</section>
      <div class="stack">
        <section class="card"><h2>Referring doctor-wise</h2>${tbl(["Doctor", "Patients", "Net billing", "Commission"], Object.entries(docs).sort((a, b) => b[1].amt - a[1].amt).map(([k, v]) => [esc(k), v.n, inr(v.amt), v.comm ? inr(v.comm) + ` <span class="small muted">(${commissionPct(k)}%)</span>` : "—"]))}</section>
        <section class="card"><h2>Collection by payment mode</h2>${tbl(["Mode", "Amount"], Object.entries(modes).sort((a, b) => b[1] - a[1]).map(([k, v]) => [esc(k), inr(v)]))}</section>
      </div>
    </div>
    <section class="card" style="margin-top:16px"><h2>Day-wise</h2>${tbl(["Date", "Patients", "Net billing", "Collected"], allDays.map(d => [esc(fmtDate(d)), days[d]?.n || 0, inr(days[d]?.amt || 0), inr(dayColl[d] || 0)]))}</section>`;
}
function sumCSV() {
  if (!sumData) return;
  const q = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [["Reg No", "Date", "Patient", "Age", "Gender", "Mobile", "Referred By", "Tests", "Subtotal", "Discount", "Net", "Paid", "Due", "Status"]];
  sumData.list.slice().sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || "")).forEach(c => {
    const p = c.patient || {}, m = money(c);
    rows.push([c.regNo, c.date, pname(p), (p.age || "") + " " + (p.ageUnit || ""), p.gender, p.mobile, p.refDoctor, (c.tests || []).map(t => t.name).join(" + "), m.sub, m.disc, m.net, m.paid, m.due, c.status === "completed" ? "Ready" : "Pending"]);
  });
  saveFile(`Lab_Summary_${sumData.f}_to_${sumData.t}.csv`, "﻿" + rows.map(r => r.map(q).join(",")).join("\n"));
}

/* ---------------- licence helpers ---------------- */
/* ---------------- admin control (Website Control page in the admin console) ---------------- */
const featOn = k => (S.app.features || {})[k] !== false && ((S.license && S.license.features) || {})[k] !== false;
// Software name and logo chosen by the admin: browser tab title and tab icon.
function applyBrand() {
  try {
    const n = (S.app && S.app.appName) || window.APP_NAME || "PathoSathi", lg = appLogo();
    if (!/^(\s*)$/.test(n) && document.title.indexOf(" - Pathology Lab Software") > -1) document.title = n + " - Pathology Lab Software for Reports, Billing & QR Reports";
    if (lg) { let l = document.querySelector('link[rel="icon"]'); if (!l) { l = document.createElement("link"); l.rel = "icon"; document.head.appendChild(l); } if (l.dataset.b !== lg) { l.type = "image/jpeg"; l.href = lg; l.dataset.b = lg; } }
  } catch (e) { }
}
function renderPlanBox() {
  const el = $("#planBox"); if (!el) return;
  if (S.isStaff) { el.innerHTML = `<div style="padding:8px 10px;border-radius:8px;margin-bottom:8px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);font-size:12.5px;color:#d6eef0"><span style="opacity:.7;font-size:10.5px;font-weight:800;letter-spacing:.06em">STAFF ACCESS</span><br>${esc(S.staffRole === "viewer" ? "View only" : "Staff")} · ${esc((S.lab && S.lab.name) || S.staffLab || "")}</div>`; return; }
  if (!S.user || S.isAdmin || S.licState === "loading") { el.innerHTML = ""; return; }
  const end = licEnd(), left = end ? Math.ceil((new Date(end) - nowMs()) / DAY) : 0;
  const txt = isTrial() ? { active: "Free demo · " + left + " day" + (left === 1 ? "" : "s") + " left", expired: "Free demo ended" }[S.licState] || "" : { active: "Plan till " + fmtDate(end) + " · " + left + " day" + (left === 1 ? "" : "s") + " left", expired: "Plan expired on " + fmtDate(end), suspended: "Account paused", none: "Not activated" }[S.licState] || "";
  const warn = S.licState !== "active" || left <= 7;
  el.innerHTML = `<a href="#activate" style="display:block;padding:8px 10px;border-radius:8px;margin-bottom:8px;text-decoration:none;font-weight:600;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);color:${warn ? "#f7c46c" : "#8de3b4"}"><span style="display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--side-muted)">Your plan</span>${esc(txt)}${warn && S.licState !== "suspended" ? "<br><u>" + (isTrial() || S.licState === "none" ? "Subscribe now" : "Renew now") + "</u>" : ""}</a>`;
}
const DAY = 86400000;
const cleanUid = v => String(v || "").trim().toLowerCase();
const okUid = v => /^[a-z0-9._]{4,20}$/.test(v) && !/^(admin|administrator|pathosathi|pathosaathi|support|root|owner|system|help|test|demo)$/.test(v);
// A lab can log in with a User ID instead of the email. The ID points to the email in usernames/{id}.
async function emailForLogin(v) {
  v = String(v || "").trim(); if (v.includes("@")) return v;
  const id = cleanUid(v); if (!okUid(id)) return "";
  try { const d = await S.db.doc("usernames/" + id).get(); return d.exists ? d.data().email : ""; } catch (e) { return ""; }
}
/* Trusted time: the device clock is corrected with the time the web server reports, and time never goes backwards.
   (The database itself also checks the plan end with its own server time, so saving stops on the exact end moment.) */
const Clock = { off: 0, seen: 0, synced: false, skew: 0 };
try { Clock.seen = +localStorage.getItem("clockSeen") || 0; } catch (e) { }
const nowMs = () => { const t = Math.max(Date.now() + Clock.off, Clock.seen); Clock.seen = t; return t; };
async function syncClock() {
  if (location.protocol === "file:" || navigator.onLine === false) return;
  try {
    const t0 = Date.now(), r = await fetch("sw.js?_=" + t0, { method: "HEAD", cache: "no-store" }), t1 = Date.now(), d = r.headers.get("Date"); if (!d) return;
    const srv = new Date(d).getTime(); if (!isFinite(srv)) return;
    Clock.off = srv + (t1 - t0) / 2 - t1; Clock.skew = Clock.off; Clock.synced = true; Clock.seen = srv; // the server is the truth; the saved value only guards against rolling the clock back while offline
    try { localStorage.setItem("clockSeen", String(Clock.seen)); } catch (e) { }
    if (Math.abs(Clock.skew) > 5 * 60000 && !Clock.warned) { Clock.warned = true; toast("Your device date/time is wrong by about " + Math.round(Math.abs(Clock.skew) / 60000) + " minutes. Please set it to automatic. The plan uses the server's time.", "warn"); }
    recheckLicense();
  } catch (e) { }
}
function recheckLicense() {
  if (!S.user || !S.license || S.isAdmin || (S.licState !== "active" && S.licState !== "expired")) return;
  const s = licStateOf(S.license); if (s !== S.licState) { S.licState = s; try { render(); } catch (e) { } }
}
setTimeout(syncClock, 1500); setInterval(syncClock, 15 * 60000); window.addEventListener("online", () => setTimeout(syncClock, 800));
setInterval(() => { try { localStorage.setItem("clockSeen", String(nowMs())); } catch (e) { } recheckLicense(); }, 30000);
const tsMs = t => t ? (typeof t.toMillis === "function" ? t.toMillis() : +new Date(t)) : 0;
const licEnd = () => S.license && S.license.validUntil ? new Date(tsMs(S.license.validUntil)).toISOString() : "";
function licStateOf(l) {
  if (!l) return "none";
  if (l.suspended) return "suspended";
  return tsMs(l.validUntil) > nowMs() ? "active" : "expired";
}
function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = new Uint32Array(8);
  crypto.getRandomValues(r);
  const s = Array.from(r, x => A[x % A.length]).join("");
  return "LAB-" + s.slice(0, 4) + "-" + s.slice(4);
}
const planLabel = d => d % 365 === 0 ? (d / 365) + (d === 365 ? " year" : " years") : d % 30 === 0 ? (d / 30) + (d === 30 ? " month" : " months") : d + " days";
const siteUrl = () => location.origin + location.pathname;

/* ---------------- login / sign-up ---------------- */
let loginMode = "login";
const loginView = {
  html() {
    const appName = S.app.appName || window.APP_NAME || "PathoSathi";
    const ck = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;
    const sup = S.app.supportPhone || window.SUPPORT_PHONE;
    const wa = S.app.supportWa || (sup && !S.app.supportPhone ? sup : "");
    const help = sup || wa ? `<div class="auth-help">Need help or an activation code? ${sup && S.app.supportPhone ? `Call <b>${esc(S.app.supportPhone)}</b>` : ""}${wa ? `${S.app.supportPhone ? " or " : ""}<a href="${esc(waTo(wa, "Namaste, mujhe " + (S.app.appName || window.APP_NAME || "PathoSathi") + " ke baare mein jaankari chahiye.") || "#")}" target="_blank" rel="noopener" style="color:inherit;font-weight:700"><svg class="wai" viewBox="0 0 24 24" aria-hidden="true"><path fill="#25D366" d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.38A9.93 9.93 0 1 0 12.04 2z"/><path fill="#fff" d="M16.6 14.2c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.8 1c-.1.2-.3.2-.5.1a6.2 6.2 0 0 1-3.1-2.7c-.2-.4.2-.4.6-1.2.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.7 3.1.6.5-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2l-.5-.3z"/></svg>WhatsApp ${esc(wa)}</a>` : ""}${S.app.priceText ? " · " + esc(/^[\d,.\s]+$/.test(String(S.app.priceText)) ? "Plans from ₹" + String(S.app.priceText).trim() : S.app.priceText) : ""}${S.app.supportEmail ? `<br><span class="small">Email: ${esc(S.app.supportEmail)}</span>` : ""}${S.app.supportHours ? `<br><span class="small">Support hours: ${esc(S.app.supportHours)}</span>` : ""}</div>` : "";
    const brand = `<aside class="auth-brand">
        <div class="auth-logo"><div class="mk">${appLogo() ? `<img src="${appLogo()}" alt="${esc(appName)} logo">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/></svg>`}</div><div><b>${esc(appName)}</b><small>Pathology lab software</small></div></div>
        <div class="auth-pitch">
          <h2>${esc(S.app.loginTitle || "Patient reports, bills and records in one place")}</h2>
          <p>${esc(S.app.loginSub || "Made for pathology and diagnostic labs. Register a patient, enter results and print the report on your own letterhead in minutes.")}</p>
<ul class="auth-feats"><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6"/></svg></span><span><b>Patient registration</b><small>Automatic Reg No, doctor and payment details</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/></svg></span><span><b>Smart reports</b><small>Normal ranges, High / Low marking and auto-calculation</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6"/></svg></span><span><b>Your own letterhead</b><small>Reports, bills and payment dues on your design</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18M7 14l4-4 3 3 5-6"/></svg></span><span><b>Daily and monthly summary</b><small>Income, expenses and doctor-wise referral report</small></span></li></ul>
        </div>
        <div class="auth-mock" aria-hidden="true"><div class="am-h"><i></i><div><b>Sample Report</b><small>Reg No 261219-001</small></div><span class="am-ok">Ready</span></div>
          <div class="am-r"><span>Haemoglobin</span><b>13.2 <em>g/dL</em></b></div><div class="am-r"><span>Total WBC Count</span><b>7,400 <em>/cumm</em></b></div><div class="am-r hi"><span>Blood Sugar (F)</span><b>118 <em>mg/dL</em> ▲</b></div>
          <div class="am-f"><span>✓ Sent on WhatsApp</span><span>QR verified</span></div></div>
        <div class="auth-foot"><span>🖥️ Works on computer and mobile</span><span>🔒 Data saved securely online</span><span>🏥 Every lab's data kept separate</span></div>
      </aside>`;
    const pw = (id, ac) => `<div class="pw"><input id="${id}" class="ico k" type="password" autocomplete="${ac}" required minlength="6"><button type="button" data-pw="${id}" aria-label="Show password">Show</button></div>`;
    const demo = loginMode === "demo";
    if (S.app.signupOn === false && (loginMode === "signup" || loginMode === "demo")) loginMode = "login";
    if (loginMode === "signup" || loginMode === "demo") return `<div class="auth-wrap">${brand}<section class="auth-side"><div class="auth-card">
        ${demo ? `<div class="demo-tag">FREE DEMO · ${TRIAL_DAYS} DAYS</div><h1>Start your free demo</h1><div class="sub">Create your lab account. All features are free for ${TRIAL_DAYS} days, then choose a plan.</div>` : `<h1>Create your lab account</h1><div class="sub">After signing up, start the free demo or enter your activation code.</div>`}
        <form class="form" id="signForm">
          <label for="sg_lab">Lab name<input id="sg_lab" required placeholder="e.g. Lakshmi Pathology Centre"></label>
          <div class="row">
            <label for="sg_mobile">Mobile<input id="sg_mobile" type="tel" inputmode="numeric" pattern="[0-9]{10}" title="10 digit mobile number" required placeholder="10 digit number"></label>
            <label for="sg_email">Email<input id="sg_email" type="email" autocomplete="username" required placeholder="you@example.com"></label>
          </div>
          <label for="sg_pass">Password (8+ characters, letters and numbers)${pw("sg_pass", "new-password")}</label>
          <div class="row">
            <label for="sg_owner">Owner name (optional)<input id="sg_owner" autocomplete="name"></label>
            <label for="sg_uid">User ID (optional)<input id="sg_uid" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="e.g. lakshmilab"></label>
          </div>
          <input id="hp_site" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">
          <div style="text-align:right;margin:-4px 0 0"><a href="#" id="sg_refT" style="font-size:12.5px;font-weight:600">+ Referral code</a></div>
          <label for="sg_ref" id="sg_refW" hidden>Agent mobile / referral code<input id="sg_ref" maxlength="20" autocomplete="off" placeholder="Only if an agent told you about us"></label>
          <label for="sg_agree" style="flex-direction:row;align-items:flex-start;gap:8px;font-size:13px;font-weight:400"><input id="sg_agree" type="checkbox" required style="margin-top:3px"><span>I accept the <a href="terms.html" target="_blank" rel="noopener">Terms</a>, <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="dpa.html" target="_blank" rel="noopener">Data Processing Agreement</a>. I understand my lab is responsible for patient data and for the correctness of reports.</span></label>
          <button class="btn wide" type="submit" id="sg_btn">${demo ? "Start free demo" : "Create account"}</button>
        </form>
        <div class="auth-alt">Already have an account? <a href="#" id="toLogin">Log in</a></div>${help}
        <div class="auth-help legal">By creating an account you agree to our <a href="terms.html" target="_blank" rel="noopener">Terms</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>. See also <a href="refund.html" target="_blank" rel="noopener">Refund Policy</a> and <a href="dpa.html" target="_blank" rel="noopener">Data Agreement</a>.</div>
      </div></section></div>`;
    return `<div class="auth-wrap">${brand}<section class="auth-side"><div class="auth-card">
        <div class="auth-badge">🔒 Secure login</div><h1>Welcome back</h1><div class="sub">Log in to your lab account</div>
        <form class="form" id="loginForm">
          <label for="lg_email">User ID or Email<input id="lg_email" class="ico u" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="User ID (e.g. lakshmilab) or email"></label>
          <label for="lg_pass">Password${pw("lg_pass", "current-password")}</label>
          <div class="auth-row"><span></span><a href="#" id="lg_reset">Forgot password?</a></div>
          <button class="btn wide" type="submit" id="lg_btn">Log in</button>
        </form>
        <div class="auth-or"><span>or</span></div>
        ${S.app.demoOn === false || S.app.signupOn === false ? "" : `<button class="btn demo wide" type="button" id="toDemo"><b>Start 3-day free demo</b><small>No payment needed. Try every feature for ${TRIAL_DAYS} days.</small></button>`}
        ${(() => { let pl = []; try { pl = appPlans(); } catch (e) {} if (!pl.length) return ""; const m = Math.min(...pl.map(p => p.price / (p.days / 30))); return `<p class="small muted" style="text-align:center;margin:12px 0 0">Plans start at just <b>₹${Math.round(m)}/month</b> after the demo</p>`; })()}
        ${S.app.signupOn === false ? `<div class="auth-alt">New accounts are closed right now. Please call the software provider.</div>` : `<div class="auth-alt">New lab? <a href="#" id="toSignup">Create an account</a></div>`}${help}
        <div class="auth-help legal"><a href="home.html">About</a> · <a href="privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="terms.html" target="_blank" rel="noopener">Terms</a> · <a href="refund.html" target="_blank" rel="noopener">Refund</a> · <a href="dpa.html" target="_blank" rel="noopener">Data Agreement</a></div>
      </div></section></div>`;
  },
  bind() {
    const authErr = err => {
      const c = err && err.code || "";
      if (c.includes("email-already-in-use")) return "An account with this email already exists. Log in instead.";
      if (c.includes("weak-password")) return "Password must be at least 6 characters.";
      if (c.includes("invalid-email")) return "This email address is not valid.";
      if (c.includes("operation-not-allowed") || c.includes("admin-restricted")) return "New sign-ups are turned off. The software owner must enable sign-up in Firebase.";
      if (c.includes("invalid") || c.includes("wrong-password") || c.includes("user-not-found")) return "Email or password is wrong.";
      if (c.includes("too-many")) return "Too many tries. Wait a few minutes.";
      if (c.includes("network")) return "No internet connection.";
      return "Failed: " + (err.message || c);
    };
    $$("[data-pw]").forEach(b => b.onclick = () => { const i = $("#" + b.dataset.pw); const show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-label", show ? "Hide password" : "Show password"); });
    if (loginMode === "signup" || loginMode === "demo") {
      $("#toLogin").onclick = e => { e.preventDefault(); loginMode = "login"; render(); };
      if ($("#sg_refT")) $("#sg_refT").onclick = e => { e.preventDefault(); const w = $("#sg_refW"); w.hidden = !w.hidden; $("#sg_refT").textContent = w.hidden ? "+ Referral code" : "– Referral code"; if (!w.hidden) $("#sg_ref").focus(); };
      $("#signForm").onsubmit = async e => {
        e.preventDefault();
        if ($("#hp_site") && $("#hp_site").value) return;                       // a robot filled the hidden field
        { const sf = JSON.parse(localStorage.getItem("signupTries") || "[]").filter(t => Date.now() - t < 3600000); if (sf.length >= 4) { toast("Too many sign-ups from this device. Try again after some time.", "err"); return; } sf.push(Date.now()); localStorage.setItem("signupTries", JSON.stringify(sf)); }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("#sg_email").value.trim())) { toast("Enter a correct email address.", "err"); return; }
        if (badMobile($("#sg_mobile").value, true)) { toast("Mobile number must be exactly 10 digits.", "err"); return; }
        const pw0 = $("#sg_pass").value;
        if (pw0.length < 8 || !/[A-Za-z]/.test(pw0) || !/\d/.test(pw0)) { toast("Password must be at least 8 characters with letters and numbers.", "err"); return; }
        $("#sg_btn").disabled = true;
        const prof = { labName: $("#sg_lab").value.trim(), ownerName: $("#sg_owner").value.trim(), mobile: $("#sg_mobile").value.trim(), email: $("#sg_email").value.trim().toLowerCase() };
        { const rf = ($("#sg_ref") ? $("#sg_ref").value : "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20); if (rf) prof.agentRef = rf; }
        const wantUid = cleanUid($("#sg_uid") ? $("#sg_uid").value : "");
        if (wantUid) {
          if (!okUid(wantUid)) { $("#sg_btn").disabled = false; toast("User ID: 4 to 20 letters, numbers, dot or underscore.", "err"); return; }
          try { if ((await S.db.doc("usernames/" + wantUid).get()).exists) { $("#sg_btn").disabled = false; toast("This User ID is taken. Choose another.", "err"); return; } } catch (e) {}
        }
        try {
          const cred = await firebase.auth().createUserWithEmailAndPassword(prof.email, $("#sg_pass").value);
          if (wantUid) { try { await S.db.doc("usernames/" + wantUid).set({ uid: cred.user.uid, email: prof.email }); prof.loginId = wantUid; } catch (e) { setTimeout(() => toast("This User ID was just taken by someone else. Your account is ready. Log in with your email and set a new User ID in Settings.", "err"), 1500); } }
          await S.db.doc("users/" + cred.user.uid).set({ ...prof, consent: { terms: true, privacy: true, dpa: true, version: "2026-12" }, consentAt: firebase.firestore.FieldValue.serverTimestamp(), createdAt: firebase.firestore.FieldValue.serverTimestamp() });
          try { cred.user.sendEmailVerification(); } catch (e) {}
          loginMode = "login";   // the 3-day demo starts automatically for a new account (see the plan listener)
        } catch (err) { $("#sg_btn").disabled = false; toast(authErr(err), "err"); }
      };
      return;
    }
    $("#toSignup") && ($("#toSignup").onclick = e => { e.preventDefault(); loginMode = "signup"; render(); });
    $("#toDemo") && ($("#toDemo").onclick = () => { loginMode = "demo"; render(); });
    $("#loginForm").onsubmit = async e => {
      e.preventDefault();
      const lk = JSON.parse(localStorage.getItem("loginFail") || "{}");
      if (lk.until && Date.now() < lk.until) { toast("Too many wrong tries. Wait " + Math.ceil((lk.until - Date.now()) / 60000) + " minute(s) and try again.", "err"); return; }
      $("#lg_btn").disabled = true;
      try { const em = await emailForLogin($("#lg_email").value); if (!em) { const e0 = new Error("x"); e0.code = "auth/invalid-credential"; throw e0; } await firebase.auth().signInWithEmailAndPassword(em, $("#lg_pass").value); localStorage.removeItem("loginFail"); }
      catch (err) {
        $("#lg_btn").disabled = false;
        if (/wrong-password|invalid-credential|user-not-found|invalid-login/.test(err.code || "")) { const f = JSON.parse(localStorage.getItem("loginFail") || "{}"); f.n = (f.n || 0) + 1; if (f.n >= 5) { f.until = Date.now() + 5 * 60000; f.n = 0; } localStorage.setItem("loginFail", JSON.stringify(f)); }
        toast(authErr(err), "err");
      }
    };
    $("#lg_reset").onclick = async e => {
      e.preventDefault();
      const em = await emailForLogin($("#lg_email").value); if (!em) { toast("Type your User ID or email first.", "err"); return; }
      try { await firebase.auth().sendPasswordResetEmail(em); toast("Password reset email sent to " + em); } catch (err) { toast("Could not send reset email: " + (err.message || err.code), "err"); }
    };
  }
};

/* ---------------- free demo & online subscription ---------------- */
const TRIAL_DAYS = 3;
const isTrial = () => !!(S.license && S.license.trial);
async function seedTests() {
  if (S.tests.length || !(window.DEFAULT_TESTS || []).length) return;
  try { const tb = S.db.batch(); window.DEFAULT_TESTS.forEach(t => { const { id, ...rest } = t; tb.set(S.db.doc(lp("tests/" + id)), rest); }); await tb.commit(); } catch (e) {}
}
// One free demo per account: the rules allow creating a trial licence only when the account never had one.
async function startTrial(user) {
  user = user || S.user;
  const until = Date.now() + TRIAL_DAYS * DAY - 6 * 3600000;   // a few hours of margin for a wrong phone/PC clock
  await S.db.doc("licenses/" + user.uid).set({ trial: true, days: TRIAL_DAYS, email: user.email, validUntil: firebase.firestore.Timestamp.fromMillis(until), activatedAt: firebase.firestore.FieldValue.serverTimestamp() });
  setTimeout(seedTests, 1500);
  location.hash = S.lab.name ? "dashboard" : "settings";
  successPop({ title: "Your free demo has started 🎉", msg: `Use every feature free for ${TRIAL_DAYS} days (till ${fmtDate(new Date(until).toISOString())}). First fill in your lab name, address and logo in Lab Settings.`, actions: [{ label: "Fill lab details", primary: true, fn: () => { location.hash = "settings"; } }, { label: "Go to dashboard", fn: () => { location.hash = "dashboard"; } }] });
}
let couponIn = "";
const couponOf = () => { const c = String(couponIn || "").trim().toUpperCase(); if (!c) return null; return (Array.isArray(S.app.coupons) ? S.app.coupons : []).find(k => k.code === c && !k.off && (!k.until || Date.parse(k.until + "T23:59:59") >= nowMs())) || null; };
const planPrice = p => { if (typeof payLinkOk === "function" && payLinkOk(p.payLink)) return Math.max(1, Math.round(+p.price)); const c = couponOf(); let v = +p.price; if (c) v = c.type === "flat" ? v - (+c.value || 0) : v - v * (+c.value || 0) / 100; return Math.max(1, Math.round(v)); };
// A lab that already has a paid plan sees the Renewal plans; a new lab (or one on the free demo) sees the Activation plans. A new lab sees only Activation plans. A paid lab whose Renewal list is empty falls back to the Activation plans.
const renewBase = () => { const e = S.license ? tsMs(S.license.validUntil) : 0; return e > Date.now() ? e : Date.now(); };
function renewNote() {
  const e = S.license ? tsMs(S.license.validUntil) : 0, left = Math.ceil((e - Date.now()) / DAY);
  return e > Date.now()
    ? `<div class="paynote" style="background:#eef6ff;color:#1e4e8c;border-color:#c5dcf5">Your current plan is valid till <b>${esc(fmtDate(new Date(e).toISOString()))}</b> (${left} day${left === 1 ? "" : "s"} left). <b>When you renew, the new plan's days are added after your remaining days.</b> You lose nothing.</div>`
    : `<div class="paynote" style="background:#fff7e6;color:#7a4300;border-color:#f6d39a">Your plan ended on <b>${esc(fmtDate(new Date(e || Date.now()).toISOString()))}</b>. The renewed plan starts from the day you pay.</div>`;
}
const isRenewing = () => !!S.license && !isTrial() && !S.isAdmin;
// Renewal (cheaper) plans are only for labs that have taken the 1-year plan once. 3 or 6 month labs keep seeing the normal plans until they take 1 year.
const yearDone = () => !!((S.license && (S.license.yearTaken || (!S.license.trial && +S.license.days >= 360))) || (S.profile && S.profile.yearTaken));
const renewMode = () => isRenewing() && yearDone();
// Remember it on the lab's own record, so it stays true even after a later short renewal changes the plan days.
function yearSync() {
  try {
    if (!S.user || S.isStaff || S.isAdmin || !S.license || S.license.trial || +S.license.days < 360 || (S.profile && S.profile.yearTaken) || S._yrSync || !S.profile || !S.profile.email) return;
    S._yrSync = true; S.db.doc("users/" + S.user.uid).set({ yearTaken: true }, { merge: true }).catch(() => { S._yrSync = false; });
  } catch (e) {}
}
const appPlans = () => { const all = (Array.isArray(S.app.plans) ? S.app.plans : []).filter(p => +p.days > 0 && +p.price > 0), want = renewMode() ? "renew" : "new", mine = all.filter(p => (p.kind === "renew" ? "renew" : "new") === want); return (mine.length || !renewMode() ? mine : all).sort((a, b) => a.days - b.days); };
const payLinkOk = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || "").trim());
const anyPayLink = () => appPlans().some(p => payLinkOk(p.payLink));
// Cashfree Payment Link: the lab opens the plan's payment page, pays, then confirms here. The admin checks it in the Cashfree dashboard and activates the plan.
function payRefBox(plan) {
  return new Promise(res => {
    const m = $("#modal"), amt = planPrice(plan);
    m.innerHTML = `<div class="mback"><div class="mbox pop" role="dialog" aria-modal="true" aria-labelledby="mTitle"><h3 id="mTitle">Pay ₹${esc(amt)} · ${esc(planLabel(+plan.days))} plan</h3>
      <p><b>Step 1.</b> Open the secure Cashfree page and pay by UPI, card or net banking. In the form, type this in the <b>Lab login email</b> field: <b>${esc(S.user.email || "")}</b>. Then your plan starts automatically.</p>
      <div class="pact" style="justify-content:flex-start"><a class="btn" id="pr_open" href="${esc(String(plan.payLink).trim())}" target="_blank" rel="noopener noreferrer">Open payment page ↗</a></div>
      <p style="margin-top:14px"><b>Step 2.</b> After paying, type the Cashfree Order ID / UPI reference (UTR) from your payment message, then press "I have paid".</p>
      <label for="pr_ref">Payment reference (Order ID / UTR)<input id="pr_ref" autocomplete="off" placeholder="e.g. 4123456789"></label>
      <div class="pact"><button class="btn ghost" id="pr_no" type="button">Close</button><button class="btn" id="pr_ok" type="button">I have paid</button></div></div></div>`;
    const done = v => { m.innerHTML = ""; res(v); };
    $("#pr_no").onclick = () => done(null);
    $("#pr_ok").onclick = () => { const r = $("#pr_ref").value.trim(); if (r.length < 4) { toast("Enter the Order ID or UPI reference of your payment.", "err"); $("#pr_ref").focus(); return; } done(r.slice(0, 60)); };
  });
}
async function payPlan(plan, btn) {
  if (!payLinkOk(plan.payLink)) { toast("Online payment is not set up for this plan. Please call " + (S.app.supportPhone || "the software provider") + " for an activation code.", "warn"); return; }
  const ref = await payRefBox(plan); if (!ref) return;
  const recent = (S.payments || []).find(x => x.auto && x.status === "approved" && +x.days === +plan.days && Date.now() - (tsMs(x.createdAt) || 0) < 12 * 3600 * 1000);
  if (recent) { successPop({ title: "Your plan is already active ✓", msg: "We received your payment and started the " + planLabel(+plan.days) + " plan automatically. You do not need to do anything more.", actions: [{ label: "OK", primary: true }] }); return; }
  if (btn) btn.disabled = true;
  const pr = S.profile || {}, pid = "CF" + newToken().slice(0, 10).toUpperCase();
  try {
    await S.db.doc("payments/" + pid).set({ uid: S.user.uid, email: S.user.email, labName: pr.labName || S.lab.name || "", mobile: pr.mobile || "", days: +plan.days, amount: +plan.price, listPrice: +plan.price, coupon: "", paymentId: pid, ref, provider: "cashfree", status: "pending", createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    successPop({ title: "Payment noted ✓", msg: `We have noted your ₹${plan.price} payment for the ${planLabel(+plan.days)} plan.\nReference: ${ref}\n\nYour plan will be activated after we confirm it in Cashfree (usually within a few hours).`, actions: [{ label: "OK", primary: true }] });
  } catch (e) { toast(errMsg(e), "err"); }
  if (btn) btn.disabled = false;
}

/* ---------------- plan & activation ---------------- */
views.activate = {
  html() {
    const st0 = S.isAdmin ? "admin" : S.licState, st = isTrial() && st0 === "active" ? "trial" : isTrial() && st0 === "expired" ? "trialEnded" : st0;
    const plans = appPlans(), canPay = anyPayLink();
    const best = plans.find(p => p.popular) || (plans.length > 1 ? plans.reduce((a, p) => (p.price / p.days < a.price / a.days ? p : a), plans[0]) : null);
    const pend = (S.payments || []).filter(p => p.status === "pending");
    const planHtml = st === "admin" || st === "suspended" || st === "loading" ? "" : `
      <section class="card" style="max-width:860px;margin-top:16px"><h2>${renewMode() ? "Renew your plan" : st === "trial" || st === "trialEnded" || st === "none" ? "Activate your plan" : "Choose a plan"}</h2>
        ${isRenewing() ? renewNote() : ""}
        ${!yearDone() ? `<div class="paynote" style="background:#eefaf3;color:#14683a;border-color:#bfe5cf">⭐ <b>Tip:</b> After you take the <b>1 year plan</b>, your next plans will be cheaper <b>Renewal plans</b>. To get the best discount, take the 1 year plan.</div>` : ""}
        ${pend.length ? `<div class="paynote">✓ Payment of ₹${esc(pend[0].amount)} noted (ref ${esc(pend[0].ref || pend[0].paymentId)}). Your plan will be activated once we confirm it.</div>` : ""}
        ${plans.length && !canPay && (S.app.coupons || []).length ? `<div class="row" style="align-items:flex-end;margin:4px 0 12px"><label for="cp_in" style="max-width:260px">Have a coupon code?<input id="cp_in" value="${esc(couponIn)}" placeholder="e.g. FIRST500" autocomplete="off" style="text-transform:uppercase"></label><button class="btn ghost sm" id="cp_apply" type="button" style="margin-bottom:2px">Apply</button>${couponOf() ? `<span class="small" style="color:var(--ok);margin-bottom:8px">✓ Coupon ${esc(couponOf().code)} applied</span>` : ""}</div>` : ""}
        ${plans.length ? `<div class="plangrid">${plans.map((p, i) => { const off = +p.mrp > +p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0; return `<div class="plancard${p === best ? " best" : ""}">${p === best ? `<span class="ptag">${p.popular ? "Most popular" : "Best value"}</span>` : ""}
            <div class="pname">${esc(p.name || planLabel(+p.days))}</div><div class="pprice">₹${esc(planPrice(p))}${couponOf() ? ` <s>₹${esc(p.price)}</s>` : off ? ` <s>₹${esc(p.mrp)}</s>` : ""}</div>${isRenewing() ? `<div class="pnote" style="font-weight:600">New end date: ${esc(fmtDate(new Date(renewBase() + (+p.days) * DAY).toISOString()))}</div>` : ""}<div class="pper">₹${Math.round(planPrice(p) / (p.days / 30))} / month · ${esc(planLabel(+p.days))}${off ? ` · <b class="poff">${off}% off</b>` : ""}</div>${p.note ? `<div class="pnote">${esc(p.note)}</div>` : ""}
            <button class="btn wide" type="button" data-pay="${i}">${payLinkOk(p.payLink) ? "Subscribe & pay" : "Buy this plan"}</button></div>`; }).join("")}</div>
          <p class="small muted" style="margin:10px 0 0">${canPay ? "Pay safely by UPI, card or net banking (Cashfree). After paying, press \"I have paid\". Paid days are added to your current plan." : `To buy, call <b>${esc(S.app.supportPhone || "the software provider")}</b> and enter the activation code you receive below.`}</p>`
        : `<p class="small muted" style="margin:0">To buy a plan, call <b>${esc(S.app.supportPhone || "the software provider")}</b>${S.app.priceText ? " (" + esc(S.app.priceText) + ")" : ""}. Then enter the activation code below.</p>`}
      </section>`;
    const myPay = (S.payments || []).filter(p => p.paymentId);
    const payHist = myPay.length ? `<section class="card" style="max-width:860px;margin-top:16px"><h2>My payments &amp; invoices</h2><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Plan</th><th class="num">Amount</th><th>Payment ID</th><th>Status</th><th></th></tr></thead><tbody>${myPay.map((p, i) => `<tr><td>${esc(fmtDate(new Date(tsMs(p.createdAt) || Date.now()).toISOString()))}</td><td>${esc(planLabel(+p.days || 0))}${p.coupon ? ` <span class="small muted">(coupon ${esc(p.coupon)})</span>` : ""}</td><td class="num">₹${esc(p.amount)}</td><td class="small">${esc(p.paymentId)}</td><td>${p.status === "pending" ? "Activating" : "Paid"}</td><td><button class="btn ghost sm" data-inv="${i}" type="button">Print invoice</button></td></tr>`).join("")}</tbody></table></div></section>` : "";
    const end = licEnd();
    const daysLeft = end ? Math.ceil((new Date(end) - Date.now()) / DAY) : 0;
    const status = {
      admin: `<span class="pill completed">Owner account</span><p>You are the software owner. Your lab always stays active.</p>`,
      loading: `<p class="muted">Checking your plan…</p>`,
      trial: `<span class="pill pending">Free demo</span><p>Your free demo is valid till <b>${esc(fmtDate(end))}</b> (${daysLeft} day${daysLeft === 1 ? "" : "s"} left). Choose a plan below so your lab keeps working after the demo; the paid days are added after the demo ends.</p>`,
      trialEnded: `<span class="pill due">Demo ended</span><h2 style="margin:10px 0 4px">Your ${TRIAL_DAYS}-day free demo has ended</h2><p>The demo ended on <b>${esc(fmtDate(end))}</b>. To keep using the software, <b>subscribe to a plan below</b>. Your patients, reports and settings are safe and will be there as soon as you subscribe.</p>`,
      none: `<span class="pill pending">Not activated</span><p>Start the ${TRIAL_DAYS}-day free demo, buy a plan, or enter the activation code you received from your software provider to start using the software.${S.app.supportPhone ? " Don't have a code? Call <b>" + esc(S.app.supportPhone) + "</b>" + (S.app.priceText ? " (" + esc(S.app.priceText) + ")" : "") + "." : ""}</p>`,
      active: `<span class="pill completed">Active</span><p>Your plan is valid till <b>${esc(fmtDate(end))}</b> (${daysLeft} day${daysLeft === 1 ? "" : "s"} left). To renew early, enter a new code; the days are added to your current plan.</p>`,
      expired: `<span class="pill due">Expired</span><p>Your plan ended on <b>${esc(fmtDate(end))}</b>. Enter a new activation code to continue adding patients.</p>`,
      suspended: `<span class="pill due">Paused</span><p>This account has been paused by the software provider. Please contact them.</p>`
    }[st] || "";
    return `<div class="top"><div><h1>Plan &amp; Activation</h1><div class="sub">${esc(S.profile.labName || S.lab.name || "")} ${S.user ? "· " + esc(S.user.email) : ""}</div></div></div>
      <section class="card form" style="max-width:560px">
        ${status}
        ${st === "none" ? `<div class="actions"><button class="btn" id="ac_trial" type="button">🎁 Start ${TRIAL_DAYS}-day free demo</button></div><div class="small muted">Already bought a plan? Enter your activation code:</div>` : ""}
        ${st === "admin" || st === "suspended" ? "" : `
        <label for="ac_code">Activation code<input id="ac_code" placeholder="LAB-XXXX-XXXX" autocomplete="off" style="font-family:var(--font-num);text-transform:uppercase;letter-spacing:.05em"></label>
        <div><button class="btn ${st === "none" ? "ghost" : ""}" id="ac_btn" type="button">Activate</button></div>`}
      </section>${planHtml}${payHist}`;
  },
  bind() {
    $$("[data-inv]").forEach(b => b.onclick = () => {
      const p = (S.payments || []).filter(x => x.paymentId)[+b.dataset.inv]; if (!p) return;
      const A = S.app || {}, biz = A.bizName || A.appName || "PathoSathi", no = "INV-" + String(p.paymentId).slice(-8).toUpperCase();
      const w = window.open("", "_blank"); if (!w) { toast("Allow pop-ups to print the invoice.", "warn"); return; }
      w.document.write(`<!doctype html><meta charset="utf-8"><title>${esc(no)}</title><style>body{font:14px Arial;margin:30px;color:#111}table{width:100%;border-collapse:collapse;margin-top:20px}td,th{border:1px solid #bbb;padding:8px;text-align:left}.r{text-align:right}</style><div style="display:flex;justify-content:space-between"><div><h2 style="margin:0">${esc(biz)}</h2><small>${esc(A.bizAddress || "")}<br>${esc([A.supportPhone, A.supportEmail].filter(Boolean).join(" · "))}${A.gstin ? "<br>GSTIN: " + esc(A.gstin) : ""}</small></div><div class="r"><b>INVOICE</b><br>${esc(no)}<br><small>Date: ${esc(fmtDate(new Date(tsMs(p.createdAt) || Date.now()).toISOString()))}</small></div></div><p>Billed to: <b>${esc(p.labName || S.profile.labName || "")}</b><br>${esc(p.email || "")}</p><table><tr><th>Description</th><th class="r">Amount</th></tr><tr><td>${esc(S.app.appName || "PathoSathi")} software plan, ${esc(planLabel(+p.days || 0))}${p.coupon ? " (coupon " + esc(p.coupon) + ")" : ""}</td><td class="r">₹${esc(p.amount)}</td></tr><tr><th>Total paid</th><th class="r">₹${esc(p.amount)}</th></tr></table><p><small>Payment ID: ${esc(p.paymentId)}. Computer generated invoice.</small></p><script>onload=function(){print()}<\/script>`);
      w.document.close();
    });
    $("#cp_apply") && ($("#cp_apply").onclick = () => { couponIn = $("#cp_in").value.trim().toUpperCase(); if (couponIn && !couponOf()) { toast("This coupon is not valid or has expired.", "err"); couponIn = ""; } else if (couponIn) toast("Coupon applied. Prices below are updated."); render(); });
    $$("[data-pay]").forEach(x => x.onclick = () => { const p = appPlans()[+x.dataset.pay]; if (!payLinkOk(p.payLink)) { const sup = supWa(); if (sup) window.open("https://wa.me/91" + String(sup).replace(/\D/g, "").slice(-10) + "?text=" + encodeURIComponent(supportMsg("Plan purchase request", "*Plan wanted:* " + planLabel(+p.days) + " (Rs " + planPrice(p) + ")" + (couponOf() ? "\n*Coupon:* " + couponOf().code : "") + "\nPlease share the payment link or details.")), "_blank"); else toast("Please contact the software provider to buy a plan.", "warn"); return; } payPlan(p, x); });
    $("#ac_trial") && ($("#ac_trial").onclick = async () => {
      $("#ac_trial").disabled = true;
      try { await startTrial(); }
      catch (e) {
        $("#ac_trial").disabled = false;
        // Maybe the demo was already started and only the screen is behind: read the plan again.
        try { const l = await S.db.doc("licenses/" + S.user.uid).get({ source: "server" }); if (l.exists) { S.license = l.data(); S.licState = licStateOf(S.license); render(); toast(S.licState === "active" ? "Your plan is active." : "This account already used its free demo.", S.licState === "active" ? "ok" : "warn"); return; } } catch (e2) {}
        toast("The demo could not start (" + (e.code || e.message || "error") + "). Please send a screenshot of this message to the software provider.", "err");
      }
    });
    const b = $("#ac_btn"); if (!b) return;
    $("#ac_code").addEventListener("input", () => dirty = true);
    $("#ac_code").onkeydown = e => { if (e.key === "Enter") b.click(); };
    b.onclick = async () => {
      const code = $("#ac_code").value.trim().toUpperCase().replace(/\s+/g, "");
      if (!/^[A-Z0-9-]{6,40}$/.test(code)) { toast("Enter the activation code exactly as you received it.", "err"); return; }
      b.disabled = true;
      try {
        const cref = S.db.doc("codes/" + code);
        const cs = await cref.get();
        if (!cs.exists) throw { msg: "This activation code is not valid. Check it and try again." };
        const cd = cs.data();
        if (cd.used) throw { msg: "This code has already been used." };
        const days = cd.days, now = Date.now();
        const cur = S.license && !S.license.suspended && tsMs(S.license.validUntil) > now ? tsMs(S.license.validUntil) : 0;
        const until = cur ? cur + days * DAY - 60000 : now + days * DAY - 12 * 3600000;
        const batch = S.db.batch();
        batch.set(S.db.doc("licenses/" + S.user.uid), { code, days, email: S.user.email, validUntil: firebase.firestore.Timestamp.fromMillis(until), activatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        batch.update(cref, { used: true, usedBy: S.user.uid, usedEmail: S.user.email, usedAt: firebase.firestore.FieldValue.serverTimestamp() });
        await batch.commit();
        dirty = false;
        successPop({ title: "Plan activated 🎉", msg: "Your lab is active till " + fmtDate(new Date(until).toISOString()) + ". Thank you!", actions: [{ label: "Go to dashboard", primary: true, fn: () => { location.hash = "dashboard"; } }] });
        await seedTests();
        location.hash = S.lab.name ? "dashboard" : "settings";
      } catch (e) {
        b.disabled = false;
        toast(e.msg || (e.code === "permission-denied" ? "This code could not be used. It may be used already or your account is paused." : errMsg(e)), "err");
      }
    };
  }
};

/* ---------------- init ---------------- */
render();
setInterval(() => { if (!S.user || !S.license) return; const st = licStateOf(S.license); if (st !== S.licState) { S.licState = st; if (!dirty) render(); else renderBanner(); } }, 60000);
(function init() {
  const cfg = window.FIREBASE_CONFIG;
  if (!window.firebase || !cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("PASTE") >= 0) { S.status = "noconfig"; render(); return; }
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), db = firebase.firestore();
  S.db = db;
  // Keep a copy of the lab's data on this device so the website opens and works without internet.
  // Some networks / antivirus block Firestore's streaming connection; this lets it fall back to a slower but working method.
  try { db.settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) {}
  try { db.enablePersistence({ synchronizeTabs: false }).catch(() => {}); } catch (e) {}
  if (PUB) { db.doc("reports/" + PUB_ID).get().then(s => { PUB = s.exists ? { status: "ok", data: s.data() } : { status: "missing" }; if (PUB.data && PUB.data.lab) { const l = PUB.data.lab; l.logo = safeImg(l.logo); l.sigPath = safeImg(l.sigPath); l.sigTech = safeImg(l.sigTech); l.lhImg = safeImg(l.lhImg); } render(); }).catch(() => { PUB = { status: "missing" }; render(); }); return; }
  const admins = (window.ADMIN_EMAILS || []).map(e => String(e).toLowerCase());
  db.doc("app/settings").onSnapshot(s => { S.app = s.exists ? s.data() : {}; applyTheme(); applyBrand(); if (!dirty) render(); }, () => {});
  $("#logoutBtn").onclick = async () => { if (dirty && !(await confirmBox("You have unsaved changes. Log out anyway?", "Log out"))) return; dirty = false; await secureLogout(); };
  // No automatic logout: a lab stays logged in on its own computer until the owner presses Log out.
  let unsubs = [], timer = null;
  auth.onAuthStateChanged(async user => {
    unsubs.forEach(u => u()); unsubs = []; clearTimeout(timer);
    S.labUid = null; S.isStaff = false; S.staffRole = ""; S.staffLab = "";
    S.user = user; S.cases = []; S.tests = []; S.packages = []; S.doctors = []; S.expenses = []; S.items = []; S.stockin = []; S.stocklog = []; S.lab = {}; S.got = { cases: false, tests: false, lab: false };
    S.license = null; S.licState = "loading"; S.profile = {};
    S.isAdmin = !!(user && admins.includes(String(user.email || "").toLowerCase()));
    try { if (user) localStorage.setItem("ps_in", "1"); else localStorage.removeItem("ps_in"); } catch (e) { }   // remembers "someone is logged in" so a refresh can show the right page at once
    if (!user) { S.status = "login"; render(); return; }
    if (S.isAdmin) { S.isAdmin = false; S.user = null; S.status = "login"; try { await auth.signOut(); } catch (e) {} toast("This is the owner account. Please log in on the admin panel (admin page). Lab owners use this website.", "err"); render(); return; }
    { let w = ""; try { w = localStorage.getItem("ps_wipe") || ""; } catch (e) { }
      if (w) { try { localStorage.removeItem("ps_wipe"); } catch (e) { }
        if (w !== user.uid) { S.status = "loading"; render(); try { await db.terminate(); await db.clearPersistence(); } catch (e) { } location.reload(); return; } } }   // another lab logs in on this computer: clear the previous lab's saved copy first
    S.status = "loading"; render();
    // Staff members log in with their own account and work inside the lab owner's data.
    if (!S.isAdmin && user.email) {
      const stKey = "staffmap:" + user.uid;
      try {
        if (navigator.onLine === false) { const m = JSON.parse(localStorage.getItem(stKey) || "null"); if (m && m.ownerUid) { S.labUid = m.ownerUid; S.isStaff = true; S.staffRole = m.role || "staff"; S.staffLab = m.labName || ""; } throw new Error("offline"); }
        const em = user.email.toLowerCase(), lk = await db.doc("staffLinks/" + em).get();
        if (S.user !== user) return;
        // An account that has its own plan is a lab owner. It is never moved into another lab,
        // so nobody can pull an owner into their lab by adding that owner's email as "staff".
        let ownsLab = false; try { ownsLab = (await db.doc("licenses/" + user.uid).get()).exists; } catch (e) {}
        if (S.user !== user) return;
        if (!ownsLab && lk.exists && lk.data().ownerUid && lk.data().ownerUid !== user.uid) {
          if (!user.emailVerified) {
            try { await user.reload(); } catch (e) {}
            if (!auth.currentUser.emailVerified) { S.status = "verify"; staffVerifyScreen(user, lk.data().labName); return; }
            try { await auth.currentUser.getIdToken(true); } catch (e) {}
          }
          const sd = await db.doc("labs/" + lk.data().ownerUid + "/staff/" + em).get();
          if (S.user !== user) return;
          if (sd.exists) { S.labUid = lk.data().ownerUid; S.isStaff = true; S.staffRole = sd.data().role || "staff"; S.staffLab = lk.data().labName || ""; try { localStorage.setItem(stKey, JSON.stringify({ ownerUid: S.labUid, role: S.staffRole, labName: S.staffLab })); } catch (e) {} render(); }
        } else { try { localStorage.removeItem(stKey); } catch (e) {} }
      } catch (e) {}
    }
    timer = setTimeout(() => { if (S.status === "loading") { S.status = "slow"; renderBanner(); } }, 10000);
    const seen = {};
    const readyCheck = () => { if (S.got.cases && S.got.tests && S.got.lab && (S.status === "loading" || S.status === "slow")) { clearTimeout(timer); S.status = "ready"; renderBanner(); setTimeout(syncLabLH, 4000); } };
    // After 4 seconds, data already saved on this device is good enough to show (the server copy replaces it when it arrives).
    setTimeout(() => { if (seen.cases && seen.tests && seen.lab) { S.got.cases = S.got.tests = S.got.lab = true; readyCheck(); if (S.status === "ready") render(); } }, 4000);
    const settle = (k, snap) => { seen[k] = true; if (!snap.metadata.fromCache || navigator.onLine === false || snap.exists || snap.size > 0) S.got[k] = true;
      if (S.got.cases && S.got.tests && S.got.lab && (S.status === "loading" || S.status === "slow")) { clearTimeout(timer); S.status = "ready"; } };
    const fail = e => { clearTimeout(timer); S.status = e && e.code === "permission-denied" ? "denied" : "error"; render(); };
    // Plan listener. If it fails once (e.g. the login token is still settling right after sign-up),
    // try again instead of leaving the lab stuck on "Not activated".
    let licTries = 0, autoTrialTried = false;
    const watchLic = () => unsubs.push(db.doc("licenses/" + (S.labUid || user.uid)).onSnapshot(s => {
      licTries = 0;
      // A new lab account with no plan gets its 3-day free demo automatically (once per account).
      if (!s.exists && !s.metadata.fromCache && !S.isAdmin && !S.isStaff && !autoTrialTried && S.app.demoOn !== false) {
        autoTrialTried = true;
        startTrial(user).catch(e => toast("The free demo could not start (" + (e.code || e.message || "error") + "). Please send a screenshot of this message to the software provider.", "err"));
      }
      const wasT = isTrial(), wasEnd = S.license ? tsMs(S.license.validUntil) : 0;
      S.license = s.exists ? s.data() : null; yearSync();
      const was = S.licState; S.licState = licStateOf(S.license);
      if (was !== S.licState || wasT !== isTrial() || wasEnd !== (S.license ? tsMs(S.license.validUntil) : 0)) { if (!dirty) render(); else renderBanner(); }
    }, () => { if (S.user !== user) return; if (licTries++ < 5) { setTimeout(() => { if (S.user === user) watchLic(); }, 1500 * licTries); } else { S.licState = "none"; render(); } }));
    watchLic();
    S.payments = [];
    unsubs.push(db.collection("payments").where("uid", "==", user.uid).onSnapshot(s => { S.payments = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)); if (location.hash === "#activate" && !dirty) render(); }, () => {}));
    // Notifications from the software owner (bell at the top). Sent to this lab or to all labs.
    S.notifs = []; { const nA = {}, nB = {}, nTo = S.labUid || user.uid, build = () => { S.notifs = [...Object.values(nA), ...Object.values(nB)].sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)); bellUpdate(); };
      const on = (box, q) => unsubs.push(q.onSnapshot(sn => { Object.keys(box).forEach(k => delete box[k]); sn.docs.forEach(d => { box[d.id] = { ...d.data(), id: d.id }; }); build(); }, () => {}));
      if (!S.isAdmin) { on(nA, db.collection("notifications").where("to", "==", nTo)); on(nB, db.collection("notifications").where("to", "==", "all")); } }
    // Until the lab fills Lab Settings, use the name / mobile / email given at sign-up
    // (so reports, the online report and its "Call lab" button are never blank).
    let labRaw = {};
    const mergeLab = () => { const L = { ...labRaw }, p = S.profile || {}; if (!L.name) { const cb = !(S.got && S.got.lab) ? cachedBrand() : ""; if (cb) L.name = cb; else if (p.labName) L.name = p.labName; } else { try { localStorage.setItem(brandKey, S.user.uid + "|" + L.name); } catch (e) {} } if (!L.phone && p.mobile) L.phone = p.mobile; if (!L.email && p.email) L.email = p.email; S.lab = L; if (L.lhImg) lhFitCompute(L.lhImg); };
    unsubs.push(db.doc("users/" + user.uid).onSnapshot(s => { S.profile = s.exists ? s.data() : {}; mergeLab(); onData(); bellHeal(); emailSync(); ackCheck(); yearSync(); }, () => {}));
    unsubs.push(db.collection(lp("cases")).orderBy("createdAt", "desc").limit(LIVE_LIMIT).onSnapshot(s => { S.cases = s.docs.map(d => ({ ...d.data(), id: d.id })); settle("cases", s); onData(); }, fail));
    unsubs.push(db.collection(lp("tests")).onSnapshot(s => {
      S.tests = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => (a.category || "zz").localeCompare(b.category || "zz") || (a.name || "").localeCompare(b.name || ""));
      settle("tests", s); onData();
    }, fail));
    unsubs.push(db.collection(lp("packages")).onSnapshot(s => { S.packages = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.name.localeCompare(b.name)); onData(); }, () => {}));
    S.staff = [];
    if (!S.isStaff) unsubs.push(db.collection(lp("staff")).onSnapshot(s => { S.staff = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => String(a.name || a.email).localeCompare(String(b.name || b.email))); onData(); }, () => {}));
    unsubs.push(db.collection(lp("bookings")).onSnapshot(s => { S.bookings = s.docs.map(d => ({ ...d.data(), id: d.id })); onData(); }, () => {}));
    S.tickets = [];
    unsubs.push(db.collection("support").where("uid", "==", user.uid).onSnapshot(s => { S.tickets = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))); onData(); }, () => {}));
    unsubs.push(db.collection(lp("doctors")).onSnapshot(s => { S.doctors = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.name.localeCompare(b.name)); onData(); }, () => {}));
    unsubs.push(db.collection(lp("expenses")).orderBy("date", "desc").limit(500).onSnapshot(s => { S.expenses = s.docs.map(d => ({ ...d.data(), id: d.id })); onData(); }, () => {}));
    unsubs.push(db.collection(lp("items")).onSnapshot(s => { S.items = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((a, b) => a.name.localeCompare(b.name)); onData(); }, () => {}));
    unsubs.push(db.collection(lp("stockin")).orderBy("date", "desc").limit(300).onSnapshot(s => { S.stockin = s.docs.map(d => ({ ...d.data(), id: d.id })); onData(); }, () => {}));
    unsubs.push(db.collection(lp("stocklog")).orderBy("createdAt", "desc").limit(300).onSnapshot(s => { S.stocklog = s.docs.map(d => ({ ...d.data(), id: d.id })); onData(); }, () => {}));
    S.counter = null;
    unsubs.push(db.doc(lp("config/counter")).onSnapshot(s => { S.counter = s.exists ? s.data() : null; }, () => {}));
    unsubs.push(db.doc(lp("config/lab")).onSnapshot(s => { labRaw = s.exists ? s.data() : {}; mergeLab(); settle("lab", s); onData(); }, fail));
  });
})();
function applyTheme() {
  let v = "auto"; try { v = localStorage.getItem("theme") || "auto"; } catch (e) { }
  if (v === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", v);
  const b = document.getElementById("themeBtn"); if (b) { b.textContent = v === "dark" ? "🌙" : v === "light" ? "☀️" : "🌓"; b.title = "Theme: " + (v === "auto" ? "same as your device" : v) + " (tap to change)"; }
}
document.addEventListener("click", e => { const b = e.target && e.target.closest && e.target.closest("#themeBtn"); if (!b) return; let v = "auto"; try { v = localStorage.getItem("theme") || "auto"; } catch (x) { } const nx = v === "auto" ? "dark" : v === "dark" ? "light" : "auto"; try { localStorage.setItem("theme", nx); } catch (x) { } applyTheme(); toast("Theme: " + (nx === "auto" ? "same as device" : nx)); });
applyTheme();

// Title -> gender: Mrs., Ms., Miss set Female; Mr., Master set Male (works on New Patient and Edit forms).
document.addEventListener("change", e => {
  const t = e.target; if (!t || (t.id !== "r_title" && t.id !== "e_title")) return;
  const g = document.getElementById(t.id === "r_title" ? "r_gender" : "e_gender"); if (!g) return;
  const v = String(t.value || "").trim();
  const want = ["Mrs.", "Ms.", "Miss"].includes(v) ? "Female" : ["Mr.", "Master"].includes(v) ? "Male" : "";
  if (want && [...g.options].some(o => o.value === want || o.text === want)) g.value = want;
});
