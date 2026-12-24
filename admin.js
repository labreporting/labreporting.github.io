"use strict";
/* ============ Admin Console: sell and manage the lab software ============ */
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const DAY = 86400000;
const PAY_WORKER = "https://pathosaathi-payment.timesramkola.workers.dev";   // the Cloudflare Worker (do not rename it)
const tsMs = t => t ? (typeof t.toMillis === "function" ? t.toMillis() : +new Date(t)) : 0;
const fmtD = ms => ms ? new Date(ms).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const inr = n => "₹" + (Math.round(+n || 0)).toLocaleString("en-IN");
const planLabel = d => d % 365 === 0 ? (d / 365) + (d === 365 ? " year" : " years") : d % 30 === 0 ? (d / 30) + (d === 30 ? " month" : " months") : d + " days";
const labUrl = () => location.origin + location.pathname.replace(/admin\.html$/, "");
const phone91 = m => { const d = String(m || "").replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; };
const ymdIn = ms => { const d = new Date(ms); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };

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
function confirmBox(msg, ok = "Delete", opt = {}) {
  return new Promise(res => {
    const m = $("#modal"), danger = /delete|remove|log ?out|pause|discard/i.test(ok);
    const title = opt.title || (danger ? (/log ?out/i.test(ok) ? "Log out?" : "Are you sure?") : "Please confirm");
    m.innerHTML = `<div class="mback"><div class="mbox pop" role="alertdialog" aria-modal="true" aria-labelledby="mTitle"><div class="picon ${danger ? "err" : "info"}">${popIcon(danger ? "del" : "ask")}</div><h3 id="mTitle"></h3><p></p><div class="pact"><button class="btn ghost" data-a="0" id="mCancel" type="button">Cancel</button><button class="btn ${danger ? "danger solid" : ""}" data-a="1" id="mOk" type="button"></button></div></div></div>`;
    m.querySelector("h3").textContent = title; m.querySelector("p").textContent = msg; $("#mOk").textContent = ok;
    const done = v => { document.removeEventListener("keydown", key, true); const b = m.querySelector(".mback"); if (b) b.classList.add("out"); setTimeout(() => { m.innerHTML = ""; }, 180); m.onclick = null; res(v); };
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
function modal(html) { $("#modal").innerHTML = `<div class="mback"><div class="mbox" role="dialog" aria-modal="true">${html}</div></div>`; }
function closeModal() { $("#modal").innerHTML = ""; }
function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = new Uint32Array(8); crypto.getRandomValues(r);
  const s = Array.from(r, x => A[x % A.length]).join(""); return "LAB-" + s.slice(0, 4) + "-" + s.slice(4);
}
const salesList = () => [
  ...S.codes.filter(c => c.used).map(c => ({ at: tsMs(c.usedAt), amt: +c.price || 0, uid: c.usedBy || "", id: c.id, lab: c.usedEmail || "", plan: planLabel(+c.days || 0), via: "Code " + c.id })),
  ...(S.payments || []).filter(p => p.status === "approved").map(p => ({ at: tsMs(p.approvedAt || p.createdAt), amt: +p.amount || 0, uid: p.uid || "", id: p.id, lab: p.labName || p.email || "", plan: planLabel(+p.days || 0), via: "Online " + (p.paymentId || p.id) }))
].sort((a, b) => b.at - a.at);
function downloadCSV(name, rows) {
  const q = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const blob = new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
const errMsg = e => e && e.code === "permission-denied" ? "Permission denied. Check that your email is in isAdmin() in the Firestore rules." : "Failed: " + (e && (e.message || e.code) || "unknown error");

/* ---------------- state ---------------- */
const S = { db: null, user: null, status: "loading", codes: [], users: [], lic: {}, app: {}, fresh: [], dirty: false,
  codeQ: { f: "all", q: "" }, labQ: { f: "all", q: "" } };
const appName = () => S.app.appName || window.APP_NAME || "PathoSathi";
const safeImg = u => /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(String(u || "")) ? u : "";
const appLogo = () => safeImg(S.app.appLogo) || window.APP_LOGO || "";

function labsList() {
  const list = S.users.map(u => ({ ...u, lic: S.lic[u.id] || null }));
  Object.keys(S.lic).forEach(id => { if (!list.some(l => l.id === id)) list.push({ id, email: S.lic[id].email, lic: S.lic[id] }); });
  return list;
}
function stateOf(l) {
  const lic = l.lic; if (!lic) return "none";
  if (lic.suspended) return "paused";
  const left = tsMs(lic.validUntil) - Date.now();
  if (left <= 0) return lic.trial ? "trialEnded" : "expired";
  if (lic.trial) return "trial";
  return left <= 7 * DAY ? "expiring" : "active";
}
const ST = { trial: ["pending", "Free demo"], trialEnded: ["due", "Demo ended"], active: ["completed", "Active"], expiring: ["pending", "Expiring soon"], expired: ["due", "Expired"], paused: ["due", "Paused"], none: ["pending", "Not activated"] };
const pill = st => `<span class="pill ${ST[st][0]}">${ST[st][1]}</span>`;
const demoDue = l => { const st = stateOf(l); return st === "trialEnded" || (st === "trial" && tsMs(l.lic.validUntil) - Date.now() <= 2 * DAY); };
const daysLeft = l => l.lic ? Math.ceil((tsMs(l.lic.validUntil) - Date.now()) / DAY) : null;
function codeMessage(c) {
  return `Namaste! Aapka ${appName()} activation code: ${c.id} (${planLabel(c.days)})\n\n1. Website kholiye: ${labUrl()}\n2. "Create an account" se apni lab ka account banaiye\n3. "Plan & Activation" mein yeh code daaliye`;
}
const paidNew = l => stateOf(l) === "active" && l.lic && !l.lic.trial && tsMs(l.lic.activatedAt) && Date.now() - tsMs(l.lic.activatedAt) <= 7 * DAY;
function congratsMessage(l) {
  const end = tsMs(l.lic.validUntil), days = +l.lic.days || 0, ph = S.app.supportPhone;
  return `🎉 *Badhai ho ${l.ownerName || ""}!* 🎉

🏥 *${l.labName || "Aapki lab"}* ab officially ${appName()} family ka hissa hai.

✅ Plan: ${days ? days + " din" : "Active"}
📅 Valid till: ${fmtD(end)}

🙏 ${appName()} chunne ke liye bahut dhanyawad.
🚀 Ab bina ruke patients register kijiye, reports banaiye aur apni lab ko aage badhaiye.
${ph ? `\n📞 Koi bhi madad chahiye to is number par message kijiye: ${ph}\n` : ""}
👉 ${labUrl()}congrats.html

_Team ${appName()}_`;
}
function remindMessage(l) {
  const end = l.lic ? fmtD(tsMs(l.lic.validUntil)) : "";
  const sup = S.app.supportPhone ? ` Sampark: ${S.app.supportPhone}` : "";
  const st0 = stateOf(l), dl0 = daysLeft(l);
  if (st0 === "trial" || st0 === "trialEnded") {
    const when = st0 === "trialEnded" ? "khatam ho gaya hai" : new Date(tsMs(l.lic.validUntil)).toDateString() === new Date().toDateString() ? "aaj khatam ho raha hai" : "kal khatam ho jayega";
    const ph = S.app.supportPhone;
    return `⏰ *Namaste ${l.ownerName || ""}!*

🏥 *${l.labName || "Aapki lab"}* ka ${appName()} free demo ${when}.

Software ko bina ruke chalate rehne ke liye aaj hi apna plan le lijiye 👇
1️⃣ ${labUrl().replace(/^https?:\/\//, "").replace(/\/$/, "")} par login kijiye
2️⃣ *Plan & Activation* kholiye
3️⃣ Apna plan chuniye aur payment kijiye 💳

🔒 Aapka sara data surakshit hai.
${ph ? `📞 Madad ke liye: ${ph}\n` : ""}
👉 ${labUrl()}plan.html

_Team ${appName()}_`;
  }
  const ph0 = S.app.supportPhone, tail = `${ph0 ? `\n📞 Madad ke liye: ${ph0}\n` : ""}\n_Team ${appName()}_`;
  return stateOf(l) === "none"
    ? `👋 *Namaste ${l.ownerName || ""}!*\n\n🏥 Aapne ${appName()} par *${l.labName || "apni lab"}* ka account banaya hai.\n\n🔑 Software chalu karne ke liye activation code ya plan le lijiye.${tail}`
    : `⏰ *Namaste ${l.ownerName || ""}!*\n\n🏥 *${l.labName || "Aapki lab"}* ka ${appName()} plan *${end}* ko ${stateOf(l) === "expired" ? "khatam ho gaya hai" : "khatam ho raha hai"}.\n\n🔄 Bina ruke kaam chalane ke liye aaj hi renew kijiye.\n🔒 Aapka sara data surakshit hai.${tail}`;
}
const waLink = (mobile, text) => "https://wa.me/" + phone91(mobile) + "?text=" + encodeURIComponent(text);

/* ---------------- router ---------------- */
const views = {};
const cur = () => (location.hash || "#dashboard").slice(1);
function render() {
  document.body.classList.toggle("auth", S.status === "login" || S.status === "noconfig");
  $("#whoami").textContent = S.user ? S.user.email : "";
  $("#logoutBtn").style.display = S.user ? "" : "none";
  $("#brandSub").textContent = appName();
  { const lg = appLogo(), mk = $("#admMark"); if (lg && mk.dataset.src !== lg) { mk.innerHTML = `<img src="${lg}" alt="">`; mk.dataset.src = lg; } }
  $("#tbDate").textContent = new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  $("#tbAv").textContent = (S.user && S.user.email || "A").charAt(0).toUpperCase(); $("#tbAv").title = S.user ? S.user.email : "";
  $("#openLab").href = labUrl();
  { const n = (S.payments || []).filter(p => p.status === "pending").length, b = $("#payBadge"); if (b) { b.hidden = !n; b.textContent = n; } }
  { const n = (S.tickets || []).filter(t => t.status !== "resolved" && !t.reply).length, b = $("#supBadge"); if (b) { b.hidden = !n; b.textContent = n; } }
  if (S.status === "noconfig") { $("#view").innerHTML = `<div class="card login" style="margin:60px auto"><h1>Setup needed</h1><p>Firebase is not connected. Fill firebase-config.js.</p></div>`; return; }
  if (S.status === "login") { $("#view").innerHTML = loginHtml(); bindLogin(); return; }
  const r = views[cur()] ? cur() : "dashboard";
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === r));
  $("#banner").innerHTML = S.status === "loading" ? `<div class="banner">Loading…</div>` : S.status === "denied" ? `<div class="banner">This account can't read admin data. Add your email to isAdmin() in the Firestore rules and publish them.</div>` : "";
  // The settings pages build their forms from app/settings: never show (or save) them before it has loaded, or an empty form could overwrite the real settings.
  if (["control", "plans", "settings", "coupons"].includes(r) && !S.appReady) { $("#view").innerHTML = `<div class="card empty">${S.appFail ? "Settings could not be loaded. Check the internet and refresh this page." : "Loading…"}</div>`; return; }
  $("#view").innerHTML = views[r].html();
  views[r].bind && views[r].bind();
}
function onData() { if (S.dirty) return; render(); }
window.addEventListener("hashchange", () => { S.dirty = false; window.scrollTo(0, 0); render(); });
document.addEventListener("keydown", e => {
  if (e.target && e.target.id === "gq" && e.key === "Enter") { S.labQ = { f: "all", q: e.target.value }; e.target.value = ""; if (location.hash === "#labs") render(); else location.hash = "labs"; }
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


/* ---------------- login ---------------- */
function loginHtml() {
  return `<div class="auth-wrap"><aside class="auth-brand">
      <div class="auth-logo"><div class="mk" style="color:#0b6e78">${appLogo() ? `<img src="${appLogo()}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/><path d="M9 12l2 2 4-4"/></svg>`}</div><div><b>Admin Console</b><small>${esc(appName())}</small></div></div>
      <div class="auth-pitch"><h2>Manage your software business</h2><p>Make activation codes, see every lab that uses your software, renew or pause plans, and track your sales.</p>
        <ul class="auth-feats"><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6z"/></svg></span><span><b>Activation codes</b><small>Make codes, renew or pause any lab plan</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6"/></svg></span><span><b>All labs in one place</b><small>See who uses the software and till when</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18M7 15l4-4 3 3 5-6"/></svg></span><span><b>Sales and payments</b><small>Track every renewal, plan and payment</small></span></li><li><span class="fi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v4l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20"/></svg></span><span><b>Messages to labs</b><small>Send notices and reminders from one screen</small></span></li></ul></div>
      <div class="auth-mock" aria-hidden="true"><div class="am-h"><i></i><div><b>Business overview</b><small>All labs</small></div><span class="am-ok">Live</span></div>
        <div class="am-r"><span>Active labs</span><b>24</b></div><div class="am-r"><span>Plans ending soon</span><b>3</b></div><div class="am-r hi"><span>This month sales</span><b>&#8377;18,400 &#9650;</b></div>
        <div class="am-f"><span>&#10003; Payments synced</span><span>Secure</span></div></div>
      <div class="auth-foot"><span>&#128274; Only for the software owner</span></div>
    </aside><section class="auth-side"><div class="auth-card">
      <div class="auth-badge">&#128274; Owner access</div><h1>Admin log in</h1><div class="sub">Use your owner email</div>
      <form class="form" id="loginForm">
        <label for="lg_email">Email<input id="lg_email" class="ico u" type="email" autocomplete="username" required></label>
        <label for="lg_pass">Password<div class="pw"><input id="lg_pass" class="ico k" type="password" autocomplete="current-password" required><button type="button" id="pwT">Show</button></div></label>
        <div style="text-align:right;margin:-6px 0 4px"><a href="#" id="lg_forgot" style="font-size:13px;font-weight:600">Forgot password?</a></div>
        <button class="btn wide" type="submit" id="lg_btn" >Log in</button>
      </form>
      <div class="auth-alt">Lab owner? <a href="./">Go to the lab website</a></div>
    </div></section></div>`;
}
const loginErr = err => {
  const c = err.code || "";
  toast(c.includes("invalid") || c.includes("wrong") || c.includes("not-found") ? "Email or password is wrong." : c.includes("too-many") ? "Too many tries. Wait a few minutes and try again." : "Login failed: " + (err.message || c), "err");
};
function bindLogin() {
  $("#pwT").onclick = () => { const i = $("#lg_pass"); const s = i.type === "password"; i.type = s ? "text" : "password"; $("#pwT").textContent = s ? "Hide" : "Show"; };
  $("#lg_forgot").onclick = async e => {
    e.preventDefault();
    const em = $("#lg_email").value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { toast("Type your admin email in the Email box first, then tap Forgot password.", "err"); $("#lg_email").focus(); return; }
    const admins = (window.ADMIN_EMAILS || []).map(x => String(x).toLowerCase());
    try { if (admins.includes(em)) await S.auth.sendPasswordResetEmail(em); toast("If this is the admin email, a password reset link has been sent. Check your inbox and Spam folder."); }
    catch (err) { toast(err.code === "auth/too-many-requests" ? "Too many tries. Wait a few minutes and try again." : "Could not send the reset email: " + (err.message || err.code), "err"); }
  };
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();
    // Admin login: after 5 wrong tries wait 5 minutes (Firebase also limits tries on its side).
    let L = { n: 0, until: 0 }; try { L = JSON.parse(localStorage.getItem("adm_lg") || "") || L; } catch (e2) {}
    if (L.until > Date.now()) { toast("Too many wrong tries. Wait " + Math.ceil((L.until - Date.now()) / 60000) + " minute(s) and try again.", "err"); return; }
    $("#lg_btn").disabled = true;
    try { await S.auth.signInWithEmailAndPassword($("#lg_email").value.trim(), $("#lg_pass").value); try { localStorage.removeItem("adm_lg"); } catch (e2) {} }
    catch (err) { $("#lg_btn").disabled = false; if (/invalid|wrong|not-found/.test(err.code || "")) { L.n = (L.n || 0) + 1; if (L.n >= 5) { L = { n: 0, until: Date.now() + 5 * 60000 }; } try { localStorage.setItem("adm_lg", JSON.stringify(L)); } catch (e2) {} } loginErr(err); }
  };
}

/* ---------------- dashboard ---------------- */
views.dashboard = {
  html() {
    const L = labsList(), now = Date.now();
    const cnt = st => L.filter(l => stateOf(l) === st).length;
    const used = S.codes.filter(c => c.used);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
    const SL = salesList(); const revTotal = SL.reduce((a, s) => a + s.amt, 0);
    const revMonth = SL.filter(s => s.at >= monthStart).reduce((a, s) => a + s.amt, 0);
    const expiring = L.filter(l => ["expiring", "expired"].includes(stateOf(l)) || demoDue(l)).sort((a, b) => tsMs(a.lic.validUntil) - tsMs(b.lic.validUntil)).slice(0, 8);
    const recentLabs = L.slice().sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)).slice(0, 6);
    const recentAct = used.slice().sort((a, b) => tsMs(b.usedAt) - tsMs(a.usedAt)).slice(0, 6);
    const months = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const a = d.getTime(), b = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); const l = SL.filter(s => s.at >= a && s.at < b); months.push({ lab: d.toLocaleDateString("en-IN", { month: "short" }), amt: l.reduce((x, s) => x + s.amt, 0), n: l.length, cur: i === 0 }); }
    const mmax = Math.max(1, ...months.map(m => m.amt));
    const act = cnt("active") + cnt("expiring"), share = L.length ? Math.round(act / L.length * 100) : 0;
    return `<div class="top"><div><div class="hello">${hello()} 👋</div><h1>Admin Dashboard</h1><div class="sub">${esc(appName())} · business overview</div></div>
        <div class="actions"><a class="btn ghost" href="#labs">All labs</a><a class="btn" href="#codes">+ Make activation code</a></div></div>
      <div class="kpis">
        ${kpiI("lab", "c2", "Total labs", L.length, cnt("none") + " not activated")}
        ${kpiI("check", "c3", "Active labs", act, share + "% of all labs")}
        ${kpiI("clock", "c4", "Expiring in 7 days", cnt("expiring"), "Send reminders", cnt("expiring") ? "alert" : "")}
        ${kpiI("x", "c5", "Expired", cnt("expired"), "Renewal chance")}
        ${kpiI("wallet", "c1", "Sales this month", inr(revMonth), "Total " + inr(revTotal))}
        ${kpiI("clock", "c2", "On free demo", cnt("trial"), cnt("trialEnded") + " demo ended")}
        ${kpiI("bill", "c4", "Payments waiting", (S.payments || []).filter(p => p.status === "pending").length, "Online, to activate", (S.payments || []).some(p => p.status === "pending") ? "alert" : "")}
        ${kpiI("key", "c6", "Unused codes", S.codes.filter(c => !c.used).length, used.length + " used")}
      </div>
      <div class="quick">
        <a href="#codes">${ic("key", "c6")}<div>Make code<small>Sell a new plan</small></div></a>
        <a href="#labs">${ic("lab", "c2")}<div>Manage labs<small>Extend, pause, contact</small></div></a>
        <a href="#settings">${ic("bill", "c1")}<div>Price &amp; notice<small>Shown to labs</small></div></a>
        <a href="${esc(labUrl())}" target="_blank" rel="noopener">${ic("file", "c3")}<div>Lab website<small>Open in new tab</small></div></a>
      </div>
      <section class="card" style="margin-bottom:16px"><div class="top" style="margin-bottom:6px"><h2 style="margin:0">Sales — last 6 months</h2><div class="small muted"><b>${inr(months.reduce((a, m) => a + m.amt, 0))}</b> · ${months.reduce((a, m) => a + m.n, 0)} sales</div></div>
        <div class="chart">${months.map(m => `<div class="bar ${m.cur ? "today" : ""}" title="${m.n} activations"><b>${m.amt ? inr(m.amt) : ""}</b><i style="height:${Math.round(m.amt / mmax * 120)}px"></i><span>${m.lab}</span></div>`).join("")}</div></section>
      ${(() => {
        const mS = monthStart, newM = L.filter(l => tsMs(l.createdAt) >= mS), paidM = L.filter(l => l.lic && !l.lic.trial && l.lic.activatedAt && tsMs(l.lic.activatedAt) >= mS);
        const ended = L.filter(l => stateOf(l) === "trialEnded").length, conv = newM.length ? Math.round(paidM.length / newM.length * 100) : 0;
        const spark = Math.min(100, Math.round(L.length / 40 * 100));
        return `<div class="grid2" style="margin-bottom:16px"><section class="card"><h2>This month: sign-up to sale</h2>
          <div class="small" style="line-height:1.9">New sign-ups: <b>${newM.length}</b><br>Paid this month: <b>${paidM.length}</b><br>Demo ended, not bought yet: <b>${ended}</b> <a href="#labs" class="small">(send reminders)</a><br>Sign-up to paid: <b>${conv}%</b></div></section>
          <section class="card"><h2>Firebase free-plan check</h2>
          <div class="small" style="line-height:1.7">Labs now: <b>${L.length}</b>. The free (Spark) plan allows about <b>50,000 reads</b> and <b>20,000 writes</b> a day for all labs together. As a rough guide, one busy lab uses 1,000 to 2,000 reads a day, so the free plan is usually enough for about <b>25 to 40 labs</b> using it daily. <b>${spark >= 75 ? "⚠️ You are getting close. Check usage and plan to upgrade to Blaze (pay as you go, usually a few hundred rupees)." : "You are well inside the limit."}</b><br>
          <a href="https://console.firebase.google.com/project/lab-reporting-a904f/usage" target="_blank" rel="noopener">Open Firebase usage page</a> (check it once a week)</div></section></div>`;
      })()}
      <section class="card" style="margin-bottom:16px"><h2>Renewals due</h2>
        ${expiring.length ? `<div class="tbl-wrap"><table><thead><tr><th>Lab</th><th>Mobile</th><th>Plan till</th><th>Status</th><th></th></tr></thead><tbody>${expiring.map(l => `<tr>
          <td><b>${esc(l.labName || l.email)}</b><div class="small muted">${esc(l.ownerName || "")}</div></td><td>${esc(l.mobile || "—")}</td>
          <td class="small">${esc(fmtD(tsMs(l.lic.validUntil)))}</td><td>${pill(stateOf(l))}</td>
          <td>${l.mobile ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(l.mobile, remindMessage(l)))}">WhatsApp reminder</a>` : ""}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No renewals due. All plans are fine.</div>`}
      </section>
      <div class="grid2">
        <section class="card"><h2>New sign-ups</h2>${recentLabs.length ? `<div class="tbl-wrap"><table><tbody>${recentLabs.map(l => `<tr><td><b>${esc(l.labName || "—")}</b><div class="small muted">${esc(l.email || "")}</div></td><td class="small">${esc(fmtD(tsMs(l.createdAt)))}</td><td>${pill(stateOf(l))}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No labs yet. Share ${esc(labUrl())} with customers.</div>`}</section>
        <section class="card"><h2>Recent activations</h2>${recentAct.length ? `<div class="tbl-wrap"><table><tbody>${recentAct.map(c => `<tr><td class="num" style="text-align:left">${esc(c.id)}</td><td class="small">${esc(c.usedEmail || "")}</td><td class="small">${esc(planLabel(c.days))}</td><td class="num">${c.price ? inr(c.price) : ""}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No codes used yet.</div>`}</section>
      </div>`;
  }
};

/* ---------------- codes ---------------- */
views.codes = {
  html() {
    const Q = S.codeQ, q = Q.q.trim().toLowerCase();
    const list = S.codes.filter(c => (Q.f === "all" || (Q.f === "unused" ? !c.used : c.used)) && (!q || [c.id, c.note, c.usedEmail].join(" ").toLowerCase().includes(q)));
    return `<div class="top"><div><h1>Activation Codes</h1><div class="sub">Make a code, send it to the lab owner, their account turns on when they enter it</div></div>
        <button class="btn ghost" id="csv" type="button">Download CSV</button></div>
      <section class="card form" style="margin-bottom:16px">
        <h2>Make new code</h2>
        <div class="row">
          <label for="cg_plan">Plan<select id="cg_plan"><option value="7">7-day free trial</option><option value="30">1 month</option><option value="90">3 months</option><option value="180">6 months</option><option value="365" selected>1 year</option><option value="730">2 years</option><option value="custom">Custom days…</option></select></label>
          <label for="cg_days" id="cg_daysWrap" style="display:none">Days<input id="cg_days" type="number" min="1" max="3650" value="15"></label>
          <label for="cg_price">Price received (₹)<input id="cg_price" type="number" min="0" step="1" placeholder="e.g. 3000"></label>
          <label for="cg_count">How many<input id="cg_count" type="number" min="1" max="20" value="1"></label>
        </div>
        <label for="cg_note">Customer name / mobile / note<input id="cg_note" placeholder="e.g. Sharma Lab, Gorakhpur, 98xxxxxxxx"></label>
        <div><button class="btn" id="cg_btn" type="button">Make code</button></div>
        <p class="small muted" style="margin:0">Plan days start when the lab owner enters the code. Each code works only once.</p>
      </section>
      <section class="card">
        <div class="actions" style="margin-bottom:12px">
          <input id="cq" class="search" type="search" placeholder="Search code, customer, email…" value="${esc(Q.q)}" aria-label="Search codes">
          <div class="seg" id="cf">${[["all", "All"], ["unused", "Unused"], ["used", "Used"]].map(([k, l]) => `<button type="button" data-k="${k}" class="${Q.f === k ? "on" : ""}">${l}</button>`).join("")}</div>
        </div>
        <div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Plan</th><th class="num">Price</th><th>Customer / note</th><th>Made</th><th>Status</th><th></th></tr></thead><tbody>
        ${list.map(c => `<tr class="${S.fresh.includes(c.id) ? "fresh" : ""}">
          <td class="num" style="text-align:left;font-weight:600">${esc(c.id)}</td><td>${esc(planLabel(c.days))}</td><td class="num">${c.price ? inr(c.price) : "—"}</td>
          <td class="small">${esc(c.note || "")}</td><td class="small">${esc(fmtD(tsMs(c.createdAt)))}</td>
          <td>${c.used ? `<span class="pill completed">Used</span><div class="small muted">${esc(c.usedEmail || "")} · ${esc(fmtD(tsMs(c.usedAt)))}</div>` : `<span class="pill pending">Unused</span>`}</td>
          <td><div class="actions">${c.used ? "" : `<button class="btn ghost sm" data-copy="${esc(c.id)}">Copy</button><a class="btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(codeMessage(c))}">WhatsApp</a><button class="btn danger sm" data-del="${esc(c.id)}">Delete</button>`}</div></td></tr>`).join("") || `<tr><td colspan="7" class="empty">No codes${Q.f !== "all" || q ? " match" : " yet"}.</td></tr>`}
        </tbody></table></div></section>`;
  },
  bind() {
    const plan = $("#cg_plan");
    plan.onchange = () => { $("#cg_daysWrap").style.display = plan.value === "custom" ? "" : "none"; };
    ["cg_days", "cg_price", "cg_count", "cg_note"].forEach(id => $("#" + id).addEventListener("input", () => S.dirty = true));
    $("#cg_btn").onclick = async () => {
      const days = plan.value === "custom" ? parseInt($("#cg_days").value, 10) : parseInt(plan.value, 10);
      const n = Math.min(20, Math.max(1, parseInt($("#cg_count").value, 10) || 1));
      const price = Math.max(0, Math.round(+$("#cg_price").value || 0));
      if (!(days >= 1 && days <= 3650)) { toast("Days must be between 1 and 3650.", "err"); return; }
      $("#cg_btn").disabled = true;
      try {
        const b = S.db.batch(), made = [];
        for (let i = 0; i < n; i++) { const code = newCode(); made.push(code); b.set(S.db.doc("codes/" + code), { days, price, used: false, note: $("#cg_note").value.trim(), createdAt: firebase.firestore.FieldValue.serverTimestamp() }); }
        await b.commit(); S.fresh = made; S.dirty = false; S.codeQ = { f: "all", q: "" };
        render();
        const info = { days, price };
        successPop({ title: n === 1 ? "Activation code ready" : n + " activation codes ready", msg: planLabel(days) + (price ? " · " + inr(price) + " each" : "") + ". Send a code to the lab owner.",
          html: `<div class="pcodes">${made.map(c => `<div><span>${esc(c)}</span></div>`).join("")}</div>`,
          actions: [{ label: n === 1 ? "Copy code with instructions" : "Copy all codes", primary: true, fn: async () => { try { await navigator.clipboard.writeText(made.map(c => codeMessage({ id: c, ...info })).join("\n\n----------\n\n")); toast("Copied. Paste it in WhatsApp or SMS."); } catch (e) { toast("Copy failed. Select the code and copy it by hand.", "err"); } } }]
            .concat(n === 1 ? [{ label: "Send on WhatsApp", fn: () => window.open("https://wa.me/?text=" + encodeURIComponent(codeMessage({ id: made[0], ...info })), "_blank") }] : []).concat([{ label: "Close" }]) });
      } catch (e) { $("#cg_btn").disabled = false; toast(errMsg(e), "err"); }
    };
    $("#cq").oninput = e => { S.codeQ.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $("#cq"); i.focus(); i.setSelectionRange(pos, pos); };
    $$("#cf button").forEach(b => b.onclick = () => { S.codeQ.f = b.dataset.k; render(); });
    $$("[data-copy]").forEach(b => b.onclick = async () => { const c = S.codes.find(x => x.id === b.dataset.copy); try { await navigator.clipboard.writeText(codeMessage(c)); toast("Code and instructions copied"); } catch (e) { toast("Copy failed. Select the code and copy it by hand.", "err"); } });
    $$("[data-del]").forEach(b => b.onclick = async () => { if (!(await confirmBox("Delete code " + b.dataset.del + "? It will stop working."))) return; try { await S.db.doc("codes/" + b.dataset.del).delete(); toast("Code deleted"); } catch (e) { toast(errMsg(e), "err"); } });
    $("#csv").onclick = () => downloadCSV("activation-codes.csv", [["Code", "Days", "Price", "Note", "Made", "Used", "Used by", "Used on"], ...S.codes.map(c => [c.id, c.days, c.price || 0, c.note || "", fmtD(tsMs(c.createdAt)), c.used ? "Yes" : "No", c.usedEmail || "", c.used ? fmtD(tsMs(c.usedAt)) : ""])]);
  }
};

/* ---------------- labs ---------------- */
views.labs = {
  html() {
    const Q = S.labQ, q = Q.q.trim().toLowerCase();
    const all = labsList().sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
    const list = all.filter(l => { const st = stateOf(l); return (Q.f === "all" || (Q.f === "active" ? ["active", "expiring"].includes(st) : st === Q.f)) && (!q || [l.labName, l.ownerName, l.mobile, l.email].join(" ").toLowerCase().includes(q)); });
    return `<div class="top"><div><h1>Labs / Customers</h1><div class="sub">${all.length} labs have signed up</div></div><button class="btn ghost" id="csv" type="button">Download CSV</button></div>
      ${(() => { const nw = all.filter(paidNew).sort((x, y) => tsMs(y.lic.activatedAt) - tsMs(x.lic.activatedAt)); if (!nw.length) return ""; return `<section class="card" style="margin-bottom:16px;border-left:4px solid var(--ok,#16a34a)"><h2 style="margin:0 0 4px">New paid labs, send congratulations (${nw.length})</h2><p class="small muted" style="margin:0 0 10px">These labs took a plan in the last 7 days. The lab also gets a congratulations notification in its own bell automatically.</p>
        <div class="tbl-wrap"><table><tbody>${nw.map(l => `<tr><td><b>${esc(l.labName || l.email || "—")}</b><div class="small muted">${esc(l.ownerName || "")} ${l.mobile ? "· " + esc(l.mobile) : ""}</div></td><td><div class="small muted">Plan started ${esc(fmtD(tsMs(l.lic.activatedAt)))}</div><div class="small muted">Valid till ${esc(fmtD(tsMs(l.lic.validUntil)))}</div></td><td style="text-align:right">${l.mobile ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(waLink(l.mobile, congratsMessage(l)))}">Send congratulations</a>` : `<span class="small muted">No mobile number</span>`}</td></tr>`).join("")}</tbody></table></div></section>`; })()}
      ${(() => { const due = all.filter(demoDue).sort((a, b) => tsMs(a.lic.validUntil) - tsMs(b.lic.validUntil)); if (!due.length) return ""; return `<section class="card" style="margin-bottom:16px;border-left:4px solid var(--warn,#d97706)"><h2 style="margin:0 0 4px">Free demo ending or ended (${due.length})</h2><p class="small muted" style="margin:0 0 10px">One tap opens WhatsApp with the message ready. Just press Send there.</p>
        <div class="tbl-wrap"><table><tbody>${due.map(l => `<tr><td><b>${esc(l.labName || l.email || "—")}</b><div class="small muted">${esc(l.ownerName || "")} ${l.mobile ? "· " + esc(l.mobile) : ""}</div></td><td>${pill(stateOf(l))}<div class="small muted">${stateOf(l) === "trial" ? "ends " : "ended "}${esc(fmtD(tsMs(l.lic.validUntil)))}</div></td><td style="text-align:right">${l.mobile ? `<a class="btn sm" target="_blank" rel="noopener" href="${esc(waLink(l.mobile, remindMessage(l)))}">Send on WhatsApp</a>` : `<span class="small muted">No mobile number</span>`}</td></tr>`).join("")}</tbody></table></div></section>`; })()}
      <section class="card">
        <div class="actions" style="margin-bottom:12px">
          <input id="lq" class="search" type="search" placeholder="Search lab, owner, mobile, email…" value="${esc(Q.q)}" aria-label="Search labs">
          <div class="seg" id="lf">${[["all", "All"], ["active", "Active"], ["trial", "Free demo"], ["trialEnded", "Demo ended"], ["expiring", "Expiring"], ["expired", "Expired"], ["none", "Not activated"], ["paused", "Paused"]].map(([k, l]) => `<button type="button" data-k="${k}" class="${Q.f === k ? "on" : ""}">${l}</button>`).join("")}</div>
        </div>
        <div class="tbl-wrap"><table><thead><tr><th>Lab</th><th>Contact</th><th>Joined</th><th>Plan till</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        ${list.map(l => { const st = stateOf(l), dl = daysLeft(l); return `<tr>
          <td><b>${esc(l.labName || "—")}</b><div class="small muted">${esc(l.ownerName || "")}</div></td>
          <td>${l.mobile ? `<a href="tel:${esc(l.mobile)}" style="color:inherit">${esc(l.mobile)}</a>` : "—"}<div class="small muted">${esc(l.email || "")}</div></td>
          <td class="small">${esc(fmtD(tsMs(l.createdAt)))}<div class="muted">${l.lastSeen ? "Seen " + esc(fmtD(tsMs(l.lastSeen))) : "Not seen yet"}</div><div class="muted">${+l.reports || 0} reports</div>${(S.agents || []).find(x => x.id === agOf(l)) ? `<div class="muted">Agent: ${esc((S.agents || []).find(x => x.id === agOf(l)).name)}</div>` : (l.agentRef ? `<div class="muted">Ref: ${esc(l.agentRef)} (no agent matched)</div>` : "")}</td>
          <td class="small">${l.lic ? esc(fmtD(tsMs(l.lic.validUntil))) + (dl > 0 ? `<div class="muted">${dl} days left</div>` : "") : "—"}</td>
          <td>${pill(st)}</td>
          <td><div class="actions">
            ${l.mobile ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(l.mobile, remindMessage(l)))}">WhatsApp</a>` : ""}
            <button class="btn ghost sm" data-ext="${esc(l.id)}" data-days="30">+1M</button>
            <button class="btn ghost sm" data-ext="${esc(l.id)}" data-days="365">+1Y</button>
            <button class="btn ghost sm" data-adj="${esc(l.id)}">± Days</button>
            <button class="btn ghost sm" data-fx="${esc(l.id)}">Fix login</button>
            <button class="btn danger sm" data-del="${esc(l.id)}">Delete</button>
            <button class="btn ghost sm" data-set="${esc(l.id)}">Set date</button>
            <button class="btn ghost sm" data-nt="${esc(l.id)}">Notify</button>
            ${l.lic ? `<button class="btn ghost sm" data-ft="${esc(l.id)}">Features</button>` : ""}
            <button class="btn ghost sm" data-ag="${esc(l.id)}">Agent</button>
            ${l.lic ? `<button class="btn ${l.lic.suspended ? "ghost" : "danger"} sm" data-sus="${esc(l.id)}">${l.lic.suspended ? "Resume" : "Pause"}</button>` : ""}
          </div></td></tr>`; }).join("") || `<tr><td colspan="6" class="empty">No labs${Q.f !== "all" || q ? " match" : " yet"}.</td></tr>`}
        </tbody></table></div></section>`;
  },
  bind() {
    $("#lq").oninput = e => { S.labQ.q = e.target.value; const pos = e.target.selectionStart; render(); const i = $("#lq"); i.focus(); i.setSelectionRange(pos, pos); };
    $$("#lf button").forEach(b => b.onclick = () => { S.labQ.f = b.dataset.k; render(); });
    const setUntil = async (id, ms, msg) => {
      const l = S.lic[id], u = S.users.find(x => x.id === id) || {};
      try {
        await S.db.doc("licenses/" + id).set({ code: (l && l.code) || "ADMIN", days: (l && l.days) || 0, email: (l && l.email) || u.email || "", suspended: !!(l && l.suspended), validUntil: firebase.firestore.Timestamp.fromMillis(ms) }, { merge: true });
        toast(msg + " " + fmtD(ms));
      } catch (e) { toast(errMsg(e), "err"); }
    };
    $$("[data-ext]").forEach(b => b.onclick = () => { const id = b.dataset.ext, l = S.lic[id]; const base = l && tsMs(l.validUntil) > Date.now() ? tsMs(l.validUntil) : Date.now(); setUntil(id, base + (+b.dataset.days) * DAY, "Plan extended till"); });
    $$("[data-nt]").forEach(b => b.onclick = () => { S.notifyTo = b.dataset.nt; location.hash = "notify"; });
    $$("[data-adj]").forEach(b => b.onclick = () => {
      const id = b.dataset.adj, l = S.lic[id], u = S.users.find(x => x.id === id) || {};
      if (!l) { toast("This lab has no plan yet. Use +1M or Set date first.", "warn"); return; }
      const cur = tsMs(l.validUntil);
      modal(`<h2>Add or remove days</h2><p class="small muted">${esc(u.labName || "This lab")}: plan valid till <b>${esc(fmtD(cur))}</b>. Type a plus number to add days, or a minus number (like -30) to remove days.</p><label for="adjd">Days (+ or -)<input id="adjd" type="number" step="1" placeholder="e.g. 30 or -30"></label><p class="small" id="adjp" style="margin:6px 0 0"></p><div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="adjNo" type="button">Cancel</button><button class="btn" id="adjYes" type="button">Save</button></div>`);
      const prevw = () => { const d = parseInt($("#adjd").value, 10); $("#adjp").textContent = Number.isFinite(d) && d ? "New end date: " + fmtD(cur + d * DAY) : ""; };
      $("#adjd").addEventListener("input", prevw); $("#adjd").focus();
      $("#adjNo").onclick = closeModal;
      $("#adjYes").onclick = async () => { const d = parseInt($("#adjd").value, 10); if (!Number.isFinite(d) || !d) { toast("Type the number of days, like 30 or -30.", "err"); return; } const nu = cur + d * DAY; closeModal(); if (nu < Date.now() && !(await confirmBox("This will end the plan today or earlier, so the lab stops working at once. Continue?", "Continue"))) return; setUntil(id, nu, "Plan now valid till"); };
    });
    $$("[data-fx]").forEach(b => b.onclick = () => openFixLogin(b.dataset.fx));
    $$("[data-del]").forEach(b => b.onclick = () => openDeleteLab(b.dataset.del));
    $$("[data-set]").forEach(b => b.onclick = () => {
      const id = b.dataset.set, l = S.lic[id];
      modal(`<h2>Set plan end date</h2><label for="sd">Plan valid till<input id="sd" type="date" value="${ymdIn(l ? tsMs(l.validUntil) : Date.now() + 365 * DAY)}"></label><div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="sdNo">Cancel</button><button class="btn" id="sdYes">Save</button></div>`);
      $("#sdNo").onclick = closeModal;
      $("#sdYes").onclick = () => { const v = $("#sd").value; if (!v) return; closeModal(); setUntil(id, new Date(v + "T23:59:00").getTime(), "Plan set till"); };
    });
    $$("[data-ft]").forEach(b => b.onclick = () => {
      const id = b.dataset.ft, l = S.lic[id], F = (l && l.features) || {}, u = S.users.find(x => x.id === id) || {};
      modal(`<h2>Features for ${esc(u.labName || "this lab")}</h2><p class="small muted">Tick what this lab can use. (Sections switched off for everyone on Website Control stay off.)</p><div class="featgrid">${window.FEATURES.map(f => `<label class="swrow" for="lf_${f.k}"><input type="checkbox" id="lf_${f.k}" ${F[f.k] !== false ? "checked" : ""}><span><b>${f.label}</b></span></label>`).join("")}</div><div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="lfNo">Cancel</button><button class="btn" id="lfYes">Save</button></div>`);
      $("#lfNo").onclick = closeModal;
      $("#lfYes").onclick = async () => { const features = {}; window.FEATURES.forEach(f => { features[f.k] = $("#lf_" + f.k).checked; }); closeModal(); try { await S.db.doc("licenses/" + id).update({ features }); toast("Features saved"); } catch (e) { toast(errMsg(e), "err"); } };
    });
    $$("[data-ag]").forEach(b => b.onclick = () => {
      const id = b.dataset.ag, u = S.users.find(x => x.id === id) || {}, A = S.agents || [];
      if (!A.length) { toast("Add an agent first (Agents page).", "warn"); return; }
      modal(`<h2>Agent for ${esc(u.labName || "this lab")}</h2><p class="small muted">The agent earns commission on every sale to this lab.</p><label for="agSel">Agent<select id="agSel"><option value="">No agent</option>${A.map(x => `<option value="${esc(x.id)}"${agOf(u) === x.id ? " selected" : ""}>${esc(x.name)} (${+x.percent || 0}%)</option>`).join("")}</select></label><div class="actions" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="agNo" type="button">Cancel</button><button class="btn" id="agYes" type="button">Save</button></div>`);
      $("#agNo").onclick = closeModal;
      $("#agYes").onclick = async () => { const v = $("#agSel").value; closeModal(); try { await S.db.doc("users/" + id).set({ agentId: v }, { merge: true }); toast("Agent saved"); } catch (e) { toast(errMsg(e), "err"); } };
    });
    $$("[data-sus]").forEach(b => b.onclick = async () => {
      const id = b.dataset.sus, l = S.lic[id];
      if (!l.suspended && !(await confirmBox("Pause this lab? They can view old reports but can't add patients until you resume.", "Pause"))) return;
      try { await S.db.doc("licenses/" + id).update({ suspended: !l.suspended }); toast(l.suspended ? "Lab resumed" : "Lab paused"); } catch (e) { toast(errMsg(e), "err"); }
    });
    $("#csv").onclick = () => downloadCSV("labs.csv", [["Lab", "Owner", "Mobile", "Email", "Joined", "Plan till", "Status"], ...labsList().map(l => [l.labName || "", l.ownerName || "", l.mobile || "", l.email || "", fmtD(tsMs(l.createdAt)), l.lic ? fmtD(tsMs(l.lic.validUntil)) : "", ST[stateOf(l)][1]])]);
  }
};

/* ---------------- website control ---------------- */
views.control = {
  html() {
    const A = S.app, F = A.features || {}, M = A.maintenance || {};
    const sw = (id, on, t, d) => `<label class="swrow" for="${id}"><input type="checkbox" id="${id}" ${on ? "checked" : ""}><span><b>${t}</b>${d ? `<small>${d}</small>` : ""}</span></label>`;
    return `<div class="top"><div><h1>Website Control</h1><div class="sub">Everything here changes the lab website for all labs, instantly after you save</div></div><a class="btn ghost" target="_blank" rel="noopener" href="${esc(labUrl())}">Open lab website</a></div>
      <div class="stack" style="max-width:820px">
        <section class="card form"><h2>Maintenance mode</h2>
          ${sw("c_mt", M.on, "Close the website for labs", "Labs see your message and cannot work. You (admin) can still log in.")}
          <label for="c_mtm">Message<textarea id="c_mtm" rows="2" placeholder="We are updating the software. Back in 30 minutes.">${esc(M.msg || "")}</textarea></label></section>
        <section class="card form"><h2>New labs</h2>
          ${sw("c_signup", A.signupOn !== false, "Allow new sign-ups", "Off: nobody can create a new account (existing labs keep working). Use this if you want to onboard labs only by yourself.")}
          ${sw("c_demo", A.demoOn !== false, "Free 3-day demo", "On: new labs get the demo. Off: new labs must buy a plan first.")}
        </section>
        <section class="card form"><h2>Login page</h2>
          <label for="c_lt">Heading<input id="c_lt" value="${esc(A.loginTitle || "")}" placeholder="Patient reports, bills and records in one place"></label>
          <label for="c_ls">Text under the heading<textarea id="c_ls" rows="2" placeholder="Made for pathology and diagnostic labs...">${esc(A.loginSub || "")}</textarea></label></section>
        <section class="card form"><h2>Colour</h2>
          <div class="actions"><input type="color" id="c_col" value="${esc(A.themeColor || "#0b6e78")}" style="width:60px;height:40px;padding:2px"><span class="small muted">Main colour of buttons and highlights on the lab website.</span><button class="btn ghost sm" id="c_colr" type="button">Reset to default</button></div></section>
        <section class="card form"><h2>Partner certificate</h2><p class="small muted" style="margin:-6px 0 4px">Every lab can download a certificate in its own name. Your signature and name are printed on it.</p>
          <label for="c_cn">Signatory name (printed under "Authorised signatory")<input id="c_cn" value="${esc(A.certName || "")}" placeholder="Your full name"></label>
          <div><div class="small muted" style="margin-bottom:4px">Signature image (PNG with a clear background is best)</div>
            <div id="c_csBox" style="min-height:70px;border:1px dashed var(--line);border-radius:8px;display:flex;align-items:center;justify-content:center;background:#fff;padding:6px"></div>
            <div class="actions" style="margin-top:8px"><input type="file" id="c_cs" accept="image/png,image/jpeg,image/webp"><button class="btn ghost sm" id="c_csx" type="button">Remove signature</button></div></div></section>
        <section class="card form"><h2>Sections of the website</h2><p class="small muted" style="margin:-6px 0 4px">Switch off what you do not want any lab to use. For one lab only, use <b>Labs → Features</b>.</p>
          <div class="featgrid">${window.FEATURES.map(f => sw("f_" + f.k, F[f.k] !== false, f.label)).join("")}</div></section>
        <div><button class="btn" id="c_save" type="button">Save changes</button></div>
      </div>`;
  },
  bind() {
    $$("#view input, #view textarea").forEach(i => i.addEventListener("input", () => S.dirty = true));
    let reset = false;
    let certSign = S.app.certSign || "";
    const showCs = () => { $("#c_csBox").innerHTML = certSign ? `<img src="${certSign}" alt="Signature" style="max-height:64px;max-width:100%">` : `<span class="small muted">No signature added</span>`; };
    showCs();
    $("#c_csx").onclick = () => { certSign = ""; $("#c_cs").value = ""; S.dirty = true; showCs(); };
    $("#c_cs").onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) { toast("Choose a PNG or JPG image.", "err"); return; }
      if (f.size > 8e6) { toast("This image is too big. Choose one under 8 MB.", "err"); return; }
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => {
        const k = Math.min(1, 480 / im.width, 180 / im.height), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d"); x.drawImage(im, 0, 0, w, h);
        let u = cv.toDataURL("image/png");
        if (u.length > 200000) { x.globalCompositeOperation = "destination-over"; x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); u = cv.toDataURL("image/jpeg", 0.85); }
        certSign = u; S.dirty = true; showCs(); toast("Signature added. Press Save changes.");
      }; im.onerror = () => toast("This image could not be read. Try another file.", "err"); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    $("#c_colr").onclick = () => { reset = true; $("#c_col").value = "#0b6e78"; S.dirty = true; };
    $("#c_save").onclick = async () => {
      const features = {}; window.FEATURES.forEach(f => { features[f.k] = $("#f_" + f.k).checked; });
      const d = { certName: $("#c_cn").value.trim().slice(0, 80), certSign, features, maintenance: { on: $("#c_mt").checked, msg: $("#c_mtm").value.trim() }, demoOn: $("#c_demo").checked, signupOn: $("#c_signup").checked, loginTitle: $("#c_lt").value.trim(), loginSub: $("#c_ls").value.trim(), themeColor: reset || $("#c_col").value === "#0b6e78" ? "" : $("#c_col").value };
      if (d.gaId && !/^G-[A-Z0-9]{6,}$/.test(d.gaId)) { toast("Analytics ID should look like G-XXXXXXXXXX", "err"); return; }
      try { await S.db.doc("app/settings").set(d, { merge: true }); S.app = { ...S.app, ...d }; S.dirty = false; successPop({ title: "Website updated ✓", msg: "The changes are live for all labs now." + (d.maintenance.on ? "\n\nMaintenance mode is ON: labs cannot work until you switch it off." : ""), actions: [{ label: "OK", primary: true }] }); render(); } catch (e) { toast(errMsg(e), "err"); }
    };
  }
};

/* ---------------- support inbox ---------------- */
S.supQ = S.supQ || { f: "open" };

// Delete a lab for good: its data, login, public report links. Done by the Cloudflare Worker (only for the admin).
function openDeleteLab(id) {
  const u = S.users.find(x => x.id === id) || {}, l = S.lic[id] || {}, nm = u.labName || u.email || l.email || "this lab";
  modal(`<h2 style="color:var(--bad,#b91c1c)">Delete lab for ever</h2>
    <p style="margin:0 0 6px"><b>${esc(nm)}</b><br><span class="small muted">${esc(u.email || l.email || "")} ${u.mobile ? "· " + esc(u.mobile) : ""}</span></p>
    <p class="small" style="margin:0 0 8px">This removes the lab's login, patients, reports, tests, expenses, staff, settings, plan and all its online report (QR) links. <b>It cannot be undone.</b> Payment records are kept for your accounts.</p>
    <label for="dl_t">Type <b>DELETE</b> to confirm<input id="dl_t" autocomplete="off" placeholder="DELETE"></label>
    <p class="small" id="dl_msg" style="margin:8px 0 0"></p>
    <div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="dl_no" type="button">Cancel</button><button class="btn danger" id="dl_ok" type="button" disabled>Delete lab</button></div>`);
  $("#dl_no").onclick = closeModal;
  const ok = $("#dl_ok"); $("#dl_t").oninput = e => { ok.disabled = e.target.value.trim() !== "DELETE"; };
  ok.onclick = async () => {
    ok.disabled = true; $("#dl_no").disabled = true; $("#dl_t").disabled = true; $("#dl_msg").style.color = ""; $("#dl_msg").textContent = "Deleting... please wait, do not close this page.";
    try {
      let j = {}, r, total = 0;
      for (let step = 1; step <= 80; step++) {   // the Worker does a part each time and says done:false until finished
        const tk = await S.auth.currentUser.getIdToken(true);
        r = await fetch(PAY_WORKER + "/admin/delete-lab", { method: "POST", headers: { authorization: "Bearer " + tk, "content-type": "application/json" }, body: JSON.stringify({ uid: id }) });
        j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) break;
        total += j.removed || 0; if (j.done) break;
        $("#dl_msg").textContent = "Deleting... " + total + " records removed so far. Please wait, do not close this page.";
      }
      if (!r.ok || !j.ok || !j.done) { $("#dl_no").disabled = false; ok.disabled = false; $("#dl_t").disabled = false; $("#dl_msg").style.color = "var(--bad,#b91c1c)"; $("#dl_msg").textContent = j.error || (r.status === 404 ? "The Worker is still the old version. Paste the new Worker code in Cloudflare and press Deploy, then try again." : "Could not finish. Press Delete lab again to continue."); return; }
      S.users = S.users.filter(x => x.id !== id); delete S.lic[id];
      closeModal(); toast("Lab deleted for ever"); if (location.hash === "#labs" || location.hash === "#dashboard") render();
    } catch (e) { $("#dl_no").disabled = false; ok.disabled = false; $("#dl_t").disabled = false; $("#dl_msg").style.color = "var(--bad,#b91c1c)"; $("#dl_msg").textContent = "Could not reach the Worker. Check the internet, and make sure the new Worker code is deployed in Cloudflare."; }
  };
}
// Fix login: change a lab's login email and/or set a temporary password (done by the Cloudflare Worker, only for the admin).
function openFixLogin(id, preEmail) {
  const u = S.users.find(x => x.id === id) || {};
    const gen = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", a = new Uint32Array(10); crypto.getRandomValues(a); return Array.from(a, v => c[v % c.length]).join(""); };
    modal(`<h2>Fix login</h2><p class="small muted">${esc(u.labName || "This lab")}<br>Now: <b>${esc(u.email || "")}</b></p>
      <label for="fx_em">New login email (leave empty to keep)<input id="fx_em" type="email" autocomplete="off" placeholder="correct@gmail.com" value="${esc(preEmail || "")}"></label>
      <label for="fx_pw" style="margin-top:8px">New temporary password (leave empty to keep)<input id="fx_pw" autocomplete="off" placeholder="at least 8 characters"></label>
      <div class="actions" style="margin-top:6px"><button class="btn ghost sm" id="fx_gen" type="button">Make a password</button></div>
      <p class="small muted" style="margin:6px 0 0">The lab will be logged out everywhere and must log in with the new details. Their data stays as it is. Ask them to change the password after login.</p>
      <p class="small" id="fx_msg" style="margin:8px 0 0"></p>
      <div class="actions" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" id="fx_no" type="button">Cancel</button><button class="btn" id="fx_ok" type="button">Save</button></div>`);
    $("#fx_gen").onclick = () => { $("#fx_pw").value = gen(); };
    $("#fx_no").onclick = closeModal;
    const ok = $("#fx_ok");
    const disarm = () => { delete ok.dataset.armed; ok.textContent = "Save"; $("#fx_msg").textContent = ""; };
    $("#fx_em").addEventListener("input", disarm); $("#fx_pw").addEventListener("input", disarm);
    $("#fx_gen").addEventListener("click", disarm);
    ok.onclick = async () => {
      const em = $("#fx_em").value.trim().toLowerCase(), pw = $("#fx_pw").value;
      if (!em && !pw) { toast("Type a new email or a new password.", "err"); return; }
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { toast("The new email does not look right.", "err"); return; }
      if (pw && pw.length < 8) { toast("Password must be at least 8 characters.", "err"); return; }
      if (!ok.dataset.armed) {   // first press only asks "sure?" inside this same box (a separate popup would replace this form)
        ok.dataset.armed = "1"; ok.textContent = "Yes, change it";
        $("#fx_msg").style.color = "var(--bad,#b91c1c)"; $("#fx_msg").textContent = "Change the login of " + (u.labName || "this lab") + (em ? " to " + em : "") + (pw ? " and set a new password" : "") + "? The lab will be logged out everywhere. Press the button again to confirm.";
        return;
      }
      const btn = ok; btn.disabled = true; $("#fx_msg").style.color = ""; $("#fx_msg").textContent = "Please wait...";
      try {
        const tk = await S.auth.currentUser.getIdToken(true);
        const r = await fetch(PAY_WORKER + "/admin/fix-login", { method: "POST", headers: { authorization: "Bearer " + tk, "content-type": "application/json" }, body: JSON.stringify({ uid: id, newEmail: em, newPassword: pw }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) { btn.disabled = false; $("#fx_msg").style.color = "var(--bad,#b91c1c)"; $("#fx_msg").textContent = j.error || (r.status === 404 ? "The Worker is still the old version. Paste the new Worker code in Cloudflare and Deploy." : "Could not change. Try again."); return; }
        const txt = "PathoSathi login\nWebsite: https://pathosathi.in\nEmail: " + (j.email || u.email) + (pw ? "\nPassword: " + pw : "\nPassword: (same as before)");
        modal(`<h2>Login changed ✔</h2><p class="small muted">Send this to the lab owner. Please do not share it with anyone else.</p><pre style="white-space:pre-wrap;background:var(--soft,#f1f5f6);padding:10px;border-radius:8px;user-select:all">${esc(txt)}</pre>${j.warning ? `<p class="small" style="color:#b45309">${esc(j.warning)}</p>` : ""}<div class="actions" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="fx_cp" type="button">Copy</button>${u.mobile ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(waLink(u.mobile, txt))}">WhatsApp</a>` : ""}<button class="btn" id="fx_done" type="button">Done</button></div>`);
        $("#fx_cp").onclick = async () => { try { await navigator.clipboard.writeText(txt); toast("Copied."); } catch (e) { toast("Select the text and copy it.", "warn"); } };
        $("#fx_done").onclick = closeModal;
      } catch (e) { btn.disabled = false; $("#fx_msg").style.color = "var(--bad,#b91c1c)"; $("#fx_msg").textContent = "Could not reach the Worker. Check the internet, and make sure the new Worker code is deployed in Cloudflare."; }
    };
}
views.support = {
  html() {
    const T = S.tickets || [], f = S.supQ.f;
    const list = T.filter(t => f === "all" ? true : f === "open" ? t.status !== "resolved" : t.status === "resolved");
    const openN = T.filter(t => t.status !== "resolved").length;
    return `<div class="top"><div><h1>Support Inbox</h1><div class="sub">${openN} open · messages sent by lab owners from Help &amp; Support</div></div></div>
      <div class="actions" style="margin-bottom:14px"><div class="seg" id="sf">${[["open", "Open"], ["resolved", "Resolved"], ["all", "All"]].map(([k, l]) => `<button type="button" data-k="${k}" class="${f === k ? "on" : ""}">${l}</button>`).join("")}</div></div>
      ${list.length ? list.map(t => `<section class="card" style="margin-bottom:12px"><div class="actions" style="justify-content:space-between"><div><b>${esc(t.labName || t.email)}</b> <span class="small muted">${esc(t.email || "")}${t.mobile ? " · " + esc(t.mobile) : ""}</span></div><span class="pill ${t.status === "resolved" ? "completed" : "pending"}">${t.status === "resolved" ? "Resolved" : t.reply ? "Replied" : "Open"}</span></div>
        <div class="small muted" style="margin:2px 0 6px">${esc(t.subject || "")} · ${esc(new Date(t.createdAt).toLocaleString("en-IN"))}</div>
        <p style="white-space:pre-line;margin:0 0 10px">${esc(t.message)}</p>
        ${t.kind ? `<div class="banner" style="margin-bottom:10px">${t.kind === "email" ? "Wants to change login email to <b>" + esc(t.newEmail || "") + "</b>" : "Wants a new temporary password"}. <button class="btn sm" data-fxt="${esc(t.uid)}" data-fxe="${esc(t.newEmail || "")}" type="button">Fix login</button></div>` : ""}
        ${t.reply ? `<div class="banner" style="background:var(--accent-soft);color:var(--ink);margin-bottom:10px"><b>Your reply:</b> ${esc(t.reply)}</div>` : ""}
        <label>Reply<textarea data-rt="${esc(t.id)}" rows="2" placeholder="Write a reply. The lab sees it on their Help &amp; Support page.">${esc(t.reply || "")}</textarea></label>
        <div class="actions" style="margin-top:8px"><button class="btn sm" data-send="${esc(t.id)}" type="button">Send reply</button>
          ${t.status === "resolved" ? `<button class="btn ghost sm" data-open="${esc(t.id)}" type="button">Re-open</button>` : `<button class="btn ghost sm" data-res="${esc(t.id)}" type="button">Mark resolved</button>`}
          ${t.mobile ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(t.mobile, "Namaste, aapke " + appName() + " support message ke baare me: "))}">WhatsApp</a>` : ""}</div></section>`).join("") : `<section class="card"><div class="empty">${f === "open" ? "No open messages. 🎉" : "Nothing here."}</div></section>`}`;
  },
  bind() {
    $$("[data-fxt]").forEach(b => b.onclick = () => openFixLogin(b.dataset.fxt, b.dataset.fxe));
    $$("#sf button").forEach(b => b.onclick = () => { S.supQ.f = b.dataset.k; render(); });
    $$("#view textarea").forEach(i => i.addEventListener("input", () => S.dirty = true));
    const upd = async (id, d, msg) => { try { await S.db.doc("support/" + id).update(d); S.dirty = false; toast(msg); } catch (e) { toast(errMsg(e), "err"); } };
    $$("[data-send]").forEach(b => b.onclick = () => { const id = b.dataset.send, v = $(`[data-rt="${id}"]`).value.trim(); if (!v) { toast("Write a reply first.", "err"); return; } upd(id, { reply: v, repliedAt: new Date().toISOString() }, "Reply sent"); });
    $$("[data-res]").forEach(b => b.onclick = () => upd(b.dataset.res, { status: "resolved" }, "Marked resolved"));
    $$("[data-open]").forEach(b => b.onclick = () => upd(b.dataset.open, { status: "open" }, "Re-opened"));
  }
};

/* ---------------- sales report ---------------- */
S.repQ = S.repQ || { m: "all" };
views.report = {
  html() {
    const SL = salesList(), months = [...new Set(SL.map(s => new Date(s.at).toISOString().slice(0, 7)))];
    const f = S.repQ.m, L = f === "all" ? SL : SL.filter(s => new Date(s.at).toISOString().slice(0, 7) === f);
    const tot = L.reduce((a, s) => a + s.amt, 0), online = L.filter(s => s.via.startsWith("Online")).reduce((a, s) => a + s.amt, 0);
    return `<div class="top"><div><h1>Sales Report</h1><div class="sub">Activation codes and online payments together</div></div><button class="btn ghost" id="rcsv" type="button">Download CSV</button></div>
      <div class="kpis">${kpiI("wallet", "c1", "Total sales", inr(tot), L.length + " sales")}${kpiI("bill", "c3", "Online", inr(online), "Cashfree")}${kpiI("key", "c6", "By code", inr(tot - online), "Sold by you")}${kpiI("check", "c2", "Average sale", inr(L.length ? tot / L.length : 0))}</div>
      <section class="card"><div class="actions" style="margin-bottom:12px"><label for="rm" style="flex-direction:row;align-items:center;gap:8px">Month <select id="rm" style="width:auto"><option value="all">All time</option>${months.map(m => `<option value="${m}" ${m === f ? "selected" : ""}>${new Date(m + "-15").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</option>`).join("")}</select></label></div>
        ${L.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Lab / email</th><th>Plan</th><th>Source</th><th class="num">Amount</th></tr></thead><tbody>${L.map(s => `<tr><td class="small">${esc(fmtD(s.at))}</td><td>${esc(s.lab || "-")}</td><td>${esc(s.plan)}</td><td class="small" style="font-family:var(--font-num)">${esc(s.via)}</td><td class="num"><b>${inr(s.amt)}</b></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No sales yet.</div>`}</section>`;
  },
  bind() {
    $("#rm").onchange = e => { S.repQ.m = e.target.value; render(); };
    $("#rcsv").onclick = () => { const f = S.repQ.m, L = salesList().filter(s => f === "all" || new Date(s.at).toISOString().slice(0, 7) === f); downloadCSV("sales.csv", [["Date", "Lab / email", "Plan", "Source", "Amount"], ...L.map(s => [fmtD(s.at), s.lab, s.plan, s.via, s.amt])]); };
  }
};

/* ---------------- online payments ---------------- */
// The same payment reference (UTR / order id) used by two different labs: only one of them can be the real payer.
const refKeys = p => [p.ref, p.paymentId].map(x => String(x || "").trim().toLowerCase()).filter(x => x.length >= 6);
const refClash = p => { const k = refKeys(p); return k.length ? (S.payments || []).filter(x => x.id !== p.id && (x.uid || "") !== (p.uid || "") && !["rejected", "reverted"].includes(x.status) && refKeys(x).some(y => k.includes(y))) : []; };
views.payments = {
  html() {
    const P = S.payments || [], pend = P.filter(p => p.status === "pending");
    const sum = P.filter(p => p.status === "approved").reduce((a, p) => a + (+p.amount || 0), 0);
    const row = p => `<tr><td class="small">${esc(fmtD(tsMs(p.createdAt)))}</td><td><b>${esc(p.labName || "-")}</b><div class="small muted">${esc(p.email || "")}${p.mobile ? " · " + esc(p.mobile) : ""}</div></td>
      <td>${esc(planLabel(+p.days || 0))}</td><td class="num"><b>${inr(p.amount)}</b></td>
      <td><span style="font-family:var(--font-num)">${esc(p.ref || p.paymentId || p.id)}</span><div class="small muted">${esc(p.paymentId || "")}</div>${refClash(p).length && p.status === "pending" ? `<div class="small" style="color:#b91c1c;font-weight:700;margin-top:4px">⚠ Same reference is also used by ${esc(refClash(p).map(x => x.labName || x.email || "another lab").join(", "))}. Only one can be the real payer. Check Cashfree before activating.</div>` : ""}</td>
      <td>${p.status === "pending" && !p.uid ? `<div class="small" style="color:#b45309;max-width:210px">No lab found for ${esc(p.email || p.mobile || "this payment")}. Match it with the lab's own entry below, then reject this one.</div><div class="actions" style="gap:6px"><button class="btn ghost sm" data-no="${esc(p.id)}" type="button">Reject</button></div>` : p.status === "pending" ? `${p.note ? `<div class="small" style="color:#b45309;max-width:230px;margin-bottom:6px">${esc(p.note)}</div>` : ""}<div class="actions" style="gap:6px;flex-wrap:nowrap"><button class="btn sm" data-ok="${esc(p.id)}" type="button">Activate plan</button><button class="btn ghost sm" data-no="${esc(p.id)}" type="button">Reject</button></div>` : `<span class="pill ${p.status === "approved" ? "completed" : "due"}">${p.status === "approved" ? (p.auto || p.autoApproved ? "Auto-activated" : "Activated") : p.status === "reverted" ? "Undone" : "Rejected"}</span>${p.status === "approved" && p.uid ? ` <button class="btn ghost sm" data-undo="${esc(p.id)}" type="button">Undo</button>` : ""}`}</td></tr>`;
    return `<div class="top"><div><h1>Payments</h1><div class="sub">${pend.length} waiting · ${inr(sum)} received online</div></div><button class="btn ghost" id="pcsv" type="button">Download CSV</button></div>
      ${pend.length ? `<div class="banner" style="background:#fff7e6;color:#7a4300;border-color:#f6d39a">Check each payment in your <a href="https://merchant.cashfree.com/" target="_blank" rel="noopener">Cashfree dashboard</a> (Transactions). Match the lab\'s <b>reference / Order ID</b> and the amount. If it shows <b>Success</b>, press <b>Activate plan</b>.</div>` : ""}
      <section class="card">${P.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Lab</th><th>Plan</th><th class="num">Amount</th><th>Reference (lab entered)</th><th></th></tr></thead><tbody>${P.map(row).join("")}</tbody></table></div>`
        : `<p class="muted" style="margin:0">No online payments yet. Add a Cashfree payment link to each plan in Plans &amp; Pricing. Labs then pay from their Plan &amp; Activation page.</p>`}</section>`;
  },
  bind() {
    $("#pcsv").onclick = () => downloadCSV("payments.csv", [["Date", "Lab", "Email", "Mobile", "Plan", "Amount", "Payment ID", "Status"], ...(S.payments || []).map(p => [fmtD(tsMs(p.createdAt)), p.labName || "", p.email || "", p.mobile || "", planLabel(+p.days || 0), p.amount || 0, p.paymentId || p.id, p.status])]);
    $$("[data-ok]").forEach(b => b.onclick = async () => {
      const p = S.payments.find(x => x.id === b.dataset.ok); if (!p) return;
      { const cl = refClash(p); if (cl.length && !(await confirmBox(`The same payment reference (${p.ref || p.paymentId}) is also used by: ${cl.map(x => (x.labName || x.email || "another lab") + " (" + x.status + ")").join(", ")}.\n\nOnly one lab can be the real payer. Open Cashfree, see whose email the payment shows, and activate only that lab.`, "I checked, activate", { title: "Same reference used twice" }))) return; }
      const dup = (S.payments || []).find(x => x.id !== p.id && x.uid === p.uid && (x.auto || x.autoApproved) && x.status === "approved" && +x.days === +p.days && Math.abs(tsMs(x.createdAt) - tsMs(p.createdAt)) < 24 * 3600 * 1000);
      if (dup && !(await confirmBox(`This lab's ${planLabel(+p.days)} payment was already activated automatically (order ${dup.paymentId}). Activating again would give the days twice. Continue only if the lab really paid twice.`, "Activate again", { title: "Already activated" }))) return;
      if (!(await confirmBox(`Activate the ${planLabel(+p.days)} plan for ${p.labName || p.email}?\n\nFirst check that payment ${p.paymentId} for ${inr(p.amount)} shows "Success" in Cashfree (reference ${p.ref || "-"}).`, "Activate plan", { title: "Activate plan?" }))) return;
      b.disabled = true;
      try {
        const cur = S.lic[p.uid], now = Date.now();
        const base = cur && !cur.suspended && tsMs(cur.validUntil) > now ? tsMs(cur.validUntil) : now;
        const until = base + (+p.days) * DAY;
        const batch = S.db.batch();
        batch.set(S.db.doc("licenses/" + p.uid), { code: "PAY-" + p.paymentId, days: +p.days, email: p.email || (cur && cur.email) || "", validUntil: firebase.firestore.Timestamp.fromMillis(until), activatedAt: firebase.firestore.FieldValue.serverTimestamp(), paid: true, suspended: false, trial: firebase.firestore.FieldValue.delete() }, { merge: true });   // merge: keeps the lab's feature switches
        batch.update(S.db.doc("payments/" + p.id), { status: "approved", approvedAt: firebase.firestore.FieldValue.serverTimestamp(), validUntil: firebase.firestore.Timestamp.fromMillis(until) });
        await batch.commit();
        successPop({ title: "Plan activated ✓", msg: `${p.labName || p.email} is active till ${fmtD(until)}.`, actions: [{ label: "OK", primary: true }] });
      } catch (e) { b.disabled = false; toast(errMsg(e), "err"); }
    });
    $$("[data-undo]").forEach(b => b.onclick = async () => {
      const p = S.payments.find(x => x.id === b.dataset.undo); if (!p || !p.uid) return;
      const cur = S.lic[p.uid]; if (!cur) { toast("This lab has no plan to change.", "warn"); return; }
      const nu = tsMs(cur.validUntil) - (+p.days) * DAY;
      if (!(await confirmBox(`Undo this activation?\n\n${planLabel(+p.days)} will be removed from ${p.labName || p.email}. Their plan will end on ${fmtD(nu)}.`, "Undo activation", { title: "Undo activation?" }))) return;
      try { const batch = S.db.batch(); batch.update(S.db.doc("licenses/" + p.uid), { validUntil: firebase.firestore.Timestamp.fromMillis(nu) }); batch.update(S.db.doc("payments/" + p.id), { status: "reverted", revertedAt: firebase.firestore.FieldValue.serverTimestamp() }); await batch.commit(); toast("Activation undone"); } catch (e) { toast(errMsg(e), "err"); }
    });
    $$("[data-no]").forEach(b => b.onclick = async () => {
      const p = S.payments.find(x => x.id === b.dataset.no); if (!p) return;
      if (!(await confirmBox(`Reject payment ${p.paymentId}? Use this only if the payment is not in your Cashfree dashboard.`, "Reject"))) return;
      try { await S.db.doc("payments/" + p.id).update({ status: "rejected", rejectedAt: firebase.firestore.FieldValue.serverTimestamp() }); toast("Payment marked as rejected"); } catch (e) { toast(errMsg(e), "err"); }
    });
  }
};

/* ---------------- notifications to labs ---------------- */
views.notify = {
  html() {
    const labs = (S.users || []).slice().sort((x, y) => String(x.labName || "").localeCompare(String(y.labName || ""))), lab = n => `${n.labName || "(no name)"} · ${n.email || ""}`;
    const to = S.notifyTo ? labs.find(x => x.id === S.notifyTo) : null;
    const list = (S.notifs || []).slice().sort((x, y) => tsMs(y.createdAt) - tsMs(x.createdAt));
    const who = n => n.to === "all" ? "All labs" : ((S.users || []).find(u => u.id === n.to) || {}).labName || n.to;
    return `<div class="top"><div><h1>Notifications</h1><div class="sub">Messages that labs see under the 🔔 bell on their website</div></div></div>
      <section class="card form" style="max-width:760px"><h2>Send a notification</h2>
        <label for="n_to">Send to<select id="n_to"><option value="all">All labs (everyone)</option>${labs.map(l => `<option value="${esc(l.id)}"${to && to.id === l.id ? " selected" : ""}>${esc(lab(l))}</option>`).join("")}</select></label>
        <label for="n_title">Title (short)<input id="n_title" maxlength="80" placeholder="e.g. Payment verification"></label>
        <label for="n_msg">Message<textarea id="n_msg" rows="4" maxlength="600" placeholder="Write the message the lab owner will read"></textarea></label>
        <div class="actions" style="flex-wrap:wrap"><span class="small muted">Quick text:</span>
          <button class="btn ghost sm" type="button" data-q="0">Payment verifying</button><button class="btn ghost sm" type="button" data-q="1">Plan activated</button><button class="btn ghost sm" type="button" data-q="2">Renewal reminder</button><button class="btn ghost sm" type="button" data-q="3">Plan corrected</button></div>
        <div class="actions"><button class="btn" id="n_send" type="button">Send notification</button></div>
      </section>
      <section class="card" style="margin-top:16px"><h2>Sent notifications</h2>${list.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>To</th><th>Message</th><th></th></tr></thead><tbody>${list.map(n => `<tr><td class="small">${esc(fmtD(tsMs(n.createdAt)))}</td><td>${esc(who(n))}</td><td>${n.title ? `<b>${esc(n.title)}</b><div class="small">${esc(n.message || "")}</div>` : esc(n.message || "")}</td><td><button class="btn danger sm" data-del="${esc(n.id)}" type="button">Delete</button></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted" style="margin:0">Nothing sent yet.</p>`}</section>`;
  },
  bind() {
    const Q = [["Payment received", "Your payment is being verified. Once it is verified, your plan days will be added automatically."], ["Plan activated", "Your payment is verified and the plan days have been added to your account. Thank you!"], ["Plan ending soon", "Your plan is about to end. Please renew from Plan & Activation so your lab keeps working without a break."], ["Plan corrected", "Your plan days were corrected by the software team. Please check the end date under Plan & Activation."]];
    $$("[data-q]").forEach(b => b.onclick = () => { const q = Q[+b.dataset.q]; $("#n_title").value = q[0]; $("#n_msg").value = q[1]; S.dirty = true; });
    ["n_to", "n_title", "n_msg"].forEach(id => $("#" + id).addEventListener("input", () => S.dirty = true));
    $("#n_send").onclick = async () => {
      const v = $("#n_to").value, msg = $("#n_msg").value.trim(), title = $("#n_title").value.trim();
      const to = v || "all";
      if (!msg) { toast("Write the message first.", "err"); return; }
      if (to === "all" && !(await confirmBox("Send this to ALL labs?", "Send", { title: "Send to everyone?" }))) return;
      try { await S.db.collection("notifications").add({ to, title, message: msg, createdAt: firebase.firestore.FieldValue.serverTimestamp(), by: (S.user && S.user.email) || "" }); S.dirty = false; S.notifyTo = null; toast("Notification sent"); render(); } catch (e) { toast(errMsg(e), "err"); }
    };
    $$("[data-del]").forEach(b => b.onclick = async () => { if (!(await confirmBox("Delete this notification? Labs will no longer see it.", "Delete"))) return; try { await S.db.doc("notifications/" + b.dataset.del).delete(); toast("Deleted"); } catch (e) { toast(errMsg(e), "err"); } });
  }
};

/* ---------------- coupons ---------------- */
views.coupons = {
  html() {
    const C = Array.isArray(S.app.coupons) ? S.app.coupons : [], used = c => (S.payments || []).filter(p => p.coupon === c && p.status !== "rejected").length;
    return `<div class="top"><div><h1>Coupons</h1><div class="sub">Discount codes labs type on the Plan page before paying online</div></div></div>
      <section class="card form" style="max-width:760px"><h2>New coupon</h2>
        <div class="row">
          <label for="cp_code">Code<input id="cp_code" placeholder="e.g. FIRST500" maxlength="20" style="text-transform:uppercase"></label>
          <label for="cp_type">Type<select id="cp_type"><option value="percent">Percent off (%)</option><option value="flat">Flat amount off (₹)</option></select></label>
          <label for="cp_val">Value<input id="cp_val" type="number" min="1" step="any" placeholder="e.g. 20"></label>
          <label for="cp_until">Valid till (optional)<input id="cp_until" type="date"></label>
        </div>
        <div class="actions"><button class="btn" id="cp_add" type="button">Add coupon</button></div>
        <p class="small muted" style="margin:8px 0 0">Coupons work for online payment only. For codes you sell yourself, just set the price when you make the code. The coupon list is stored with the public website settings, so give codes only to people you want to use them.</p>
      </section>
      <section class="card" style="margin-top:16px"><h2>Your coupons</h2>
        ${C.length ? `<div class="tbl-wrap"><table><thead><tr><th>Code</th><th>Discount</th><th>Valid till</th><th>Times used</th><th></th></tr></thead><tbody>${C.map((c, i) => `<tr><td class="num" style="text-align:left"><b>${esc(c.code)}</b>${c.off ? ' <span class="pill">Off</span>' : ""}</td><td>${c.type === "flat" ? inr(c.value) : (+c.value || 0) + "%"}</td><td class="small">${c.until ? esc(fmtD(new Date(c.until + "T23:59:59").getTime())) : "No end"}</td><td>${used(c.code)}</td>
          <td><div class="actions"><button class="btn ghost sm" data-ct="${i}" type="button">${c.off ? "Turn on" : "Turn off"}</button><button class="btn danger sm" data-cd="${i}" type="button">Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No coupons yet.</div>`}
      </section>`;
  },
  bind() {
    const save = async list => { try { await S.db.doc("app/settings").set({ coupons: list }, { merge: true }); S.app = { ...S.app, coupons: list }; render(); return true; } catch (e) { toast(errMsg(e), "err"); return false; } };
    const C = () => (Array.isArray(S.app.coupons) ? S.app.coupons : []).map(x => ({ ...x }));
    $("#cp_add").onclick = async () => {
      const code = $("#cp_code").value.trim().toUpperCase(), type = $("#cp_type").value, value = +$("#cp_val").value, until = $("#cp_until").value;
      if (!/^[A-Z0-9]{3,20}$/.test(code)) { toast("Code: 3 to 20 letters or numbers, no spaces.", "err"); return; }
      if (!(value > 0) || (type === "percent" && value > 90)) { toast(type === "percent" ? "Percent must be between 1 and 90." : "Enter the discount amount.", "err"); return; }
      const L = C(); if (L.some(x => x.code === code)) { toast("This code already exists.", "err"); return; }
      L.push({ code, type, value, until: until || "", off: false }); if (await save(L)) toast("Coupon added");
    };
    $$("[data-ct]").forEach(b => b.onclick = () => { const L = C(); L[+b.dataset.ct].off = !L[+b.dataset.ct].off; save(L); });
    $$("[data-cd]").forEach(b => b.onclick = async () => { if (!(await confirmBox("Delete this coupon?"))) return; const L = C(); L.splice(+b.dataset.cd, 1); save(L); });
  }
};

/* ---------------- agents / referral commission ---------------- */
const agOf = u => { if (u.agentId) return u.agentId; if (u.agentId === "") return ""; const r = String(u.agentRef || "").replace(/\D/g, "").slice(-10); const a = r.length === 10 ? (S.agents || []).find(x => String(x.mobile || "") === r) : null; return a ? a.id : ""; };
views.agents = {
  html() {
    const A = S.agents || [], SL = salesList();
    const stat = a => { const ids = new Set(S.users.filter(u => agOf(u) === a.id).map(u => u.id)), sales = SL.filter(s => s.uid && ids.has(s.uid)), tot = sales.reduce((x, s) => x + s.amt, 0), earn = Math.round(tot * (+a.percent || 0) / 100); return { labs: ids.size, tot, earn, paid: +a.paid || 0 }; };
    return `<div class="top"><div><h1>Agents</h1><div class="sub">People who bring you labs, and the commission you owe them</div></div></div>
      <section class="card form" style="max-width:760px"><h2>Add agent</h2>
        <div class="row">
          <label for="ag_name">Name<input id="ag_name" maxlength="60"></label>
          <label for="ag_mob">Mobile<input id="ag_mob" inputmode="numeric" maxlength="10" placeholder="10 digits"></label>
          <label for="ag_pct">Commission %<input id="ag_pct" type="number" min="1" max="80" step="any" placeholder="e.g. 10"></label>
        </div>
        <div class="actions"><button class="btn" id="ag_add" type="button">Add agent</button></div>
        <p class="small muted" style="margin:8px 0 0">After adding, open <b>Labs</b>, press <b>Agent</b> on a lab and choose the agent. Commission is counted on that lab's activation codes and online payments.</p>
      </section>
      <section class="card" style="margin-top:16px"><h2>Commission</h2>
        ${A.length ? `<div class="tbl-wrap"><table><thead><tr><th>Agent</th><th>Labs</th><th class="num">Sales</th><th class="num">Commission</th><th class="num">Paid</th><th class="num">To pay</th><th></th></tr></thead><tbody>${A.map(a => { const t = stat(a); return `<tr><td><b>${esc(a.name)}</b><div class="small muted">${esc(a.mobile || "")} · ${+a.percent || 0}%</div></td><td>${t.labs}</td><td class="num">${inr(t.tot)}</td><td class="num">${inr(t.earn)}</td><td class="num">${inr(t.paid)}</td><td class="num"><b>${inr(Math.max(0, t.earn - t.paid))}</b></td>
          <td><div class="actions"><button class="btn ghost sm" data-pay="${esc(a.id)}" type="button">Record payout</button>${a.mobile ? `<a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(waLink(a.mobile, "Namaste " + a.name + ", aapka commission " + inr(Math.max(0, t.earn - t.paid)) + " baaki hai. Shukriya!"))}">WhatsApp</a>` : ""}<button class="btn danger sm" data-del="${esc(a.id)}" type="button">Delete</button></div></td></tr>`; }).join("")}</tbody></table></div>` : `<div class="empty">No agents yet.</div>`}
      </section>`;
  },
  bind() {
    $("#ag_add").onclick = async () => {
      const name = $("#ag_name").value.trim(), mobile = $("#ag_mob").value.replace(/\D/g, ""), percent = +$("#ag_pct").value;
      if (!name) { toast("Enter the agent's name.", "err"); return; } if (mobile && mobile.length !== 10) { toast("Mobile must be 10 digits.", "err"); return; } if (!(percent > 0 && percent <= 80)) { toast("Commission must be 1 to 80 percent.", "err"); return; }
      try { await S.db.collection("agents").add({ name, mobile, percent, paid: 0, createdAt: firebase.firestore.FieldValue.serverTimestamp() }); toast("Agent added"); } catch (e) { toast(errMsg(e), "err"); }
    };
    $$("[data-pay]").forEach(b => b.onclick = () => {
      const a = (S.agents || []).find(x => x.id === b.dataset.pay); if (!a) return;
      modal(`<h2>Payout to ${esc(a.name)}</h2><label for="po">Amount paid now (₹)<input id="po" type="number" min="1" step="any"></label><div class="actions" style="justify-content:flex-end;margin-top:12px"><button class="btn ghost" id="poNo" type="button">Cancel</button><button class="btn" id="poYes" type="button">Save</button></div>`);
      $("#poNo").onclick = closeModal;
      $("#poYes").onclick = async () => { const v = +$("#po").value; if (!(v > 0)) { toast("Enter the amount.", "err"); return; } closeModal(); try { await S.db.doc("agents/" + a.id).update({ paid: (+a.paid || 0) + v }); toast("Payout recorded"); } catch (e) { toast(errMsg(e), "err"); } };
    });
    $$("[data-del]").forEach(b => b.onclick = async () => { if (!(await confirmBox("Delete this agent? Labs keep working, but commission for this agent will no longer show."))) return; try { await S.db.doc("agents/" + b.dataset.del).delete(); toast("Agent deleted"); } catch (e) { toast(errMsg(e), "err"); } });
  }
};

/* ---------------- printable invoice for a sale ---------------- */
function openInvoice(s) {
  const A = S.app || {}, biz = A.bizName || appName(), no = "INV-" + new Date(s.at).toISOString().slice(0, 10).replace(/-/g, "") + "-" + String(s.id || "").slice(-5).toUpperCase();
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(no)}</title><style>body{font:14px Arial,sans-serif;margin:30px;color:#111;max-width:720px}h1{font-size:22px;margin:0}.r{text-align:right}table{width:100%;border-collapse:collapse;margin-top:18px}th,td{padding:9px 10px;border-bottom:1px solid #ddd;text-align:left}th{background:#f1f5f5}.tot{font-size:16px;font-weight:bold}small{color:#666}@media print{body{margin:10mm}}</style></head><body>
  <div style="display:flex;justify-content:space-between"><div><h1>${esc(biz)}</h1><small>${esc(A.bizAddress || "")}<br>${esc([A.supportPhone, A.supportEmail].filter(Boolean).join(" · "))}${A.gstin ? "<br>GSTIN: " + esc(A.gstin) : ""}</small></div><div class="r"><b>INVOICE</b><br>${esc(no)}<br><small>Date: ${esc(fmtD(s.at))}</small></div></div>
  <p style="margin-top:22px"><small>Billed to</small><br><b>${esc(s.lab || "-")}</b></p>
  <table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody><tr><td>${esc(appName())} software subscription (${esc(s.plan)})<br><small>${esc(s.via)}</small></td><td class="r">${inr(s.amt)}</td></tr><tr><td class="tot r">Total paid</td><td class="tot r">${inr(s.amt)}</td></tr></tbody></table>
  <p style="margin-top:26px"><small>This is a computer generated invoice and needs no signature. Thank you for choosing ${esc(appName())}.</small></p>
  <script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const w = window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank"); if (!w) toast("Please allow pop-ups to print the invoice.", "err");
}
(function () {
  const h0 = views.report.html, b0 = views.report.bind;
  views.report.html = function () {
    const base = h0.apply(this, arguments), f = S.repQ.m, SL = salesList(), L = (f === "all" ? SL : SL.filter(s => new Date(s.at).toISOString().slice(0, 7) === f)).slice(0, 60);
    return base + `<section class="card" style="margin-top:16px"><h2>Invoices</h2><p class="small muted" style="margin:-6px 0 8px">Press Invoice to print or save as PDF a bill for the lab. Shows the latest 60 of the month chosen above.</p>${L.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Lab</th><th class="num">Amount</th><th></th></tr></thead><tbody>${L.map((s, i) => `<tr><td class="small">${esc(fmtD(s.at))}</td><td>${esc(s.lab || "-")}</td><td class="num">${inr(s.amt)}</td><td><button class="btn ghost sm" data-inv="${i}" type="button">Invoice</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No sales.</div>`}</section>`;
  };
  views.report.bind = function () {
    b0.apply(this, arguments);
    const f = S.repQ.m, SL = salesList(), L = (f === "all" ? SL : SL.filter(s => new Date(s.at).toISOString().slice(0, 7) === f)).slice(0, 60);
    $$("[data-inv]").forEach(b => b.onclick = () => openInvoice(L[+b.dataset.inv]));
  };
})();

/* ---------------- plans & pricing ---------------- */
const DUR = [[30, "1 month"], [90, "3 months"], [180, "6 months"], [365, "1 year"], [730, "2 years"]];
function planCardsHtml(plans) {
  const P = plans.filter(p => +p.days > 0 && +p.price > 0).sort((a, b) => a.days - b.days);
  if (!P.length) return `<p class="muted" style="margin:0">No plans yet. Add a plan with a price.</p>`;
  const pop = P.find(p => p.popular) || (P.length > 1 ? P.reduce((a, p) => (p.price / p.days < a.price / a.days ? p : a), P[0]) : null);
  return `<div class="plangrid">${P.map(p => { const off = +p.mrp > +p.price ? Math.round((1 - p.price / p.mrp) * 100) : 0; return `<div class="plancard${p === pop ? " best" : ""}">${p === pop ? `<span class="ptag">${p.popular ? "Most popular" : "Best value"}</span>` : ""}
    <div class="pname">${esc(p.name || planLabel(+p.days))}</div><div class="pprice">₹${esc(p.price)}${off ? ` <s>₹${esc(p.mrp)}</s>` : ""}</div>
    <div class="pper">₹${Math.round(p.price / (p.days / 30))} / month · ${esc(planLabel(+p.days))}${off ? ` · <b style="color:#15803d">${off}% off</b>` : ""}</div>${p.note ? `<div class="pnote">${esc(p.note)}</div>` : ""}
    <span class="btn wide" style="pointer-events:none">Subscribe &amp; pay</span></div>`; }).join("")}</div>`;
}
views.plans = {
  html() {
    if (!S.planDraft) S.planDraft = (Array.isArray(S.app.plans) && S.app.plans.length ? S.app.plans : [{ days: 30, price: "" }, { days: 180, price: "" }, { days: 365, price: "" }]).map(p => ({ ...p }));
    const P = S.planDraft, pk = p => (p.kind === "renew" ? "renew" : "new");
    const row = (p, i, kind) => `<tr>
      <td><input data-i="${i}" data-k="name" value="${esc(p.name || "")}" placeholder="${esc(planLabel(+p.days || 30))}"></td>
      <td><select data-i="${i}" data-k="days">${DUR.map(([d, l]) => `<option value="${d}"${+p.days === d ? " selected" : ""}>${l}</option>`).join("")}${p.days && !DUR.some(x => x[0] === +p.days) ? `<option value="${esc(p.days)}" selected>${esc(p.days)} days</option>` : ""}</select></td>
      <td><input data-i="${i}" data-k="price" type="number" min="1" value="${esc(p.price || "")}" placeholder="e.g. 499"></td>
      <td><input data-i="${i}" data-k="mrp" type="number" min="0" value="${esc(p.mrp || "")}" placeholder="optional"></td>
      <td><input data-i="${i}" data-k="note" value="${esc(p.note || "")}" placeholder="e.g. Diwali offer"></td>
      <td><input data-i="${i}" data-k="payLink" type="url" value="${esc(p.payLink || "")}" placeholder="https://payments.cashfree.com/forms/..." style="min-width:230px"></td>
      <td style="text-align:center"><input type="radio" name="pop_${kind}" data-pop="${i}"${p.popular ? " checked" : ""} aria-label="Most popular"></td>
      <td><button class="btn danger sm" type="button" data-rm="${i}" aria-label="Remove plan">✕</button></td></tr>`;
    const KIND = { new: ["Activation plans (new labs)", "Shown to labs that just registered or are on the free demo. This is their first purchase."], renew: ["Renewal plans (existing labs)", "Shown to labs that already have a paid plan, so they can renew. Make these cheaper if you want to reward loyal labs."] };
    const sect = kind => { const idx = P.map((p, i) => [p, i]).filter(([p]) => pk(p) === kind), n = idx.length;
      return `<section class="card form" style="margin-top:16px">
        <h2>${KIND[kind][0]}</h2><p class="small muted" style="margin:-6px 0 8px">${KIND[kind][1]}</p>
        <div class="tbl-wrap"><table class="plans" data-kind="${kind}"><thead><tr><th>Plan name</th><th>Duration</th><th>Price (₹)</th><th>Old price (₹)</th><th>Offer text</th><th>Cashfree payment link</th><th>Popular</th><th></th></tr></thead><tbody>${idx.map(([p, i]) => row(p, i, kind)).join("")}</tbody></table></div>
        <div class="actions"><button class="btn ghost sm" data-add="${kind}" type="button"${n >= 6 ? " disabled" : ""}>+ Add plan</button><span class="small muted">Old price shows crossed out with "% off". Leave price empty to hide a plan.</span></div>
        <h3 style="margin:16px 0 8px;font-size:14px">How labs will see it</h3><div id="plPrev_${kind}">${planCardsHtml(P.filter(p => pk(p) === kind))}</div>
      </section>`; };
    return `<div class="top"><div><h1>Plans &amp; Pricing</h1><div class="sub">New labs see the Activation plans. Labs that already have a paid plan see the Renewal plans.</div></div>
        <div class="actions" style="margin:0"><a class="btn ghost" href="${labUrl()}#activate" target="_blank" rel="noopener">Open lab website</a><button class="btn" id="pl_save" type="button">Save plans</button></div></div>
      ${sect("new")}${sect("renew")}
      <section class="card form" style="margin-top:16px;max-width:720px">
        <h2>Online payment (Cashfree)</h2>
        <p class="small muted" style="margin:0 0 6px"><b>How to set up (no secret key needed on the website):</b></p>
        <ol class="small muted" style="margin:0;padding-left:18px;line-height:1.6"><li>Cashfree dashboard → <b>Payment Forms</b> or <b>Payment Links</b> → create one for each plan with the <b>same amount</b> as the price above.</li><li>Copy the link (starts with https://) and paste it in the "Cashfree payment link" column of that plan.</li><li>Save plans. Labs now see "Subscribe &amp; pay" for that plan. A plan without a link shows "Buy this plan" and opens WhatsApp.</li><li>After a lab pays and enters the reference, it appears in <b>Payments</b>. Check it in Cashfree and press <b>Activate plan</b>.</li></ol>
        <p class="small muted" style="margin:8px 0 0">Coupons do not apply to plans with a payment link (the link has a fixed amount). Never put the Cashfree Secret Key anywhere on this website.</p>
      </section>`;
  },
  bind() {
    const P = S.planDraft, pk = p => (p.kind === "renew" ? "renew" : "new");
    const prev = () => ["new", "renew"].forEach(k => { const el = $("#plPrev_" + k); if (el) el.innerHTML = planCardsHtml(P.filter(p => pk(p) === k)); });
    $$("table.plans [data-k]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { S.dirty = true; const p = P[+el.dataset.i], k = el.dataset.k; p[k] = ["days", "price", "mrp"].includes(k) ? (+el.value || "") : el.value; prev(); }));
    $$("table.plans [data-pop]").forEach(el => el.onchange = () => { S.dirty = true; const kind = pk(P[+el.dataset.pop]); P.forEach((p, i) => { if (pk(p) !== kind) return; if (+el.dataset.pop === i) p.popular = true; else delete p.popular; }); prev(); });
    $$("table.plans [data-rm]").forEach(b => b.onclick = () => { S.dirty = true; P.splice(+b.dataset.rm, 1); render(); });
    $$("[data-add]").forEach(b => b.onclick = () => { S.dirty = true; const kind = b.dataset.add, used = P.filter(p => pk(p) === kind).map(p => +p.days); P.push({ days: (DUR.find(d => !used.includes(d[0])) || DUR[0])[0], price: "", ...(kind === "renew" ? { kind: "renew" } : {}) }); render(); });
    $("#pl_save").onclick = async () => {
      const badLink = P.find(p => p.payLink && String(p.payLink).trim() && !/^https:\/\/[^\s"'<>]+$/i.test(String(p.payLink).trim()));
      if (badLink) { toast("A Cashfree payment link must start with https:// and have no spaces.", "err"); return; }
      const plans = P.filter(p => +p.days > 0 && +p.price > 0).map(p => ({ days: +p.days, price: +p.price, ...(p.name && p.name.trim() ? { name: p.name.trim() } : {}), ...(+p.mrp > +p.price ? { mrp: +p.mrp } : {}), ...(p.note && p.note.trim() ? { note: p.note.trim() } : {}), ...(p.popular ? { popular: true } : {}), ...(p.kind === "renew" ? { kind: "renew" } : {}), ...(p.payLink && String(p.payLink).trim() ? { payLink: String(p.payLink).trim() } : {}) }));
      if (!plans.length && !(await confirmBox("No plan has a price. Labs will not see any plan to buy. Save anyway?", "Save"))) return;
      try {
        await S.db.doc("app/settings").set({ plans }, { merge: true });
        S.app = { ...S.app, plans }; S.planDraft = null; S.dirty = false;
        successPop({ title: "Plans saved ✓", msg: `${plans.length} plan${plans.length === 1 ? "" : "s"} now show on every lab's Plan & Activation page.`, actions: [{ label: "OK", primary: true }] });
        render();
      } catch (e) { toast(errMsg(e), "err"); }
    };
  }
};

/* ---------------- software settings ---------------- */
views.settings = {
  html() {
    const A = S.app;
    return `<div class="top"><div><h1>Software Settings</h1><div class="sub">Shown on the lab website for every customer</div></div></div>
      <section class="card" id="bk_card" style="max-width:720px;margin-bottom:16px"><h2 style="margin:0 0 4px;font-size:18px">Backup of all labs</h2>
        <p class="small muted" style="margin:0 0 10px">Download a copy of everything (all labs, patients, reports, plans, payments) to your own computer. Keep it in a safe place, for example a pen drive and Google Drive. Do this every week.</p>
        <button class="btn" id="bk_all" type="button">Download full backup</button> <span class="small muted" id="bk_msg"></span></section>
      <section class="card form" style="max-width:720px">
        <div class="sigup" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:6px">
          <div id="a_logoBox" style="width:84px;height:84px;border:1px solid var(--line,#d8e0e0);border-radius:14px;display:grid;place-items:center;overflow:hidden;background:#fff">${appLogo() ? `<img src="${appLogo()}" alt="Logo" style="width:100%;height:100%;object-fit:contain">` : "No logo"}</div>
          <div><b>Software logo</b><div class="small muted" style="margin:2px 0 8px">Shown on the login page, the top-left of this console, the labs' screens and the browser tab. Labs without their own logo also use it on reports.</div>
            <input type="file" id="a_logoFile" accept="image/png,image/jpeg,image/webp" style="display:none"><button class="btn ghost sm" id="a_logoPick" type="button">Upload logo</button> <button class="btn ghost sm" id="a_logoDef" type="button">Use default logo</button></div>
        </div>
        <label for="a_name">Software name (login page and messages)<input id="a_name" value="${esc(A.appName || "")}" placeholder="${esc(window.APP_NAME || "PathoSathi")}"></label>
        <div class="row">
          <label for="a_phone">Call number (only shown, not a link)<input id="a_phone" value="${esc(A.supportPhone || "")}" placeholder="e.g. 9876543210" inputmode="numeric" maxlength="10"></label>
          <label for="a_wa">WhatsApp number (opens WhatsApp on click)<input id="a_wa" value="${esc(A.supportWa || "")}" placeholder="e.g. 9876543210" inputmode="numeric" maxlength="10"></label>
          <label for="a_price">Price shown to customers<input id="a_price" value="${esc(A.priceText || "")}" placeholder="e.g. ₹2999 / year"></label>
        </div>
        <label for="a_hours">Support hours (shown on the login page, Help page and policies)<input id="a_hours" maxlength="80" value="${esc(A.supportHours || "")}" placeholder="e.g. Mon–Sat, 10 am – 7 pm (Sunday closed)"></label>
        <div class="row">
          <label for="a_biz">Business / company name (shown in policies)<input id="a_biz" value="${esc(A.bizName || "")}" placeholder="e.g. Kumar Software Solutions"></label>
          <label for="a_gst">GSTIN for invoices (optional)<input id="a_gst" maxlength="20" value="${esc(A.gstin || "")}" placeholder="e.g. 09ABCDE1234F1Z5"></label>
          <label for="a_mail">Support email (shown in policies)<input id="a_mail" type="email" value="${esc(A.supportEmail || "")}" placeholder="support@example.com"></label>
        </div>
        <label for="a_ga">Google Analytics ID (optional, like G-XXXXXXXXXX. Only page names are tracked, never patient data)<input id="a_ga" value="${esc(A.gaId || "")}" placeholder="G-XXXXXXXXXX"></label>
        <label for="a_addr">Business address (shown in policies)<input id="a_addr" value="${esc(A.bizAddress || "")}" placeholder="Shop / office address, city, state, PIN"></label>
        <p class="small muted" style="margin:0">Your policy pages: <a target="_blank" rel="noopener" href="${esc(labUrl() + "privacy.html")}">Privacy</a> · <a target="_blank" rel="noopener" href="${esc(labUrl() + "terms.html")}">Terms</a> · <a target="_blank" rel="noopener" href="${esc(labUrl() + "refund.html")}">Refund</a>. Give these links to Cashfree.</p>
        <p class="small muted" style="margin:0">Plans, prices and online payment are on the <a href="#plans">Plans &amp; Pricing</a> page.</p>
        <label for="a_notice">Notice for all labs (shown at the top of their screen, leave empty for none)<textarea id="a_notice" placeholder="e.g. New feature: WhatsApp report message. Diwali offer: 2 years at the price of 1!">${esc(A.notice || "")}</textarea></label>
        <div><button class="btn" id="a_save" type="button">Save settings</button></div>
      </section>`;
  },
  bind() {
    $("#bk_all").onclick = async () => {
      const b = $("#bk_all"), msg = $("#bk_msg"); b.disabled = true;
      const LAB_COLS = ["cases", "tests", "packages", "doctors", "items", "stockin", "stocklog", "expenses", "bookings", "staff", "config", "regs"];
      const out = { app: "backup", takenAt: new Date().toISOString(), by: S.user.email, top: {}, labs: {} };
      try {
        for (const c of ["app", "users", "licenses", "payments", "support", "codes", "staffLinks"]) {
          msg.textContent = "Reading " + c + "…"; out.top[c] = {};
          try { (await S.db.collection(c).get()).forEach(d => { out.top[c][d.id] = d.data(); }); } catch (e) { out.top[c] = { _error: e.code || e.message }; }
        }
        const uids = Object.keys(out.top.users || {}); let n = 0;
        for (const uid of uids) {
          n++; msg.textContent = "Lab " + n + " of " + uids.length + "…"; out.labs[uid] = {};
          for (const col of LAB_COLS) { try { const q = await S.db.collection("labs/" + uid + "/" + col).get(); if (q.size) { out.labs[uid][col] = {}; q.forEach(d => { out.labs[uid][col][d.id] = d.data(); }); } } catch (e) { } }
        }
        const blob = new Blob([JSON.stringify(out)], { type: "application/json" }), u = URL.createObjectURL(blob), el = document.createElement("a");
        el.href = u; el.download = "Full_backup_" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(el); el.click(); setTimeout(() => { URL.revokeObjectURL(u); el.remove(); }, 800);
        msg.textContent = "Done: " + uids.length + " labs saved."; toast("Backup downloaded");
      } catch (e) { msg.textContent = ""; toast("Backup failed: " + (e.message || e.code), "err"); }
      b.disabled = false;
    };
    $$("#view input, #view textarea").forEach(i => i.addEventListener("input", () => S.dirty = true));
    let logoDraft = S.app.appLogo || "";
    const showLogo = () => { const u = safeImg(logoDraft) || window.APP_LOGO || ""; $("#a_logoBox").innerHTML = u ? `<img src="${u}" alt="Logo" style="width:100%;height:100%;object-fit:contain">` : "No logo"; };
    $("#a_logoPick").onclick = () => $("#a_logoFile").click();
    $("#a_logoDef").onclick = () => { logoDraft = ""; S.dirty = true; showLogo(); toast("Default logo selected. Press Save settings."); };
    $("#a_logoFile").onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type)) { toast("Choose a PNG or JPG image.", "err"); return; } if (f.size > 8e6) { toast("This image is too big. Choose one under 8 MB.", "err"); return; }
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => {
        const k = Math.min(1, 320 / Math.max(im.width, im.height)), w = Math.max(1, Math.round(im.width * k)), h = Math.max(1, Math.round(im.height * k));
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h; cv.getContext("2d").drawImage(im, 0, 0, w, h);
        logoDraft = f.type === "image/jpeg" ? cv.toDataURL("image/jpeg", 0.9) : cv.toDataURL("image/png");
        if (logoDraft.length > 300000) logoDraft = cv.toDataURL("image/jpeg", 0.8);
        S.dirty = true; showLogo(); toast("Logo added. Press Save settings.");
      }; im.onerror = () => toast("This image could not be read. Try another file.", "err"); im.src = rd.result; };
      rd.readAsDataURL(f);
    };
    $("#a_save").onclick = async () => {
      { const w = $("#a_wa").value.replace(/\D/g, ""); if (w && w.length < 10) { toast("WhatsApp number must be 10 digits.", "err"); $("#a_wa").focus(); return; } }
      { const ph = $("#a_phone").value.replace(/\D/g, ""); if (ph && ph.length !== 10) { toast("Support mobile must be exactly 10 digits.", "err"); return; } $("#a_phone").value = ph; }
      const d = { appLogo: safeImg(logoDraft), appName: $("#a_name").value.trim(), supportPhone: $("#a_phone").value.trim(), supportWa: $("#a_wa").value.replace(/\D/g, "").slice(-10), supportHours: $("#a_hours").value.trim(), gstin: $("#a_gst").value.trim().toUpperCase(), priceText: $("#a_price").value.trim(), bizName: $("#a_biz").value.trim(), supportEmail: $("#a_mail").value.trim(), gaId: $("#a_ga").value.trim().toUpperCase(), bizAddress: $("#a_addr").value.trim(), notice: $("#a_notice").value.trim() };
      try { await S.db.doc("app/settings").set(d, { merge: true }); S.app = { ...S.app, ...d }; S.dirty = false; toast("Settings saved"); render(); } catch (e) { toast(errMsg(e), "err"); }
    };
  }
};

/* ---------------- tools ---------------- */
views.tools = {
  html() {
    return `<div class="top"><div><h1>Tools</h1></div></div>
      <div class="stack" style="max-width:720px">
        <section class="card"><h2>Links</h2>
          <p class="small" style="margin:0 0 6px">Lab website (send this to customers):</p>
          <div class="actions"><input readonly value="${esc(labUrl())}" id="lu" style="max-width:420px"><button class="btn ghost sm" id="luc" type="button">Copy</button></div>
          <p class="small" style="margin:12px 0 6px">Admin console (only for you):</p>
          <div class="actions"><input readonly value="${esc(location.origin + location.pathname)}" style="max-width:420px"></div>
        </section>
        <section class="card"><h2>Copy my old data</h2>
          <p class="small muted" style="margin-top:-6px">Patients, tests and lab settings saved before version 5 are in the old place. This copies them into your own lab account (the one you use on the lab website with this email).</p>
          <button class="btn ghost sm" id="migrate" type="button">Copy old data into my lab</button>
        </section>
      </div>`;
  },
  bind() {
    $("#luc").onclick = async () => { try { await navigator.clipboard.writeText(labUrl()); toast("Link copied"); } catch (e) { toast("Copy failed", "err"); } };
    $("#migrate").onclick = async () => {
      if (!(await confirmBox("Copy old patients, tests and lab settings into your lab account? Items with the same ID will be overwritten.", "Copy"))) return;
      $("#migrate").disabled = true;
      const base = "labs/" + S.user.uid + "/";
      try {
        let count = 0;
        for (const col of ["cases", "tests"]) {
          const snap = await S.db.collection(col).get();
          for (let i = 0; i < snap.docs.length; i += 400) { const b = S.db.batch(); snap.docs.slice(i, i + 400).forEach(d => { b.set(S.db.doc(base + col + "/" + d.id), d.data()); count++; }); await b.commit(); }
        }
        const cfg = await S.db.doc("config/lab").get();
        if (cfg.exists) { await S.db.doc(base + "config/lab").set(cfg.data()); count++; }
        toast(count ? count + " items copied. Open the lab website to see them." : "No old data found");
      } catch (e) { toast(errMsg(e), "err"); }
      $("#migrate").disabled = false;
    };
  }
};

/* ---------------- init ---------------- */
render();
(function init() {
  const cfg = window.FIREBASE_CONFIG;
  if (!window.firebase || !cfg || !cfg.apiKey || String(cfg.apiKey).indexOf("PASTE") >= 0) { S.status = "noconfig"; render(); return; }
  // Separate Firebase app name = separate login session, so the admin console and the lab website
  // (same address) don't log each other in or out.
  const app = firebase.initializeApp(cfg, "admin-console");
  const auth = app.auth(), db = app.firestore(); S.db = db; S.auth = auth;
  const admins = (window.ADMIN_EMAILS || []).map(e => String(e).toLowerCase());
  db.doc("app/settings").get().then(s => { S.app = s.exists ? s.data() : {}; S.appReady = true; S.planDraft = null; onData(); }).catch(() => { S.appFail = true; onData(); });
  $("#logoutBtn").onclick = () => auth.signOut();
  let unsubs = [];
  auth.onAuthStateChanged(async user => {
    unsubs.forEach(u => u()); unsubs = [];
    S.user = user; S.codes = []; S.users = []; S.lic = {}; S.tickets = [];
    if (!user) { S.status = "login"; render(); return; }
    if (!admins.includes(String(user.email || "").toLowerCase())) { toast("This account is not an admin. Lab owners should use the lab website.", "err"); await auth.signOut(); return; }
    S.status = "loading"; render();
    const fail = e => { S.status = e && e.code === "permission-denied" ? "denied" : "error"; render(); };
    const ready = () => { if (S.status === "loading") S.status = "ready"; onData(); };
    unsubs.push(db.collection("codes").orderBy("createdAt", "desc").limit(1000).onSnapshot(s => { S.codes = s.docs.map(d => ({ ...d.data(), id: d.id })); ready(); }, fail));
    unsubs.push(db.collection("users").limit(2000).onSnapshot(s => { S.users = s.docs.map(d => ({ ...d.data(), id: d.id })); ready(); }, fail));
    unsubs.push(db.collection("support").orderBy("createdAt", "desc").limit(300).onSnapshot(s => { S.tickets = s.docs.map(d => ({ ...d.data(), id: d.id })); ready(); }, () => {}));
    unsubs.push(db.collection("payments").orderBy("createdAt", "desc").limit(500).onSnapshot(s => { S.payments = s.docs.map(d => ({ ...d.data(), id: d.id })); ready(); }, () => {}));
    unsubs.push(db.collection("notifications").limit(500).onSnapshot(s => { S.notifs = s.docs.map(d => ({ ...d.data(), id: d.id })); onData(); }, () => {}));
    unsubs.push(db.collection("agents").limit(500).onSnapshot(s => { S.agents = s.docs.map(d => ({ ...d.data(), id: d.id })).sort((x, y) => String(x.name).localeCompare(String(y.name))); onData(); }, () => {}));
    unsubs.push(db.collection("licenses").limit(2000).onSnapshot(s => { const m = {}; s.docs.forEach(d => m[d.id] = d.data()); S.lic = m; ready(); }, fail));
  });
})();
