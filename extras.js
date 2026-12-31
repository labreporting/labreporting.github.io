/* Extra features for the lab website (loaded after the main page script):
   patient history + trend, follow-up reminders, critical-value alert, doctor commission statement,
   bulk send, message templates, change all rates, daily closing, patient portal. */
(function () {
  "use strict";
  const g = window;
  if (typeof views === "undefined" || typeof S === "undefined") return;

  const esc2 = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const mob10 = v => String(v || "").replace(/\D/g, "").slice(-10);
  const isNum = v => v !== null && v !== undefined && String(v).trim() !== "" && isFinite(Number(v));

  /* ================= message templates (WhatsApp / SMS) ================= */
  const DEF_WA = "🏥 *{lab}*\n\nNamaste *{name}* 🙏\nAapki jaanch ({tests}) ki report {status} ✅\n🧾 Reg No: {regno}\n\n📄 Report dekhein / download karein:\n{link}{due}\n\n📞 Sampark: {phone}\nDhanyavaad, swasth rahein 🌿";
  const DEF_SMS = "Dear {name}, your report from {lab} (Reg {regno}) is {status}. View/download: {link}{due}";
  const DEF_RECALL = "Namaste {name}, {lab} ki taraf se yaad dila rahe hain ki aapki jaanch ({tests}) dobara karane ka samay ho gaya hai. Kripya lab aayein. Sampark: {phone}";
  g.fillTpl = function (kind, c, url) {
    const L = S.lab || {}, m = money(c), done = c.status === "completed";
    const tpl = (kind === "sms" ? L.smsTpl : kind === "recall" ? L.recallTpl : L.waTpl) || (kind === "sms" ? DEF_SMS : kind === "recall" ? DEF_RECALL : DEF_WA);
    const hi = kind === "sms" ? " Balance due: Rs " + m.due + "." : "\nBaaki rashi: Rs. " + m.due + ".";
    const map = {
      name: pname(c.patient), lab: L.name || "our lab", tests: (c.tests || []).map(t => t.code || t.name).join(", "),
      status: kind === "sms" ? (done ? "ready" : "being prepared") : (done ? "taiyaar hai" : "jaldi taiyaar hogi"),
      regno: c.regNo, link: url || "", due: m.due > 0 ? hi : "", phone: L.phone || ""
    };
    return tpl.replace(/\{(\w+)\}/g, (a, k) => (k in map ? map[k] : a)).replace(/[ \t]+\n/g, "\n").trim();
  };

  /* ================= critical values ================= */
  const CRIT = [
    [/^h(a)?emoglobin|^hb$/i, 7, 20], [/platelet/i, "plt"], [/glucose|sugar|^fbs|^ppbs|^rbs/i, 50, 400],
    [/potassium/i, 2.8, 6.2], [/sodium/i, 120, 160], [/^(total )?calcium/i, 6.5, 13], [/creatinine/i, null, 5],
    [/bilirubin.*total|total bilirubin/i, null, 15], [/^inr/i, null, 5], [/total (leucocyte|wbc)|^tlc|wbc count/i, 2000, 50000]
  ];
  g.critOf = function (pr, gender) {
    if (!pr || pr.head || !isNum(pr.value)) return "";
    const v = Number(pr.value), name = String(pr.name || "");
    for (const r of CRIT) {
      if (!r[0].test(name)) continue;
      if (r[1] === "plt") { const lakh = v < 1000; const lo = lakh ? 0.2 : 20000; return v < lo ? "L" : ""; }
      if (/leucocyte|wbc|tlc/i.test(name) && v < 100) return "";            // value given in thousands: skip
      if (r[1] !== null && v < r[1]) return "L";
      if (r[2] !== null && v > r[2]) return "H";
      return "";
    }
    return "";
  };
  g.critList = function (c) {
    const out = [];
    (c.tests || []).forEach(t => (t.params || []).forEach(pr => { const f = critOf(pr, c.patient && c.patient.gender); if (f) out.push({ name: pr.name, value: pr.value, unit: pr.unit || "", f }); }));
    return out;
  };

  /* ================= patient history, trend, follow-up (case page) ================= */
  function historyCases(c) {
    const p = c.patient || {}, mob = mob10(p.mobile), nm = String(p.name || "").trim().toLowerCase();
    if (mob.length < 10) return [];
    return S.cases.filter(x => x.id !== c.id && mob10(x.patient && x.patient.mobile) === mob && String(x.patient && x.patient.name || "").trim().toLowerCase() === nm)
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }
  function seriesFor(c, pname_) {
    const pts = [];
    [c].concat(historyCases(c)).forEach(x => (x.tests || []).forEach(t => (t.params || []).forEach(p => { if (p.name === pname_ && isNum(p.value)) pts.push({ d: String(x.createdAt || x.date || "").slice(0, 10), v: Number(p.value), p }); })));
    return pts.sort((a, b) => a.d.localeCompare(b.d));
  }
  function trendSvg(pts, lo, hi) {
    if (pts.length < 2) return `<p class="small muted">Need at least two results of this test to draw a trend.</p>`;
    const W = 560, H = 190, pl = 44, pr_ = 34, pt = 14, pb = 30;
    let mn = Math.min(...pts.map(p => p.v)), mx = Math.max(...pts.map(p => p.v));
    if (lo !== null) mn = Math.min(mn, lo); if (hi !== null) mx = Math.max(mx, hi);
    if (mn === mx) { mn -= 1; mx += 1; } const padv = (mx - mn) * 0.1; mn -= padv; mx += padv;
    const X = i => pl + (W - pl - pr_) * (pts.length === 1 ? 0.5 : i / (pts.length - 1)), Y = v => pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn));
    const band = lo !== null && hi !== null ? `<rect x="${pl}" y="${Y(hi)}" width="${W - pl - pr_}" height="${Math.max(2, Y(lo) - Y(hi))}" fill="#16a34a" opacity=".12"/>` : "";
    const line = pts.map((p, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1)).join(" ");
    const dots = pts.map((p, i) => { const out = (lo !== null && p.v < lo) || (hi !== null && p.v > hi); return `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="4.5" fill="${out ? "#dc2626" : "#0b6e78"}"/><text x="${X(i).toFixed(1)}" y="${(Y(p.v) - 9).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" fill="#16312f">${esc2(p.v)}</text><text x="${X(i).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10" fill="#6b7f7d">${esc2(fmtDate(p.d))}</text>`; }).join("");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:640px" role="img" aria-label="Trend chart">${band}<line x1="${pl}" y1="${H - pb}" x2="${W - pr_}" y2="${H - pb}" stroke="#cfdad8"/><path d="${line}" fill="none" stroke="#0b6e78" stroke-width="2.2"/>${dots}</svg>${lo !== null && hi !== null ? `<div class="small muted">Green band = normal range (${esc2(lo)} - ${esc2(hi)})</div>` : ""}`;
  }
  function addMonths(n) { const d = new Date(); d.setMonth(d.getMonth() + n); return ymd(d); }

  const caseHtml0 = views.case.html, caseBind0 = views.case.bind;
  views.case.html = function (id) {
    const base = caseHtml0.call(views.case, id);
    if (typeof cw === "undefined" || !cw || cw.id !== id) return base;
    const hist = historyCases(cw), c = cw;
    const names = []; [c].concat(hist).forEach(x => (x.tests || []).forEach(t => (t.params || []).forEach(p => { if (!p.head && isNum(p.value) && !names.includes(p.name)) names.push(p.name); })));
    const rec = c.recallAt ? `<span class="pill pending">Reminder on ${esc2(fmtDate(c.recallAt))}</span>` : "";
    if (!featOn("history") && !featOn("followup")) return base + `<section class="card" id="xtraCard" style="margin-top:16px"><div id="critBox"></div></section>`;
    const card = `<section class="card form" id="xtraCard" style="margin-top:16px">
      <h2>History &amp; follow-up</h2>
      <div id="critBox"></div>
      <div class="row">
        <label for="x_recall">Remind this patient to repeat the test after<select id="x_recall"><option value="">No reminder</option>${[1, 2, 3, 6, 12].map(n => `<option value="${n}"${String(c.recallMonths || "") === String(n) ? " selected" : ""}>${n} month${n > 1 ? "s" : ""}</option>`).join("")}</select></label>
        <div style="align-self:end">${rec}</div>
      </div>
      <h3 style="margin:8px 0 0;font-size:14px">Earlier reports of this patient</h3>
      ${hist.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Reg No</th><th>Tests</th><th>Status</th><th></th></tr></thead><tbody>${hist.slice(0, 12).map(x => `<tr><td class="small">${esc2(fmtDate(x.createdAt))}</td><td class="num" style="text-align:left">${esc2(x.regNo)}</td><td class="small">${esc2((x.tests || []).map(t => t.code || t.name).join(", "))}</td><td><span class="pill ${x.status === "completed" ? "completed" : "pending"}">${x.status === "completed" ? "Ready" : "Pending"}</span></td><td><a class="btn ghost sm" href="#case-${esc2(x.id)}">Open</a></td></tr>`).join("")}</tbody></table></div>` : `<p class="small muted" style="margin:0">No earlier report found for this patient. (Matched by name and mobile number.)</p>`}
      ${names.length ? `<label for="x_trend">Trend of a result<select id="x_trend">${names.map(n => `<option>${esc2(n)}</option>`).join("")}</select></label><div id="x_chart"></div>` : ""}
    </section>`;
    return base + card;
  };
  views.case.bind = function (arg) {
    caseBind0.call(views.case, arg);
    if (typeof cw === "undefined" || !cw) return;
    const upd = () => {
      const box = document.getElementById("critBox"); if (!box) return;
      const l = critList(cw);
      box.innerHTML = l.length ? `<div class="banner" style="background:#fde8e8;color:#8a1c1c;border-color:transparent;margin:0 0 10px">🚨 <b>Critical value${l.length > 1 ? "s" : ""}:</b> ${l.map(x => esc2(x.name) + " " + esc2(x.value) + " " + esc2(x.unit) + " (" + (x.f === "L" ? "very low" : "very high") + ")").join(", ")}. <b>Inform the doctor / patient at once.</b></div>` : "";
    };
    upd();
    document.querySelectorAll("#resBox [data-ti]").forEach(el => el.addEventListener("input", upd));
    const rc = document.getElementById("x_recall");
    if (rc) rc.onchange = () => { const n = +rc.value; if (n) { cw.recallMonths = n; cw.recallAt = addMonths(n); delete cw.recallDone; } else { delete cw.recallMonths; delete cw.recallAt; delete cw.recallDone; } dirty = true; toast(n ? "Reminder set for " + fmtDate(cw.recallAt) + ". Press Save." : "Reminder removed. Press Save."); };
    const tr = document.getElementById("x_trend");
    if (tr) {
      const draw = () => { const pts = seriesFor(cw, tr.value); let lo = null, hi = null; if (pts.length) { const r = rangeOf(pts[pts.length - 1].p, cw.patient && cw.patient.gender); lo = r.lo; hi = r.hi; } document.getElementById("x_chart").innerHTML = trendSvg(pts, lo, hi); };
      tr.onchange = draw; draw();
    }
  };

  /* ================= dashboard: follow-ups due ================= */
  const dashHtml0 = views.dashboard.html, dashBind0 = views.dashboard.bind;
  function recallDue() { const lim = addMonthsDays(7); return S.cases.filter(c => c.recallAt && !c.recallDone && c.recallAt <= lim).sort((a, b) => a.recallAt.localeCompare(b.recallAt)); }
  function addMonthsDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); }
  views.dashboard.html = function () {
    const base = extraKpis(dashHtml0.call(views.dashboard)), l = featOn("followup") ? recallDue() : []; if (!l.length) return base;
    const card = `<section class="card" style="margin-top:16px"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">🔔 Follow-ups due</h2><span class="pill pending">${l.length}</span></div>
      <div class="tbl-wrap"><table><tbody>${l.slice(0, 8).map(c => `<tr><td><b>${esc2(pname(c.patient))}</b><div class="small muted">${esc2((c.tests || []).map(t => t.code || t.name).join(", "))}</div></td><td class="small">${esc2(fmtDate(c.recallAt))}${c.recallAt < today() ? ' <span class="pill due">Overdue</span>' : ""}</td><td style="text-align:right;white-space:nowrap"><button class="btn ghost sm" data-rwa="${esc2(c.id)}" type="button">WhatsApp reminder</button> <button class="btn ghost sm" data-rok="${esc2(c.id)}" type="button">Done</button></td></tr>`).join("")}</tbody></table></div></section>`;
    return base + card;
  };
  views.dashboard.bind = function (a) {
    if (dashBind0) dashBind0.call(views.dashboard, a);
    document.querySelectorAll("[data-rwa]").forEach(b => b.onclick = async () => {
      const c = S.cases.find(x => x.id === b.dataset.rwa); if (!c) return;
      const mob = await ensureMobileFor(clone(c)); if (!mob) return;
      const href = "https://wa.me/91" + mob + "?text=" + encodeURIComponent(fillTpl("recall", c, ""));
      window.open(href, "_blank");
    });
    document.querySelectorAll("[data-rok]").forEach(b => b.onclick = async () => {
      const c = S.cases.find(x => x.id === b.dataset.rok); if (!c) return; const cc = clone(c); cc.recallDone = true;
      if (await put("cases/" + cc.id, stripId(cc))) { toast("Follow-up marked done"); render(); }
    });
  };


  /* ================= patients (All Patients, Patient ID, visit history) ================= */
  const pKey = p => { p = p || {}; const m = mob10(p.mobile), n = String(p.name || "").trim().toLowerCase().replace(/\s+/g, " "); return (m || "x") + "|" + n; };
  const pId = key => { let h = 7; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; return "P" + String(h % 1000000).padStart(6, "0"); };
  function groupPatients() {
    const map = new Map();
    S.cases.forEach(c => {
      const k = pKey(c.patient); let g = map.get(k);
      if (!g) { g = { key: k, id: pId(k), p: c.patient || {}, cases: [], billed: 0, due: 0, last: "" }; map.set(k, g); }
      const m = money(c); g.cases.push(c); g.billed += m.net; g.due += m.due;
      const d = c.date || ""; if (d > g.last) { g.last = d; g.p = c.patient || g.p; }
    });
    return Array.from(map.values()).sort((a, b) => b.last.localeCompare(a.last));
  }
  function monthIncome() {
    const ms = today().slice(0, 7); let t = 0;
    S.cases.forEach(c => (c.payments || []).forEach(p => { if (p.at && ymd(p.at).slice(0, 7) === ms) t += +p.amount || 0; }));
    return t;
  }
  function extraKpis(base) {
    try {
      const allP = groupPatients().length, done = S.cases.filter(c => c.status === "completed").length;
      const dues = S.cases.reduce((a, c) => a + money(c).due, 0), dueN = S.cases.filter(c => money(c).due > 0).length;
      const row = `<div class="kpis">
        ${kpiI("users", "c1", "Total patients", allP, S.cases.length + " visits")}
        ${kpiI("file", "c2", "Completed reports", done, "All time")}
        ${kpiI("alert", "c5", "Pending payments", inr(dues), dueN + " patient" + (dueN === 1 ? "" : "s"), dues > 0 ? "alert" : "")}
        ${kpiI("wallet", "c3", "Monthly income", inr(monthIncome()), "Collected this month")}
      </div>`;
      return base.replace('<div class="quick">', row + '<div class="quick">');
    } catch (e) { return base; }
  }
  let ptQ = "";
  views.patients = {
    html() {
      const all = groupPatients(), q = ptQ.trim().toLowerCase();
      const l = !q ? all : all.filter(g => (pname(g.p) + " " + g.p.mobile + " " + g.id + " " + (g.p.address || "")).toLowerCase().includes(q));
      const rows = l.slice(0, 200).map(g => `<tr class="click" data-pk="${esc2(g.key)}" tabindex="0"><td class="num" style="text-align:left">${esc2(g.id)}</td>
        <td><b>${esc2(pname(g.p))}</b><div class="small muted">${esc2(ageSex(g.p))}</div></td><td>${esc2(g.p.mobile || "")}</td>
        <td class="num">${g.cases.length}</td><td class="small">${esc2(fmtDate(g.last))}</td><td class="num">${inr(g.billed)}</td>
        <td class="num">${g.due > 0 ? `<span class="pill due">${inr(g.due)}</span>` : "—"}</td></tr>`).join("");
      return `<div class="top"><div><h1>All Patients</h1><div class="sub">${all.length} patient${all.length === 1 ? "" : "s"} · click a row to see the full visit history</div></div>
        <div class="actions"><a class="btn" href="#register">+ New Patient</a></div></div>
        <section class="card"><label for="pt_q" class="small muted" style="display:block;margin-bottom:6px">Search by name, mobile, Patient ID or address</label>
        <input id="pt_q" type="search" value="${esc2(ptQ)}" placeholder="Type to search" style="max-width:420px;margin-bottom:12px">
        ${l.length ? `<div class="tbl-wrap"><table><thead><tr><th>Patient ID</th><th>Patient</th><th>Mobile</th><th class="num">Visits</th><th>Last visit</th><th class="num">Billed</th><th class="num">Due</th></tr></thead><tbody>${rows}</tbody></table></div>${l.length > 200 ? `<p class="small muted">Showing the first 200. Use search to narrow down.</p>` : ""}` : `<div class="empty">${S.got.cases ? "No patients found." : "Loading…"}</div>`}</section>`;
    },
    bind() {
      const q = document.getElementById("pt_q");
      if (q) q.oninput = () => { ptQ = q.value; const pos = q.selectionStart; render(); const n = document.getElementById("pt_q"); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } };
      document.querySelectorAll("tr[data-pk]").forEach(tr => { const go = () => openPatient(tr.dataset.pk); tr.onclick = go; tr.onkeydown = e => { if (e.key === "Enter") go(); }; });
    }
  };
  function openPatient(key) {
    const g = groupPatients().find(x => x.key === key); if (!g) return; const m = document.getElementById("modal"), p = g.p;
    const vis = g.cases.slice().sort((a, b) => String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date)));
    m.innerHTML = `<div class="mback"><div class="mbox pop big" role="dialog" aria-modal="true" style="max-width:720px;text-align:left"><button class="tx mx" type="button" data-x="1" aria-label="Close">&times;</button>
      <h2 style="margin:0">${esc2(pname(p))} <span class="small muted">${esc2(g.id)}</span></h2>
      <div class="small muted" style="margin:2px 0 10px">${esc2(ageSex(p))}${p.mobile ? " · " + esc2(p.mobile) : ""}${p.address ? " · " + esc2(p.address) : ""}</div>
      <div class="actions" style="margin-bottom:10px"><span class="pill pending">${g.cases.length} visit${g.cases.length === 1 ? "" : "s"}</span><span class="pill completed">Billed ${inr(g.billed)}</span>${g.due > 0 ? `<span class="pill due">Due ${inr(g.due)}</span>` : ""}</div>
      <div style="max-height:52vh;overflow:auto"><div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Reg No</th><th>Tests</th><th>Ref. By</th><th>Status</th><th class="num">Amount</th><th></th></tr></thead><tbody>
      ${vis.map(c => `<tr><td class="small">${esc2(fmtDate(c.date))}</td><td class="num" style="text-align:left">${esc2(c.regNo)}</td><td class="small">${esc2((c.tests || []).map(t => t.code || t.name).join(", "))}</td><td class="small">${esc2(c.patient && c.patient.refDoctor || "")}</td>
      <td><span class="pill ${c.status === "completed" ? "completed" : "pending"}">${c.status === "completed" ? "Ready" : "Pending"}</span></td><td class="num">${inr(money(c).net)}</td><td><a class="btn ghost sm" href="#case-${esc2(c.id)}" data-x="1">Open</a></td></tr>`).join("")}
      </tbody></table></div></div></div></div>`;
    m.onclick = e => { if (e.target.classList.contains("mback") || (e.target.dataset && e.target.dataset.x)) m.innerHTML = ""; };
  }

  /* ================= samples (Sample ID, status tracking, wrong-ID warning) ================= */
  const SM_ST = [["collected", "Collected"], ["received", "Received"], ["processing", "Processing"], ["completed", "Completed"], ["rejected", "Rejected"]];
  function sampleList(c) {
    const groups = {};
    (c.tests || []).forEach(t => { const st = (S.tests.find(x => x.id === t.testId) || {}).sample || t.sample || "Sample"; (groups[st] = groups[st] || []).push(t.code || t.name); });
    const keys = Object.keys(groups); if (!keys.length) keys.push("Sample");
    return keys.map((k, i) => {
      const id = String(c.regNo || "") + "-" + (i + 1), rec = (c.samples || {})[id];
      return { id, type: k, tests: (groups[k] || []).join(", "), st: rec ? rec.st : (c.status === "completed" ? "completed" : "collected"), at: rec && rec.at, why: rec && rec.reason, c };
    });
  }
  let smDay = today(), smFilter = "all", smMsg = null;
  views.samples = {
    html() {
      const l = [].concat.apply([], S.cases.filter(c => c.date === smDay).map(sampleList));
      const cnt = k => l.filter(s => s.st === k).length, shown = smFilter === "all" ? l : l.filter(s => s.st === smFilter);
      const msg = smMsg ? `<div class="banner" style="margin-bottom:12px;${smMsg.ok ? "background:#e6f6ec;color:#0a5a2c" : "background:#fde8e8;color:#8a1c1c"};border-color:transparent">${smMsg.html}</div>` : "";
      return `<div class="top"><div><h1>Samples</h1><div class="sub">Track every sample from collection to report. Sample ID = Reg No + number (printed on the sticker).</div></div>
        <div class="actions"><input type="date" id="sm_day" value="${esc2(smDay)}" style="max-width:170px"></div></div>
        <section class="card" style="margin-bottom:14px"><label for="sm_scan" class="small muted" style="display:block;margin-bottom:6px">Scan the barcode or type a Sample ID / Reg No to check it</label>
          <div class="actions"><input id="sm_scan" placeholder="e.g. 261204-001-1" autocomplete="off" style="max-width:300px"><button class="btn" id="sm_go" type="button">Check</button></div>${smMsg ? `<div style="margin-top:10px"></div>` + msg : ""}</section>
        <section class="card"><div class="actions" style="margin-bottom:10px"><button class="btn ${smFilter === "all" ? "" : "ghost"} sm" data-f="all" type="button">All ${l.length}</button>${SM_ST.map(([k, n]) => `<button class="btn ${smFilter === k ? "" : "ghost"} sm" data-f="${k}" type="button">${n} ${cnt(k)}</button>`).join("")}</div>
        ${shown.length ? `<div class="tbl-wrap"><table><thead><tr><th>Sample ID</th><th>Patient</th><th>Sample</th><th>Tests</th><th>Status</th></tr></thead><tbody>${shown.map(s => `<tr><td class="num" style="text-align:left"><b>${esc2(s.id)}</b></td>
          <td><a href="#case-${esc2(s.c.id)}" style="color:inherit"><b>${esc2(pname(s.c.patient))}</b></a><div class="small muted">${esc2(ageSex(s.c.patient || {}))}</div></td><td>${esc2(s.type)}</td><td class="small">${esc2(s.tests)}</td>
          <td><select data-sid="${esc2(s.id)}" data-cid="${esc2(s.c.id)}" aria-label="Status of ${esc2(s.id)}">${SM_ST.map(([k, n]) => `<option value="${k}"${s.st === k ? " selected" : ""}>${n}</option>`).join("")}</select>${s.at ? `<div class="small muted">${esc2(fmtDT(s.at))}</div>` : ""}${s.st === "rejected" && s.why ? `<div class="small" style="color:#8a1c1c">Reason: ${esc2(s.why)}</div>` : ""}</td></tr>`).join("")}</tbody></table></div>`
          : `<div class="empty">${l.length ? "No samples with this status." : "No samples on this date."}</div>`}</section>`;
    },
    bind() {
      const day = document.getElementById("sm_day"); if (day) day.onchange = () => { if (day.value) { smDay = day.value; smMsg = null; render(); } };
      document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { smFilter = b.dataset.f; render(); });
      const find = () => {
        const v = (document.getElementById("sm_scan").value || "").trim().toLowerCase(); if (!v) return;
        const all = [].concat.apply([], S.cases.map(sampleList));
        const hit = all.filter(s => s.id.toLowerCase() === v || String(s.c.regNo || "").toLowerCase() === v);
        if (!hit.length) { smMsg = { ok: false, html: `⚠️ <b>Wrong or unknown Sample ID:</b> ${esc2(v)}. Check the sticker and scan again. Do not process this tube until it is matched.` }; }
        else { smMsg = { ok: true, html: hit.map(s => `✓ <b>${esc2(s.id)}</b> · ${esc2(pname(s.c.patient))} (${esc2(ageSex(s.c.patient || {}))}) · ${esc2(s.type)} · ${esc2(s.tests)} · <b>${esc2((SM_ST.find(x => x[0] === s.st) || [])[1] || s.st)}</b>`).join("<br>") }; if (hit[0].c.date !== smDay) smDay = hit[0].c.date; }
        render(); const n = document.getElementById("sm_scan"); if (n) n.focus();
      };
      const go = document.getElementById("sm_go"), sc = document.getElementById("sm_scan");
      if (go) go.onclick = find; if (sc) sc.onkeydown = e => { if (e.key === "Enter") find(); };
      document.querySelectorAll("select[data-sid]").forEach(sel => sel.onchange = async () => {
        const c0 = S.cases.find(x => x.id === sel.dataset.cid); if (!c0) return; const c = clone(c0);
        c.samples = Object.assign({}, c.samples || {}); const rec = { st: sel.value, at: new Date().toISOString() };
        if (sel.value === "rejected") { const why = window.prompt("Why is this sample rejected? (e.g. hemolysed, clotted, quantity not sufficient, wrong tube)", ""); if (why === null) { render(); return; } rec.reason = String(why).trim().slice(0, 120); }
        c.samples[sel.dataset.sid] = rec;
        if (await put("cases/" + c.id, stripId(c))) { toast("Sample marked " + sel.value); render(); }
      });
    }
  };


  /* ================= Excel / CSV export (patients, bills, collection) ================= */
  const csvCell = v => { let s = v === null || v === undefined ? "" : String(v); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const toCSV = rows => "﻿" + rows.map(r => r.map(csvCell).join(",")).join("\r\n");
  const downloadCSV = (name, rows) => { const blob = new Blob([toCSV(rows)], { type: "text/csv;charset=utf-8" }); if (typeof saveFile === "function") saveFile(name, blob); else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } };
  const expRange = () => { const f = (document.getElementById("ex_from") || {}).value || "", t = (document.getElementById("ex_to") || {}).value || ""; return { f, t }; };
  const inRange = (d, r) => (!r.f || d >= r.f) && (!r.t || d <= r.t);
  const labSlug = () => String((S.lab && S.lab.name) || "lab").replace(/[^\w]+/g, "_").slice(0, 24);
  const stamp = () => today().replace(/-/g, "");
  function exportRows(kind, r) {
    const cs = S.cases.filter(c => inRange(c.date || "", r)).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (kind === "patients") {
      const map = new Map();
      cs.forEach(c => { const k = pKey(c.patient); let g = map.get(k); if (!g) { g = { id: pId(k), p: c.patient || {}, n: 0, billed: 0, paid: 0, due: 0, first: c.date, last: c.date }; map.set(k, g); } const m = money(c); g.n++; g.billed += m.net; g.paid += m.paid; g.due += m.due; if (c.date < g.first) g.first = c.date; if (c.date >= g.last) { g.last = c.date; g.p = c.patient || g.p; } });
      return [["Patient ID", "Name", "Age", "Gender", "Mobile", "Address", "Visits", "First visit", "Last visit", "Total billed", "Total paid", "Total due"]]
        .concat(Array.from(map.values()).map(g => [g.id, pname(g.p), g.p.age ? g.p.age + " " + (g.p.ageUnit || "Years") : "", g.p.gender || "", g.p.mobile || "", g.p.address || "", g.n, g.first, g.last, g.billed, g.paid, g.due]));
    }
    if (kind === "bills") {
      return [["Date", "Reg No", "Patient", "Mobile", "Referred by", "Tests", "Subtotal", "Discount", "Net amount", "Paid", "Due", "Report status"]]
        .concat(cs.map(c => { const m = money(c), p = c.patient || {}; return [c.date, c.regNo, pname(p), p.mobile || "", p.refDoctor || "", (c.tests || []).map(t => t.name).join("; "), m.sub, m.disc, m.net, m.paid, m.due, c.status === "completed" ? "Ready" : "Pending"]; }));
    }
    const rows = [["Payment date", "Reg No", "Patient", "Mobile", "Amount", "Mode", "Bill date"]];
    S.cases.forEach(c => (c.payments || []).forEach(p => { const d = p.at ? ymd(p.at) : (c.date || ""); if (inRange(d, r)) rows.push([d, c.regNo, pname(c.patient || {}), (c.patient || {}).mobile || "", +p.amount || 0, p.mode || "", c.date]); }));
    const body = rows.slice(1).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    return [rows[0]].concat(body, [["TOTAL", "", "", "", body.reduce((a, r) => a + (+r[4] || 0), 0), "", ""]]);
  }
  const sumHtml0 = views.summary.html, sumBind0 = views.summary.bind;
  views.summary.html = function () {
    const base = sumHtml0.apply(this, arguments);
    if (!featOn("export") && !S.isAdmin) return base;
    const d = new Date(), ms = ymd(new Date(d.getFullYear(), d.getMonth(), 1));
    return base + `<section class="card" id="exportCard" style="margin-top:16px"><h2 style="margin:0 0 4px">Export to Excel / CSV</h2>
      <p class="small muted" style="margin:0 0 10px">Download your records as a file that opens in Excel or Google Sheets. Choose the dates first.</p>
      <div class="row" style="max-width:460px"><label for="ex_from">From<input id="ex_from" type="date" value="${ms}"></label><label for="ex_to">To<input id="ex_to" type="date" value="${today()}"></label></div>
      <div class="actions" style="margin-top:12px"><button class="btn ghost" id="ex_pat" type="button">Patients list</button><button class="btn ghost" id="ex_bill" type="button">Bills</button><button class="btn ghost" id="ex_col" type="button">Collection (payments)</button></div></section>`;
  };
  views.summary.bind = function () {
    const r = sumBind0 ? sumBind0.apply(this, arguments) : undefined;
    [["ex_pat", "patients", "Patients"], ["ex_bill", "bills", "Bills"], ["ex_col", "collection", "Collection"]].forEach(([id, kind, nm]) => {
      const b = document.getElementById(id); if (!b) return;
      b.onclick = () => { const rows = exportRows(kind, expRange()); if (rows.length <= (kind === "collection" ? 2 : 1)) { toast("No records in these dates.", "warn"); return; } downloadCSV(nm + "_" + labSlug() + "_" + stamp() + ".csv", rows); toast(nm + " file downloaded"); };
    });
    return r;
  };

  /* ================= doctor commission statement ================= */
  const docHtml0 = views.doctors.html, docBind0 = views.doctors.bind;
  let cmMonth = ymd(new Date()).slice(0, 7);
  const cmRows = () => {
    const rows = S.doctors.map(d => {
      const key = docKey(d.name), l = S.cases.filter(c => String(c.date || "").slice(0, 7) === cmMonth && docKey(c.patient && c.patient.refDoctor) === key);
      const biz = l.reduce((a, c) => a + money(c).net, 0), pct = +d.commission || 0;
      return { d, n: l.length, biz, pct, com: Math.round(biz * pct / 100) };
    });
    return rows;
  };
  views.doctors.html = function () {
    const base = docHtml0.call(views.doctors); if (!featOn("commission")) return base; const rows = cmRows(), tot = rows.reduce((a, r) => a + r.com, 0);
    const card = `<section class="card" style="margin-top:16px"><div class="top" style="margin-bottom:8px"><h2 style="margin:0">Commission statement</h2><div class="actions"><input type="month" id="cm_m" value="${esc2(cmMonth)}" style="max-width:170px" aria-label="Month"><button class="btn ghost sm" id="cm_csv" type="button">Download CSV</button></div></div>
      ${rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Doctor</th><th class="num">Patients</th><th class="num">Business</th><th class="num">%</th><th class="num">Commission</th><th></th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc2(r.d.name)}</b></td><td class="num">${r.n}</td><td class="num">${inr(r.biz)}</td><td class="num">${r.pct}%</td><td class="num"><b>${inr(r.com)}</b></td><td style="text-align:right">${r.com > 0 && mob10(r.d.mobile).length === 10 ? `<button class="btn ghost sm" data-cmwa="${esc2(r.d.id)}" type="button">Send on WhatsApp</button>` : ""}</td></tr>`).join("")}</tbody><tfoot><tr><td colspan="4"><b>Total commission</b></td><td class="num"><b>${inr(tot)}</b></td><td></td></tr></tfoot></table></div>` : `<div class="empty">Add doctors above to see their commission.</div>`}</section>`;
    return base + card;
  };
  views.doctors.bind = function (a) {
    docBind0.call(views.doctors, a);
    const m = document.getElementById("cm_m"); if (m) m.onchange = () => { if (m.value) { cmMonth = m.value; render(); } };
    const csv = document.getElementById("cm_csv"); if (csv) csv.onclick = () => {
      const q = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
      const rows = [["Doctor", "Month", "Patients", "Business", "Commission %", "Commission"]].concat(cmRows().map(r => [r.d.name, cmMonth, r.n, r.biz, r.pct, r.com]));
      saveFile("Doctor_Commission_" + cmMonth + ".csv", "﻿" + rows.map(r => r.map(q).join(",")).join("\n"));
    };
    document.querySelectorAll("[data-cmwa]").forEach(b => b.onclick = () => {
      const r = cmRows().find(x => x.d.id === b.dataset.cmwa); if (!r) return;
      const msg = "Namaste " + r.d.name + ", " + (S.lab.name || "hamari lab") + " ki taraf se " + cmMonth + " ka hisaab: aapke " + r.n + " patient, kul business " + inr(r.biz) + ", commission (" + r.pct + "%) " + inr(r.com) + ". Dhanyavaad.";
      window.open("https://wa.me/91" + mob10(r.d.mobile) + "?text=" + encodeURIComponent(msg), "_blank");
    });
  };

  /* ================= bulk send (Reports page) ================= */
  const casesBind0 = views.cases.bind;
  views.cases.bind = function (a) {
    casesBind0.call(views.cases, a);
    const top = document.querySelector("#view .top"); if (!top || document.getElementById("bulkBtn") || !(featOn("bulk") || S.isAdmin)) return;
    const b = document.createElement("button"); b.className = "btn ghost"; b.id = "bulkBtn"; b.type = "button"; b.textContent = "Send reports in bulk";
    top.insertBefore(b, top.lastElementChild && top.lastElementChild.tagName === "A" ? top.lastElementChild : null);
    b.onclick = () => openBulk();
  };
  const sentSet = new Set();
  function openBulk(day) {
    day = day || today(); const m = document.getElementById("modal");
    const l = S.cases.filter(c => c.status === "completed" && c.date === day);
    m.innerHTML = `<div class="mback"><div class="mbox pop big" role="dialog" aria-modal="true" style="max-width:640px;text-align:left"><button class="tx mx" type="button" data-x="1" aria-label="Close">&times;</button><h3>Send reports in bulk</h3>
      <div class="actions" style="margin:6px 0 10px"><input type="date" id="bk_day" value="${esc2(day)}" style="max-width:170px"><span class="small muted">${l.length} ready report${l.length === 1 ? "" : "s"} on this day. Press <b>WhatsApp</b> for each patient, then Send.</span></div>
      <div style="max-height:52vh;overflow:auto">${l.length ? l.map(c => `<div style="display:flex;gap:10px;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--line,#e5eceb)"><div><b>${esc2(pname(c.patient))}</b><div class="small muted">${esc2(c.regNo)} · ${esc2(c.patient && c.patient.mobile || "no mobile")}</div></div><button class="btn ${sentSet.has(c.id) ? "ghost" : ""} sm" data-bwa="${esc2(c.id)}" type="button">${sentSet.has(c.id) ? "✓ Opened again" : "WhatsApp"}</button></div>`).join("") : `<div class="empty">No ready reports for this day.</div>`}</div></div></div>`;
    m.onclick = e => { if (e.target.classList.contains("mback") || (e.target.dataset && e.target.dataset.x)) m.innerHTML = ""; };
    document.getElementById("bk_day").onchange = e => openBulk(e.target.value);
    m.querySelectorAll("[data-bwa]").forEach(b => b.onclick = async () => {
      const c = S.cases.find(x => x.id === b.dataset.bwa); if (!c) return; const cc = clone(c);
      const keep = m.innerHTML; await waSendFor(cc, async () => put("cases/" + cc.id, stripId(cc)));
      sentSet.add(c.id); openBulk(day);
    });
  }

  /* ================= settings: message templates + portal link ================= */
  const setHtml0 = views.settings.html, setBind0 = views.settings.bind;
  views.settings.html = function () {
    if (!featOn("templates") && !featOn("portal")) return setHtml0.call(views.settings);
    const base = setHtml0.call(views.settings), L = S.lab || {}, uid = S.labUid || (S.user && S.user.uid) || "";
    const portal = location.origin + location.pathname.replace(/[^/]*$/, "") + "?p=" + encodeURIComponent(uid);
    const card = `<section class="card form" style="max-width:760px;margin-top:16px" id="tplCard">
      <h2>Messages &amp; patient portal</h2>
      <p class="small muted" style="margin:-6px 0 0">Write your own message. Use these words and they are filled in automatically: <b>{name} {lab} {tests} {status} {regno} {link} {due} {phone}</b>. Leave empty to use the standard message.</p>
      <label for="t_wa">WhatsApp report message<textarea id="t_wa" rows="4" placeholder="${esc2(DEF_WA)}">${esc2(L.waTpl || "")}</textarea></label>
      <label for="t_sms">SMS report message<textarea id="t_sms" rows="3" placeholder="${esc2(DEF_SMS)}">${esc2(L.smsTpl || "")}</textarea></label>
      <label for="t_rc">Follow-up reminder message<textarea id="t_rc" rows="3" placeholder="${esc2(DEF_RECALL)}">${esc2(L.recallTpl || "")}</textarea></label>
      <div class="actions"><button class="btn" id="t_save" type="button">Save messages</button><button class="btn ghost" id="t_reset" type="button">Use standard messages</button></div>
      <hr style="border:0;border-top:1px solid var(--line,#e5eceb);margin:6px 0">
      <h3 style="margin:0;font-size:15px">Patient portal link</h3>
      <p class="small muted" style="margin:0">Give this link to your patients (or put it on your visiting card / board). They enter their Reg No and mobile number and download their report themselves. It works for reports made after this feature was added, and each report needs a mobile number.</p>
      <div class="actions"><input id="t_portal" value="${esc2(portal)}" readonly style="flex:1;min-width:240px"><button class="btn ghost" id="t_copy" type="button">Copy link</button></div>
    </section>`;
    return base + card;
  };
  views.settings.bind = function (a) {
    setBind0.call(views.settings, a);
    const sv = document.getElementById("t_save"); if (!sv) return;
    const save = async (wa, sms, rc) => {
      try { await waitSave(S.db.doc(lp("config/lab")).set({ waTpl: wa, smsTpl: sms, recallTpl: rc }, { merge: true })); S.lab.waTpl = wa; S.lab.smsTpl = sms; S.lab.recallTpl = rc; toast("Messages saved"); return true; } catch (e) { toast(errMsg(e), "err"); return false; }
    };
    sv.onclick = () => save(document.getElementById("t_wa").value.trim(), document.getElementById("t_sms").value.trim(), document.getElementById("t_rc").value.trim());
    document.getElementById("t_reset").onclick = async () => { if (await save("", "", "")) render(); };
    document.getElementById("t_copy").onclick = async () => { const v = document.getElementById("t_portal").value; try { await navigator.clipboard.writeText(v); toast("Portal link copied"); } catch (e) { prompt("Copy this link:", v); } };
  };

  /* ================= change all rates (Tests & Rates) ================= */
  const testsHtml0 = views.tests.html, testsBind0 = views.tests.bind;
  views.tests.html = function () {
    const base = testsHtml0.call(views.tests); if (!S.tests.length || !featOn("rates")) return base;
    const cats = [...new Set(S.tests.map(t => t.category || "Other"))];
    const card = `<section class="card form" style="margin-top:16px" id="rateCard"><h2>Change many rates together</h2>
      <p class="small muted" style="margin:-6px 0 0">Raise or lower the rates of many tests in one step. You see the result first and nothing changes until you confirm.</p>
      <div class="row">
        <label for="rt_cat">Which tests<select id="rt_cat"><option value="">All tests</option>${cats.map(c => `<option>${esc2(c)}</option>`).join("")}</select></label>
        <label for="rt_mode">What to do<select id="rt_mode"><option value="up">Increase by %</option><option value="down">Decrease by %</option><option value="round">Round to nearest 10</option></select></label>
        <label for="rt_pct" id="rt_pl">Percent<input id="rt_pct" type="number" min="0" max="200" step="any" value="10"></label>
      </div>
      <div id="rt_prev" class="small muted"></div>
      <div class="actions"><button class="btn" id="rt_go" type="button">Apply new rates</button></div></section>`;
    return base + card;
  };
  views.tests.bind = function (a) {
    testsBind0.call(views.tests, a);
    const cat = document.getElementById("rt_cat"); if (!cat) return;
    const calc = () => {
      const mode = document.getElementById("rt_mode").value, p = Math.max(0, +document.getElementById("rt_pct").value || 0);
      document.getElementById("rt_pl").style.display = mode === "round" ? "none" : "";
      const list = S.tests.filter(t => !cat.value || (t.category || "Other") === cat.value);
      const nv = t => { const o = +t.price || 0; return mode === "round" ? Math.round(o / 10) * 10 : Math.max(0, Math.round(mode === "up" ? o * (1 + p / 100) : o * (1 - p / 100))); };
      const ch = list.filter(t => nv(t) !== (+t.price || 0));
      document.getElementById("rt_prev").innerHTML = ch.length ? `${ch.length} test${ch.length > 1 ? "s" : ""} will change. Example: <b>${esc2(ch[0].name)}</b> ${inr(+ch[0].price || 0)} → <b>${inr(nv(ch[0]))}</b>` : "No rate will change with these choices.";
      return { ch, nv };
    };
    ["rt_cat", "rt_mode", "rt_pct"].forEach(i => document.getElementById(i).addEventListener("input", calc)); calc();
    document.getElementById("rt_go").onclick = async () => {
      const { ch, nv } = calc(); if (!ch.length) { toast("Nothing to change.", "warn"); return; }
      if (!(await confirmBox("Change the rate of " + ch.length + " test" + (ch.length > 1 ? "s" : "") + "?\n\nOld bills and reports are not changed.", "Apply"))) return;
      try { for (let i = 0; i < ch.length; i += 400) { const b = S.db.batch(); ch.slice(i, i + 400).forEach(t => b.set(S.db.doc(lp("tests/" + t.id)), { price: nv(t) }, { merge: true })); await waitSave(b.commit()); } toast(ch.length + " rates changed ✓"); } catch (e) { toast(errMsg(e), "err"); }
    };
  };

  /* ================= daily closing ================= */
  views.closing = {
    day: null,
    data() {
      const day = this.day || today();
      const cs = S.cases.filter(c => c.date === day), net = cs.reduce((a, c) => a + money(c).net, 0), disc = cs.reduce((a, c) => a + money(c).disc, 0);
      const modes = {}; let coll = 0;
      S.cases.forEach(c => (c.payments || []).forEach(p => { if (p.at && ymd(p.at) === day) { const k = p.mode || "Cash"; modes[k] = (modes[k] || 0) + (+p.amount || 0); coll += +p.amount || 0; } }));
      const exp = S.expenses.filter(e => e.date === day), expT = exp.reduce((a, e) => a + (+e.amount || 0), 0);
      const dueNew = cs.reduce((a, c) => a + money(c).due, 0);
      return { day, cs, net, disc, modes, coll, exp, expT, dueNew };
    },
    html() {
      const d = this.data();
      return `<div class="top"><div><h1>Daily Closing</h1><div class="sub">The day's money in one page. Check it at closing time.</div></div><div class="actions"><input type="date" id="cl_day" value="${esc2(d.day)}" style="max-width:170px"><button class="btn" id="cl_pdf" type="button">Download / Print</button></div></div>
        <div class="kpis">
          <div class="kpi"><div><span>Patients</span><b>${d.cs.length}</b><small>${d.cs.filter(c => c.status === "completed").length} reports ready</small></div></div>
          <div class="kpi"><div><span>Billed (net)</span><b>${inr(d.net)}</b><small>Discount ${inr(d.disc)}</small></div></div>
          <div class="kpi"><div><span>Collected</span><b>${inr(d.coll)}</b><small>${Object.entries(d.modes).map(([k, v]) => esc2(k) + " " + inr(v)).join(" · ") || "No payment"}</small></div></div>
          <div class="kpi"><div><span>Expenses</span><b>${inr(d.expT)}</b><small>${d.exp.length} entr${d.exp.length === 1 ? "y" : "ies"}</small></div></div>
          <div class="kpi"><div><span>Money in hand</span><b>${inr(d.coll - d.expT)}</b><small>Collected − expenses</small></div></div>
        </div>
        <section class="card" style="margin-top:16px"><h2>Patients of the day</h2>${d.cs.length ? `<div class="tbl-wrap"><table><thead><tr><th>Reg No</th><th>Patient</th><th>Tests</th><th class="num">Bill</th><th class="num">Paid</th><th class="num">Due</th></tr></thead><tbody>${d.cs.map(c => { const m = money(c); return `<tr><td class="num" style="text-align:left">${esc2(c.regNo)}</td><td><b>${esc2(pname(c.patient))}</b></td><td class="small">${esc2((c.tests || []).map(t => t.code || t.name).join(", "))}</td><td class="num">${inr(m.net)}</td><td class="num">${inr(m.paid)}</td><td class="num">${m.due > 0 ? `<b style="color:#b42318">${inr(m.due)}</b>` : "-"}</td></tr>`; }).join("")}</tbody></table></div>` : `<div class="empty">No patient on this day.</div>`}</section>
        ${d.exp.length ? `<section class="card" style="margin-top:16px"><h2>Expenses</h2><div class="tbl-wrap"><table><tbody>${d.exp.map(e => `<tr><td>${esc2(e.category || "")}</td><td class="small muted">${esc2(e.note || "")}</td><td class="num">${inr(e.amount)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
    },
    bind() {
      const me = this;
      document.getElementById("cl_day").onchange = e => { me.day = e.target.value || today(); render(); };
      document.getElementById("cl_pdf").onclick = () => {
        if (!pdfReady()) return; const d = me.data(), doc = mkDoc({ unit: "mm", format: "a4" }), L = S.lab || {};
        doc.setFont("helvetica", "bold"); doc.setFontSize(16); doc.text(L.name || "Lab", 105, 18, { align: "center", maxWidth: 180 });
        doc.setFontSize(12); doc.text("Daily Closing Report - " + fmtDate(d.day), 105, 26, { align: "center" });
        doc.setFont("helvetica", "normal"); doc.setFontSize(10);
        const rows = [["Patients", String(d.cs.length)], ["Billed (net)", rsPdf(d.net)], ["Discount given", rsPdf(d.disc)]].concat(Object.entries(d.modes).map(([k, v]) => ["Collected - " + k, rsPdf(v)])).concat([["Total collected", rsPdf(d.coll)], ["Expenses", rsPdf(d.expT)], ["Money in hand", rsPdf(d.coll - d.expT)]]);
        doc.autoTable({ startY: 33, head: [["Summary", "Amount"]], body: rows, theme: "grid", headStyles: { fillColor: [11, 110, 120] }, styles: { fontSize: 10 }, columnStyles: { 1: { halign: "right" } } });
        doc.autoTable({ startY: doc.lastAutoTable.finalY + 8, head: [["Reg No", "Patient", "Tests", "Bill", "Paid", "Due"]], body: d.cs.map(c => { const m = money(c); return [c.regNo, pname(c.patient), (c.tests || []).map(t => t.code || t.name).join(", "), rsPdf(m.net), rsPdf(m.paid), rsPdf(m.due)]; }), theme: "grid", headStyles: { fillColor: [11, 110, 120] }, styles: { fontSize: 8.5 }, columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } } });
        saveFile("Daily_Closing_" + d.day + ".pdf", doc.output("blob"));
      };
    }
  };
  // menu item (after Summary) and access rules
  const nav = document.getElementById("nav");
  if (nav && !nav.querySelector('[data-r="closing"]')) {
    const a = document.createElement("a"); a.href = "#closing"; a.setAttribute("data-r", "closing");
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg><span>Daily Closing</span>';
    const sm = nav.querySelector('[data-r="summary"]'); if (sm && sm.nextSibling) nav.insertBefore(a, sm.nextSibling); else nav.appendChild(a);
  }
  const st = document.createElement("style"); st.textContent = 'body.staffmode [data-r="closing"]{display:none}'; document.head.appendChild(st);

  /* ================= patient portal ================= */
  const PORTAL = (() => { try { return (new URLSearchParams(location.search).get("p") || "").replace(/[^A-Za-z0-9_-]/g, ""); } catch (e) { return ""; } })();
  async function portalKey(owner, regNo, mobile) {
    const data = new TextEncoder().encode(owner + "|" + String(regNo).trim().toLowerCase() + "|" + mobile);
    const h = await crypto.subtle.digest("SHA-256", data); return Array.from(new Uint8Array(h), b => b.toString(16).padStart(2, "0")).join("");
  }
  window.portalKeyOf = async (c, owner) => { const mb = mob10(c.patient && c.patient.mobile); return c.regNo && mb.length === 10 ? portalKey(owner, c.regNo, mb) : ""; };
  // every report that is shared also gets a portal entry, so the patient can find it with Reg No + mobile
  const pub0 = publishReport;
  publishReport = async function (c, saveFn) {
    const url = await pub0(c, saveFn);
    try {
      const mb = mob10(c.patient && c.patient.mobile);
      if (url && c.shareId && mb.length === 10 && c.regNo && S.db && S.user && featOn("portal")) {
        const owner = S.labUid || S.user.uid, key = await portalKey(owner, c.regNo, mb);
        await waitSave(S.db.doc("portal/" + key).set({ owner, shareId: c.shareId, updatedAt: new Date().toISOString() }));
      }
    } catch (e) { console.warn("portal", e); }
    return url;
  };
  function renderPortal() {
    document.body.classList.add("auth", "pub");
    const v = document.getElementById("view"); document.getElementById("banner").innerHTML = "";
    v.innerHTML = `<div class="pubwrap"><div class="card" style="max-width:460px;margin:40px auto">
      <h1 style="margin:0 0 4px">Download your report</h1><p class="muted" style="margin:0 0 14px">Enter the details written on your bill.</p>
      <label for="pt_reg">Registration No<input id="pt_reg" placeholder="e.g. 261204-001" autocomplete="off"></label>
      <label for="pt_mob" style="margin-top:10px">Mobile number<input id="pt_mob" type="tel" inputmode="numeric" maxlength="10" placeholder="10 digit number" autocomplete="off"></label>
      <div class="actions" style="margin-top:14px"><button class="btn wide" id="pt_go" type="button">Show my report</button></div>
      <p class="small muted" id="pt_msg" style="margin-top:10px"></p></div></div>`;
    const msg = document.getElementById("pt_msg");
    if ((S.app.features || {}).portal === false) { document.getElementById("pt_go").disabled = true; msg.textContent = "This service is not available right now. Please ask the lab for your report."; }
    document.getElementById("pt_mob").addEventListener("input", e => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 10); });
    document.getElementById("pt_go").onclick = async () => {
      const reg = document.getElementById("pt_reg").value.trim(), mb = document.getElementById("pt_mob").value.replace(/\D/g, "");
      if (!reg || mb.length !== 10) { msg.textContent = "Enter the Reg No and the 10 digit mobile number."; return; }
      msg.textContent = "Looking for your report…";
      try {
        const key = await portalKey(PORTAL, reg, mb), s = await S.db.doc("portal/" + key).get();
        if (!s.exists) { msg.textContent = "No report found. Check the Reg No and mobile number, or ask the lab."; return; }
        location.href = location.pathname + "?r=" + encodeURIComponent(s.data().shareId);
      } catch (e) { msg.textContent = "Could not connect. Check your internet and try again."; }
    };
  }
  if (PORTAL) {
    const r0 = render;
    render = function () { if (typeof PUB !== "undefined" && PUB) return r0(); renderPortal(); };
  }


  /* ================= printable rate list ================= */
  (function () {
    const tb0 = views.tests.bind;
    views.tests.bind = function (a) {
      const r = tb0.apply(this, arguments);
      try {
        const act = document.querySelector("#view .top .actions"); if (!act || document.getElementById("rl_btn")) return r;
        const b = document.createElement("button"); b.className = "btn ghost"; b.id = "rl_btn"; b.type = "button"; b.textContent = "Print rate list";
        b.onclick = () => {
          const L = S.lab || {}, by = {};
          S.tests.forEach(t => { (by[t.category || "Other"] = by[t.category || "Other"] || []).push(t); });
          const pk = (S.packages || []), inr = n => "₹" + (+n || 0).toLocaleString("en-IN");
          const acc = (S.app && /^#[0-9a-f]{6}$/i.test(S.app.themeColor || "") ? S.app.themeColor : "#0b6e78");
          const logo = (typeof labLogo === "function" ? labLogo(L) : "") || "";
          let n = 0;
          const sec = Object.keys(by).sort().map(c => `<section class="cat"><h2>${esc2(c)}<span>${by[c].length} tests</span></h2><table>${by[c].slice().sort((x, y) => String(x.name).localeCompare(String(y.name))).map(t => `<tr><td class="n">${++n}</td><td>${esc2(t.name)}${t.code ? ` <small>${esc2(t.code)}</small>` : ""}</td><td class="r">${inr(t.price)}</td></tr>`).join("")}</table></section>`).join("");
          const pkh = pk.length ? `<section class="pk"><h2>Health packages<span>${pk.length} packages</span></h2>${pk.map(k => { const names = (k.testIds || []).map(id => (S.tests.find(t => t.id === id) || {}).name).filter(Boolean); return `<div class="pkr"><div><b>${esc2(k.name)}</b>${names.length ? `<small>Includes ${names.length} tests: ${esc2(names.join(", "))}</small>` : ""}</div><div class="r">${inr(k.price)}</div></div>`; }).join("")}</section>` : "";
          const foot = [L.homeCollection !== false ? "Home collection available" : "", L.timings ? "Timing: " + L.timings : "", L.phone ? "Call: " + L.phone : ""].filter(Boolean).join("  |  ");
          const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc2(L.name || "Lab")} - Test rate list</title><style>
@page{size:A4;margin:0}*{box-sizing:border-box}
.wrap{padding:12mm 12mm 16mm;-webkit-box-decoration-break:clone;box-decoration-break:clone}
body{font:13px/1.45 "Segoe UI",Arial,sans-serif;margin:0;padding:0;color:#14262a;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hd{display:flex;align-items:center;gap:16px;padding-bottom:12px;border-bottom:3px solid ${acc}}
.hd img{height:64px;width:64px;object-fit:contain}.hd h1{margin:0;font-size:25px;letter-spacing:.2px;color:${acc};text-transform:uppercase}
.hd p{margin:3px 0 0;color:#4a5b60;font-size:12.5px}
.bar{display:flex;justify-content:space-between;align-items:center;background:${acc};color:#fff;margin:14px 0 6px;padding:9px 14px;border-radius:6px;font-weight:700;letter-spacing:.08em}
.bar span{font-weight:500;letter-spacing:0;font-size:12.5px}
.cols{column-count:2;column-gap:22px}.cat{margin:0 0 14px}.pk{break-inside:avoid;margin:0 0 14px}h2{break-after:avoid}tr{break-inside:avoid}
h2{display:flex;justify-content:space-between;align-items:baseline;margin:0;padding:6px 10px;font-size:13px;color:${acc};background:${acc}18;border-left:4px solid ${acc};border-radius:3px}
h2 span{font-size:11px;font-weight:500;color:#5a6b70}
table{width:100%;border-collapse:collapse}td{padding:4px 8px;border-bottom:1px solid #e3ebec;vertical-align:top}
td.n{width:26px;color:#8a999d;font-size:11px}td.r,.r{text-align:right;white-space:nowrap;font-weight:700}small{color:#7a8a8e;font-size:10.5px;font-weight:400}
tr:nth-child(even) td{background:#f7fafa}
.pk{column-span:all;margin-bottom:16px}.pkr{display:flex;justify-content:space-between;gap:14px;padding:7px 10px;border-bottom:1px solid #e3ebec}.pkr small{display:block;margin-top:2px}
.note{margin-top:14px;font-size:11px;color:#6a7a7e;border-top:1px dashed #cdd9db;padding-top:8px}
.ft{position:fixed;left:0;right:0;bottom:0;padding:8px 26px;font-size:11.5px;text-align:center;color:#fff;background:${acc}}
.pr{position:fixed;top:12px;right:14px}.pr button{background:${acc};color:#fff;border:0;border-radius:8px;padding:9px 16px;font-size:14px;font-weight:700;cursor:pointer}
@media print{.pr{display:none}}
@media (max-width:640px){.cols{column-count:1}.hd h1{font-size:19px}}
</style></head><body>
<div class="pr"><button onclick="window.print()">Print</button></div>
<div class="wrap"><div class="hd">${logo ? `<img src="${esc2(logo)}" alt="">` : ""}<div><h1>${esc2(L.name || "Rate list")}</h1><p>${esc2([L.tagline, L.address].filter(Boolean).join(" · "))}${L.phone ? `<br>Phone: ${esc2(L.phone)}` : ""}${L.email ? ` · ${esc2(L.email)}` : ""}</p></div></div>
<div class="bar">TEST RATE LIST<span>As on ${esc2(fmtDate(today()))}</span></div>
${pkh}<div class="cols">${sec}</div>
<div class="note">All rates are in Indian Rupees (₹). Rates may change without prior notice. Please ask the lab for the latest rates and for report timings.</div>
</div>${foot ? `<div class="ft">${esc2(foot)}</div>` : ""}
</body></html>`;
          const url = URL.createObjectURL(new Blob([html], { type: "text/html" })); const w = window.open(url, "_blank"); if (!w) toast("Please allow pop-ups to print the rate list.", "err");
        };
        act.insertBefore(b, act.firstChild);
      } catch (e) {}
      return r;
    };
  })();


  /* ================= import rates / tests from a CSV (Excel "Save as CSV") ================= */
  (function () {
    const parseCSV = txt => {
      const rows = []; let row = [], cur = "", q = false; txt = String(txt).replace(/^﻿/, "");
      for (let i = 0; i < txt.length; i++) {
        const ch = txt[i];
        if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
        else if (ch === '"') q = true;
        else if (ch === "," || ch === ";" || ch === "\t") { row.push(cur); cur = ""; }
        else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some(x => String(x).trim())) rows.push(row); row = []; }
        else cur += ch;
      }
      row.push(cur); if (row.some(x => String(x).trim())) rows.push(row); return rows;
    };
    const SAMPLE = "name,code,price,category,sample,unit,low,high\nBlood Sugar Fasting,FBS,60,Biochemistry,Fluoride Plasma,mg/dL,70,100\nVitamin D,VITD,900,Hormones,Serum,ng/mL,30,100\n";
    const tb1 = views.tests.bind;
    views.tests.bind = function (a) {
      const r = tb1.apply(this, arguments);
      try {
        const act = document.querySelector("#view .top .actions"); if (!act || document.getElementById("imp_btn")) return r;
        const file = document.createElement("input"); file.type = "file"; file.accept = ".csv,text/csv"; file.style.display = "none";
        const b = document.createElement("button"); b.className = "btn ghost"; b.id = "imp_btn"; b.type = "button"; b.textContent = "Import rates (CSV)";
        b.onclick = () => file.click();
        const sm = document.createElement("button"); sm.className = "btn ghost"; sm.type = "button"; sm.textContent = "Sample CSV";
        sm.onclick = () => { const blob = new Blob(["﻿" + SAMPLE], { type: "text/csv" }); if (typeof saveFile === "function") saveFile("tests_import_sample.csv", blob); };
        act.insertBefore(sm, act.firstChild); act.insertBefore(b, act.firstChild); act.appendChild(file);
        file.onchange = async () => {
          const f = file.files[0]; file.value = ""; if (!f) return;
          if (f.size > 2e6) { toast("File is too big.", "err"); return; }
          const rows = parseCSV(await f.text()); if (rows.length < 2) { toast("The file has no data rows.", "err"); return; }
          const head = rows[0].map(x => String(x).trim().toLowerCase()), col = n => head.indexOf(n);
          const iN = col("name"), iC = col("code"), iP = col("price"), iCat = col("category"), iS = col("sample"), iU = col("unit"), iL = col("low"), iH = col("high");
          if (iN < 0) { toast('The first row must have column names. "name" is required (use Sample CSV).', "err"); return; }
          const get = (r, i) => i < 0 ? "" : String(r[i] ?? "").trim();
          const upd = [], add = [], skip = []; const seen = new Set();
          rows.slice(1).forEach((r, k) => {
            const name = get(r, iN); if (!name) return;
            const key = (get(r, iC) || name).toLowerCase(); if (seen.has(key)) { skip.push(k + 2); return; } seen.add(key);
            const price = get(r, iP) === "" ? null : Number(get(r, iP).replace(/[₹,\s]/g, ""));
            if (price !== null && (!isFinite(price) || price < 0)) { skip.push(k + 2); return; }
            const code = get(r, iC), cur = S.tests.find(t => (code && String(t.code || "").toLowerCase() === code.toLowerCase()) || String(t.name || "").toLowerCase() === name.toLowerCase());
            if (cur) { if (price !== null && price !== (+cur.price || 0)) upd.push({ cur, price }); return; }
            const lo = get(r, iL), hi = get(r, iH), p = { name, unit: get(r, iU), low: isNaN(Number(lo)) ? "" : lo, high: isNaN(Number(hi)) ? "" : hi };
            add.push({ name, code, price: price || 0, category: get(r, iCat) || "Other", sample: get(r, iS), method: "", note: "", params: [p] });
          });
          if (!upd.length && !add.length) { toast("Nothing to change. Rates are already the same." + (skip.length ? " Skipped rows: " + skip.slice(0, 8).join(", ") : ""), "err"); return; }
          const ok = await confirmBox(`${upd.length} existing test${upd.length === 1 ? "" : "s"} will get the new rate.\n${add.length} new test${add.length === 1 ? "" : "s"} will be added.${skip.length ? `\n${skip.length} row(s) skipped (repeat or wrong price): ${skip.slice(0, 8).join(", ")}` : ""}\n\nNormal ranges of existing tests are not changed. Continue?`, "Import", { title: "Import from CSV?" });
          if (!ok) return;
          try {
            const ops = [].concat(upd.map(u => ({ path: "tests/" + u.cur.id, data: { price: u.price }, merge: true })), add.map(t => ({ path: "tests/" + newId(), data: t })));
            for (let i = 0; i < ops.length; i += 400) { const bt = S.db.batch(); ops.slice(i, i + 400).forEach(o => { const ref = S.db.doc(lp(o.path)); o.merge ? bt.set(ref, o.data, { merge: true }) : bt.set(ref, clean(o.data)); }); await waitSave(bt.commit()); }
            toast(`Done: ${upd.length} rates updated, ${add.length} tests added.`);
          } catch (e) { toast(errMsg(e), "err"); }
        };
      } catch (e) { }
      return r;
    };
  })();

  /* ================= Hindi menu (language button next to the theme button) ================= */
  (function () {
    const HI = {
      "Work": "काम", "Lab": "लैब", "Business": "व्यापार", "Account": "खाता",
      "Dashboard": "डैशबोर्ड", "New Patient": "नया मरीज़", "Reports": "रिपोर्ट", "All Patients": "सभी मरीज़", "Samples": "सैंपल", "Tests & Rates": "जाँच और रेट",
      "Doctors": "डॉक्टर", "Home Collection": "होम कलेक्शन", "Stock / Kits": "स्टॉक / किट", "Summary": "सारांश", "Pending Dues": "बाकी रकम", "Expenses": "खर्च",
      "Staff": "स्टाफ", "Plan & Activation": "प्लान और एक्टिवेशन", "Help & Support": "मदद और सपोर्ट", "Install app": "ऐप इंस्टॉल करें", "Lab Settings": "लैब सेटिंग",
      "+ New Patient": "+ नया मरीज़", "+ Add test": "+ जाँच जोड़ें", "+ Add package": "+ पैकेज जोड़ें", "Import rates (CSV)": "रेट इम्पोर्ट (CSV)", "Print rate list": "रेट लिस्ट प्रिंट करें", "Sample CSV": "नमूना CSV",
      "Tests & Rates ": "जाँच और रेट", "Patient details": "मरीज़ का विवरण", "Title": "टाइटल", "Patient name *": "मरीज़ का नाम *", "Age *": "उम्र *", "Age in": "उम्र की इकाई", "Gender *": "लिंग *",
      "Mobile": "मोबाइल", "Referred by": "रेफर किया", "Address (optional)": "पता (वैकल्पिक)", "Sample collected on": "सैंपल कब लिया", "Sample collection": "सैंपल कहाँ से",
      "Discount": "छूट", "Type": "प्रकार", "Paid now (₹)": "अभी जमा (₹)", "Payment mode": "भुगतान का तरीका", "Mark fully paid": "पूरा भुगतान",
      "Save only": "सिर्फ सेव करें", "Save & enter results": "सेव करें और रिज़ल्ट भरें", "Save": "सेव करें", "Cancel": "रद्द करें", "Delete": "हटाएँ", "Edit": "बदलें", "Open": "खोलें", "Close": "बंद करें",
      "Subtotal": "कुल", "Net amount": "कुल रकम", "Paid": "जमा", "Balance due": "बाकी रकम", "Patient": "मरीज़", "Date": "तारीख", "Status": "स्थिति", "Amount": "रकम", "Reg No": "रजि. नं.", "REG NO": "रजि. नं.",
      "PATIENT": "मरीज़", "MOBILE": "मोबाइल", "REF. BY": "रेफर", "DATE": "तारीख", "STATUS": "स्थिति", "AMOUNT": "रकम", "Pending": "बाकी", "Ready": "तैयार", "Due": "बाकी",
      "Enter results": "रिज़ल्ट भरें", "Report": "रिपोर्ट", "WhatsApp": "व्हाट्सऐप", "Open report": "रिपोर्ट खोलें", "Download bill": "बिल डाउनलोड", "Print sample labels": "सैंपल लेबल प्रिंट",
      "Test results": "जाँच के रिज़ल्ट", "Patient ": "मरीज़", "Payment": "भुगतान", "Save & mark report ready": "सेव करें और रिपोर्ट तैयार करें", "Save draft": "ड्राफ्ट सेव करें",
      "Packages / health checkups": "पैकेज / हेल्थ चेकअप", "View summary": "सारांश देखें", "Patients today": "आज के मरीज़", "Billing today": "आज का बिल", "Collected today": "आज की वसूली", "Reports pending": "बाकी रिपोर्ट",
      "PATIENTS TODAY": "आज के मरीज़", "BILLING TODAY": "आज का बिल", "COLLECTED TODAY": "आज की वसूली", "REPORTS PENDING": "बाकी रिपोर्ट",
      "Good morning": "सुप्रभात", "Good afternoon": "नमस्कार", "Good evening": "शुभ संध्या", "Log out": "लॉग आउट", "Search in this list…": "इस लिस्ट में खोजें…",
      "Search tests by name or code…": "नाम या कोड से जाँच खोजें…", "Search tests…": "जाँच खोजें…", "Search…": "खोजें…", "Add doctor": "डॉक्टर जोड़ें", "Add booking": "बुकिंग जोड़ें", "Add expense": "खर्च जोड़ें",
      "Daily Closing": "रोज़ का हिसाब", "Settings": "सेटिंग", "Save settings": "सेटिंग सेव करें", "Backup & Restore": "बैकअप और रिस्टोर", "Search": "खोजें"
    };
    const KEYS = ["Work", "Lab", "Business", "Account", "Dashboard", "New Patient", "Reports", "All Patients", "Samples", "Tests & Rates", "Doctors", "Home Collection", "Stock / Kits", "Summary", "Pending Dues", "Expenses", "Staff", "Plan & Activation", "Help & Support", "Install app", "Lab Settings", "Daily Closing", "+ New Patient", "Patient details", "Save only", "Save & enter results", "Save", "Cancel", "Delete", "Edit", "Open", "Close", "Patient", "Date", "Status", "Amount", "Pending", "Ready", "Due", "Enter results", "Report", "WhatsApp", "Log out", "Search…", "Mobile", "Discount", "Paid", "Balance due", "Net amount", "Subtotal", "Good morning", "Good afternoon", "Good evening", "Settings", "Search"];
    const PACK = {"bn": ["কাজ", "ল্যাব", "ব্যবসা", "অ্যাকাউন্ট", "ড্যাশবোর্ড", "নতুন রোগী", "রিপোর্ট", "সব রোগী", "নমুনা", "পরীক্ষা ও রেট", "ডাক্তার", "হোম কালেকশন", "স্টক / কিট", "সারাংশ", "বকেয়া", "খরচ", "স্টাফ", "প্ল্যান ও অ্যাক্টিভেশন", "সহায়তা", "অ্যাপ ইনস্টল করুন", "ল্যাব সেটিংস", "দৈনিক হিসাব", "+ নতুন রোগী", "রোগীর বিবরণ", "শুধু সেভ করুন", "সেভ করে ফলাফল লিখুন", "সেভ করুন", "বাতিল", "মুছুন", "সম্পাদনা", "খুলুন", "বন্ধ করুন", "রোগী", "তারিখ", "অবস্থা", "পরিমাণ", "বাকি", "তৈরি", "বকেয়া", "ফলাফল লিখুন", "রিপোর্ট", "হোয়াটসঅ্যাপ", "লগ আউট", "খুঁজুন…", "মোবাইল", "ছাড়", "জমা", "বাকি টাকা", "মোট টাকা", "মোট", "সুপ্রভাত", "শুভ অপরাহ্ন", "শুভ সন্ধ্যা", "সেটিংস", "খুঁজুন"], "mr": ["काम", "लॅब", "व्यवसाय", "खाते", "डॅशबोर्ड", "नवीन रुग्ण", "अहवाल", "सर्व रुग्ण", "नमुने", "चाचण्या व दर", "डॉक्टर", "होम कलेक्शन", "स्टॉक / किट", "सारांश", "थकबाकी", "खर्च", "कर्मचारी", "प्लॅन व अ‍ॅक्टिव्हेशन", "मदत व सपोर्ट", "अ‍ॅप इन्स्टॉल करा", "लॅब सेटिंग्ज", "दैनंदिन हिशोब", "+ नवीन रुग्ण", "रुग्णाची माहिती", "फक्त सेव्ह करा", "सेव्ह करून निकाल भरा", "सेव्ह करा", "रद्द करा", "काढून टाका", "बदला", "उघडा", "बंद करा", "रुग्ण", "तारीख", "स्थिती", "रक्कम", "प्रलंबित", "तयार", "थकीत", "निकाल भरा", "अहवाल", "व्हॉट्सअ‍ॅप", "लॉग आउट", "शोधा…", "मोबाइल", "सवलत", "जमा", "बाकी रक्कम", "एकूण रक्कम", "एकूण", "शुभ प्रभात", "शुभ दुपार", "शुभ संध्याकाळ", "सेटिंग्ज", "शोधा"], "te": ["పని", "ల్యాబ్", "వ్యాపారం", "ఖాతా", "డ్యాష్‌బోర్డ్", "కొత్త రోగి", "రిపోర్టులు", "అందరు రోగులు", "నమూనాలు", "పరీక్షలు & ధరలు", "డాక్టర్లు", "హోమ్ కలెక్షన్", "స్టాక్ / కిట్లు", "సారాంశం", "బాకీలు", "ఖర్చులు", "సిబ్బంది", "ప్లాన్ & యాక్టివేషన్", "సహాయం", "యాప్ ఇన్‌స్టాల్ చేయండి", "ల్యాబ్ సెట్టింగ్స్", "రోజువారీ లెక్క", "+ కొత్త రోగి", "రోగి వివరాలు", "సేవ్ మాత్రమే", "సేవ్ చేసి ఫలితాలు నమోదు", "సేవ్ చేయండి", "రద్దు", "తొలగించండి", "మార్చండి", "తెరవండి", "మూసివేయండి", "రోగి", "తేదీ", "స్థితి", "మొత్తం", "పెండింగ్", "సిద్ధం", "బాకీ", "ఫలితాలు నమోదు", "రిపోర్ట్", "వాట్సాప్", "లాగ్ అవుట్", "వెతకండి…", "మొబైల్", "తగ్గింపు", "చెల్లించినది", "మిగిలిన మొత్తం", "నికర మొత్తం", "ఉప మొత్తం", "శుభోదయం", "శుభ మధ్యాహ్నం", "శుభ సాయంత్రం", "సెట్టింగ్స్", "వెతకండి"], "ta": ["பணி", "ஆய்வகம்", "வணிகம்", "கணக்கு", "டாஷ்போர்டு", "புதிய நோயாளி", "அறிக்கைகள்", "அனைத்து நோயாளிகள்", "மாதிரிகள்", "பரிசோதனைகள் & கட்டணம்", "மருத்துவர்கள்", "வீட்டில் மாதிரி சேகரிப்பு", "இருப்பு / கிட்கள்", "சுருக்கம்", "நிலுவைத் தொகை", "செலவுகள்", "ஊழியர்கள்", "திட்டம் & செயல்படுத்தல்", "உதவி & ஆதரவு", "செயலியை நிறுவுக", "ஆய்வக அமைப்புகள்", "தினசரி கணக்கு", "+ புதிய நோயாளி", "நோயாளி விவரங்கள்", "சேமிக்க மட்டும்", "சேமித்து முடிவுகளை உள்ளிடு", "சேமி", "ரத்து செய்", "நீக்கு", "திருத்து", "திற", "மூடு", "நோயாளி", "தேதி", "நிலை", "தொகை", "நிலுவை", "தயார்", "பாக்கி", "முடிவுகளை உள்ளிடு", "அறிக்கை", "வாட்ஸ்அப்", "வெளியேறு", "தேடு…", "கைபேசி", "தள்ளுபடி", "செலுத்தியது", "மீதித் தொகை", "நிகரத் தொகை", "துணைத் தொகை", "காலை வணக்கம்", "மதிய வணக்கம்", "மாலை வணக்கம்", "அமைப்புகள்", "தேடு"], "gu": ["કામ", "લેબ", "વ્યવસાય", "ખાતું", "ડેશબોર્ડ", "નવો દર્દી", "રિપોર્ટ", "બધા દર્દીઓ", "નમૂના", "ટેસ્ટ અને દર", "ડૉક્ટર", "હોમ કલેક્શન", "સ્ટોક / કિટ", "સારાંશ", "બાકી રકમ", "ખર્ચ", "સ્ટાફ", "પ્લાન અને એક્ટિવેશન", "મદદ અને સપોર્ટ", "એપ ઇન્સ્ટોલ કરો", "લેબ સેટિંગ", "રોજનો હિસાબ", "+ નવો દર્દી", "દર્દીની વિગત", "ફક્ત સેવ કરો", "સેવ કરી પરિણામ ભરો", "સેવ કરો", "રદ કરો", "કાઢી નાખો", "બદલો", "ખોલો", "બંધ કરો", "દર્દી", "તારીખ", "સ્થિતિ", "રકમ", "બાકી", "તૈયાર", "બાકી લેણું", "પરિણામ ભરો", "રિપોર્ટ", "વોટ્સએપ", "લોગ આઉટ", "શોધો…", "મોબાઇલ", "ડિસ્કાઉન્ટ", "જમા", "બાકી રકમ", "કુલ રકમ", "પેટા કુલ", "સુપ્રભાત", "શુભ બપોર", "શુભ સંધ્યા", "સેટિંગ", "શોધો"], "ur": ["کام", "لیب", "کاروبار", "اکاؤنٹ", "ڈیش بورڈ", "نیا مریض", "رپورٹس", "تمام مریض", "نمونے", "ٹیسٹ اور ریٹ", "ڈاکٹر", "ہوم کلیکشن", "اسٹاک / کٹس", "خلاصہ", "باقی رقم", "اخراجات", "اسٹاف", "پلان اور ایکٹیویشن", "مدد اور سپورٹ", "ایپ انسٹال کریں", "لیب سیٹنگز", "روزانہ حساب", "+ نیا مریض", "مریض کی تفصیل", "صرف محفوظ کریں", "محفوظ کریں اور نتائج درج کریں", "محفوظ کریں", "منسوخ", "حذف کریں", "ترمیم", "کھولیں", "بند کریں", "مریض", "تاریخ", "حیثیت", "رقم", "زیر التوا", "تیار", "بقایا", "نتائج درج کریں", "رپورٹ", "واٹس ایپ", "لاگ آؤٹ", "تلاش کریں…", "موبائل", "رعایت", "ادا شدہ", "باقی رقم", "کل رقم", "ذیلی کل", "صبح بخیر", "آداب", "شام بخیر", "سیٹنگز", "تلاش کریں"], "kn": ["ಕೆಲಸ", "ಲ್ಯಾಬ್", "ವ್ಯವಹಾರ", "ಖಾತೆ", "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್", "ಹೊಸ ರೋಗಿ", "ವರದಿಗಳು", "ಎಲ್ಲಾ ರೋಗಿಗಳು", "ಮಾದರಿಗಳು", "ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ದರ", "ವೈದ್ಯರು", "ಹೋಮ್ ಕಲೆಕ್ಷನ್", "ಸ್ಟಾಕ್ / ಕಿಟ್‌ಗಳು", "ಸಾರಾಂಶ", "ಬಾಕಿ ಮೊತ್ತ", "ಖರ್ಚುಗಳು", "ಸಿಬ್ಬಂದಿ", "ಪ್ಲಾನ್ ಮತ್ತು ಆಕ್ಟಿವೇಷನ್", "ಸಹಾಯ ಮತ್ತು ಬೆಂಬಲ", "ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಿ", "ಲ್ಯಾಬ್ ಸೆಟ್ಟಿಂಗ್ಸ್", "ದಿನದ ಲೆಕ್ಕ", "+ ಹೊಸ ರೋಗಿ", "ರೋಗಿಯ ವಿವರ", "ಉಳಿಸಿ ಮಾತ್ರ", "ಉಳಿಸಿ ಫಲಿತಾಂಶ ನಮೂದಿಸಿ", "ಉಳಿಸಿ", "ರದ್ದು", "ಅಳಿಸಿ", "ತಿದ್ದಿ", "ತೆರೆಯಿರಿ", "ಮುಚ್ಚಿ", "ರೋಗಿ", "ದಿನಾಂಕ", "ಸ್ಥಿತಿ", "ಮೊತ್ತ", "ಬಾಕಿ", "ಸಿದ್ಧ", "ಬಾಕಿ ಹಣ", "ಫಲಿತಾಂಶ ನಮೂದಿಸಿ", "ವರದಿ", "ವಾಟ್ಸ್ಆ್ಯಪ್", "ಲಾಗ್ ಔಟ್", "ಹುಡುಕಿ…", "ಮೊಬೈಲ್", "ರಿಯಾಯಿತಿ", "ಪಾವತಿಸಿದ್ದು", "ಉಳಿದ ಮೊತ್ತ", "ನಿವ್ವಳ ಮೊತ್ತ", "ಉಪ ಮೊತ್ತ", "ಶುಭೋದಯ", "ಶುಭ ಮಧ್ಯಾಹ್ನ", "ಶುಭ ಸಂಜೆ", "ಸೆಟ್ಟಿಂಗ್ಸ್", "ಹುಡುಕಿ"], "or": ["କାମ", "ଲ୍ୟାବ", "ବ୍ୟବସାୟ", "ଖାତା", "ଡ୍ୟାସବୋର୍ଡ", "ନୂଆ ରୋଗୀ", "ରିପୋର୍ଟ", "ସମସ୍ତ ରୋଗୀ", "ନମୁନା", "ଟେଷ୍ଟ ଓ ଦର", "ଡାକ୍ତର", "ହୋମ କଲେକ୍ସନ", "ଷ୍ଟକ୍ / କିଟ୍", "ସାରାଂଶ", "ବାକି ଟଙ୍କା", "ଖର୍ଚ୍ଚ", "କର୍ମଚାରୀ", "ପ୍ଲାନ ଓ ଆକ୍ଟିଭେସନ", "ସହାୟତା", "ଆପ୍ ଇନଷ୍ଟଲ୍ କରନ୍ତୁ", "ଲ୍ୟାବ ସେଟିଂସ", "ଦୈନିକ ହିସାବ", "+ ନୂଆ ରୋଗୀ", "ରୋଗୀଙ୍କ ବିବରଣୀ", "କେବଳ ସେଭ୍ କରନ୍ତୁ", "ସେଭ୍ କରି ଫଳାଫଳ ଲେଖନ୍ତୁ", "ସେଭ୍ କରନ୍ତୁ", "ବାତିଲ", "ଲିଭାନ୍ତୁ", "ସମ୍ପାଦନା", "ଖୋଲନ୍ତୁ", "ବନ୍ଦ କରନ୍ତୁ", "ରୋଗୀ", "ତାରିଖ", "ସ୍ଥିତି", "ପରିମାଣ", "ବାକି", "ପ୍ରସ୍ତୁତ", "ବକେୟା", "ଫଳାଫଳ ଲେଖନ୍ତୁ", "ରିପୋର୍ଟ", "ହ୍ୱାଟସଆପ୍", "ଲଗ୍ ଆଉଟ୍", "ଖୋଜନ୍ତୁ…", "ମୋବାଇଲ୍", "ରିହାତି", "ଜମା", "ବାକି ଟଙ୍କା", "ମୋଟ ଟଙ୍କା", "ଉପମୋଟ", "ସୁପ୍ରଭାତ", "ଶୁଭ ଅପରାହ୍ନ", "ଶୁଭ ସନ୍ଧ୍ୟା", "ସେଟିଂସ", "ଖୋଜନ୍ତୁ"], "ml": ["ജോലി", "ലാബ്", "ബിസിനസ്", "അക്കൗണ്ട്", "ഡാഷ്ബോർഡ്", "പുതിയ രോഗി", "റിപ്പോർട്ടുകൾ", "എല്ലാ രോഗികളും", "സാമ്പിളുകൾ", "പരിശോധനകളും നിരക്കും", "ഡോക്ടർമാർ", "ഹോം കളക്ഷൻ", "സ്റ്റോക്ക് / കിറ്റുകൾ", "സംഗ്രഹം", "കുടിശ്ശിക", "ചെലവുകൾ", "ജീവനക്കാർ", "പ്ലാൻ & ആക്ടിവേഷൻ", "സഹായം", "ആപ്പ് ഇൻസ്റ്റാൾ ചെയ്യുക", "ലാബ് ക്രമീകരണങ്ങൾ", "ദിവസത്തെ കണക്ക്", "+ പുതിയ രോഗി", "രോഗിയുടെ വിവരങ്ങൾ", "സേവ് മാത്രം", "സേവ് ചെയ്ത് ഫലം നൽകുക", "സേവ് ചെയ്യുക", "റദ്ദാക്കുക", "ഇല്ലാതാക്കുക", "തിരുത്തുക", "തുറക്കുക", "അടയ്ക്കുക", "രോഗി", "തീയതി", "നില", "തുക", "ബാക്കി", "തയ്യാർ", "കുടിശ്ശിക", "ഫലം നൽകുക", "റിപ്പോർട്ട്", "വാട്സ്ആപ്പ്", "ലോഗ് ഔട്ട്", "തിരയുക…", "മൊബൈൽ", "ഇളവ്", "അടച്ചത്", "ബാക്കി തുക", "ആകെ തുക", "ഉപമൊത്തം", "സുപ്രഭാതം", "ശുഭ ഉച്ച", "ശുഭ സായാഹ്നം", "ക്രമീകരണങ്ങൾ", "തിരയുക"], "pa": ["ਕੰਮ", "ਲੈਬ", "ਕਾਰੋਬਾਰ", "ਖਾਤਾ", "ਡੈਸ਼ਬੋਰਡ", "ਨਵਾਂ ਮਰੀਜ਼", "ਰਿਪੋਰਟਾਂ", "ਸਾਰੇ ਮਰੀਜ਼", "ਸੈਂਪਲ", "ਟੈਸਟ ਤੇ ਰੇਟ", "ਡਾਕਟਰ", "ਹੋਮ ਕਲੈਕਸ਼ਨ", "ਸਟਾਕ / ਕਿੱਟਾਂ", "ਸਾਰ", "ਬਕਾਇਆ ਰਕਮ", "ਖਰਚੇ", "ਸਟਾਫ਼", "ਪਲਾਨ ਤੇ ਐਕਟੀਵੇਸ਼ਨ", "ਮਦਦ ਤੇ ਸਹਾਇਤਾ", "ਐਪ ਇੰਸਟਾਲ ਕਰੋ", "ਲੈਬ ਸੈਟਿੰਗਾਂ", "ਰੋਜ਼ ਦਾ ਹਿਸਾਬ", "+ ਨਵਾਂ ਮਰੀਜ਼", "ਮਰੀਜ਼ ਦਾ ਵੇਰਵਾ", "ਸਿਰਫ਼ ਸੇਵ ਕਰੋ", "ਸੇਵ ਕਰ ਕੇ ਨਤੀਜੇ ਭਰੋ", "ਸੇਵ ਕਰੋ", "ਰੱਦ ਕਰੋ", "ਮਿਟਾਓ", "ਬਦਲੋ", "ਖੋਲ੍ਹੋ", "ਬੰਦ ਕਰੋ", "ਮਰੀਜ਼", "ਤਾਰੀਖ਼", "ਸਥਿਤੀ", "ਰਕਮ", "ਬਾਕੀ", "ਤਿਆਰ", "ਬਕਾਇਆ", "ਨਤੀਜੇ ਭਰੋ", "ਰਿਪੋਰਟ", "ਵਟਸਐਪ", "ਲੌਗ ਆਊਟ", "ਲੱਭੋ…", "ਮੋਬਾਈਲ", "ਛੋਟ", "ਜਮ੍ਹਾਂ", "ਬਾਕੀ ਰਕਮ", "ਕੁੱਲ ਰਕਮ", "ਉਪ-ਕੁੱਲ", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "ਸ਼ੁਭ ਦੁਪਹਿਰ", "ਸ਼ੁਭ ਸ਼ਾਮ", "ਸੈਟਿੰਗਾਂ", "ਲੱਭੋ"], "as": ["কাম", "লেব", "ব্যৱসায়", "একাউণ্ট", "ডেছব'ৰ্ড", "নতুন ৰোগী", "প্ৰতিবেদন", "সকলো ৰোগী", "নমুনা", "পৰীক্ষা আৰু ৰেট", "চিকিৎসক", "হোম কালেকশ্বন", "ষ্টক / কিট", "সাৰাংশ", "বকেয়া", "খৰচ", "কৰ্মচাৰী", "প্লান আৰু এক্টিভেশ্বন", "সহায়", "এপ ইনষ্টল কৰক", "লেব ছেটিং", "দৈনিক হিচাপ", "+ নতুন ৰোগী", "ৰোগীৰ বিৱৰণ", "মাত্ৰ ছেভ কৰক", "ছেভ কৰি ফলাফল লিখক", "ছেভ কৰক", "বাতিল", "মচি পেলাওক", "সম্পাদনা", "খোলক", "বন্ধ কৰক", "ৰোগী", "তাৰিখ", "অৱস্থা", "পৰিমাণ", "বাকী", "সাজু", "বকেয়া", "ফলাফল লিখক", "প্ৰতিবেদন", "হোৱাটছএপ", "লগ আউট", "বিচাৰক…", "মোবাইল", "ৰেহাই", "জমা", "বাকী ধন", "মুঠ ধন", "উপমুঠ", "শুভ প্ৰভাত", "শুভ দুপৰীয়া", "শুভ সন্ধিয়া", "ছেটিং", "বিচাৰক"]};
    const LANGS = [["en", "English"], ["hi", "हिन्दी"], ["bn", "বাংলা"], ["mr", "मराठी"], ["te", "తెలుగు"], ["ta", "தமிழ்"], ["gu", "ગુજરાતી"], ["ur", "اردو"], ["kn", "ಕನ್ನಡ"], ["or", "ଓଡ଼ିଆ"], ["ml", "മലയാളം"], ["pa", "ਪੰਜਾਬੀ"], ["as", "অসমীয়া"]];
    const DICT = { hi: HI }; Object.keys(PACK).forEach(l => { const d = {}; KEYS.forEach((k, i) => { d[k] = PACK[l][i]; }); DICT[l] = d; });
    const sel = "#nav span, .navsec, .btn, h1, h2, h3, th, label, .tb-date, .small, .sub, button, option, .pill, .kpi-l, .kl";
    const orig = new WeakMap(); let lang = "en", busy = false, tick = 0;
    try { const sv = localStorage.getItem("lang"); lang = DICT[sv] ? sv : "en"; } catch (e) { }
    const tr = s => { const t = s.trim(), D = DICT[lang]; return D && D[t] ? s.replace(t, D[t]) : null; };
    let gOn = false;   // true while Google Translate is translating the whole page (then the small built-in word list stays off)
    function apply(root) {
      if (gOn) return;
      busy = true;
      try {
        (root || document).querySelectorAll(sel).forEach(el => {
          if (el.closest("input,textarea,select:not(option)")) return;
          el.childNodes.forEach(n => {
            if (n.nodeType !== 3) return;
            if (lang !== "en") { const o = orig.has(n) ? orig.get(n) : n.nodeValue; const v = tr(o); if (v !== null) { if (!orig.has(n)) orig.set(n, o); if (n.nodeValue !== v) n.nodeValue = v; } else if (orig.has(n)) { if (n.nodeValue !== o) n.nodeValue = o; orig.delete(n); } }
            else if (orig.has(n)) { const o = orig.get(n); if (n.nodeValue !== o) n.nodeValue = o; orig.delete(n); }
          });
        });
        document.querySelectorAll("input[placeholder]").forEach(i => {
          const o = i.dataset.ph !== undefined ? i.dataset.ph : i.getAttribute("placeholder"), D = DICT[lang];
          if (lang !== "en" && D && D[o]) { i.dataset.ph = o; i.setAttribute("placeholder", D[o]); }
          else if (i.dataset.ph !== undefined) { i.setAttribute("placeholder", i.dataset.ph); delete i.dataset.ph; }
        });
      } catch (e) { }
      busy = false;
    }
    const setCookie = v => { const d = location.hostname, exp = v ? "" : ";expires=Thu, 01 Jan 1970 00:00:00 GMT"; document.cookie = "googtrans=" + v + ";path=/" + exp; try { document.cookie = "googtrans=" + v + ";path=/;domain=" + d + exp; } catch (e) { } };
    // Keep patient details out of Google Translate: tables, numbers, names, lab name and e-mail are marked "do not translate".
    const NT = "td, .num, #brandName, #planBox, .tb-search, input, textarea, [data-pk], .case-name, .pill";
    function markNoTranslate() { try { document.querySelectorAll(NT).forEach(e => { if (!e.classList.contains("notranslate")) { e.classList.add("notranslate"); e.setAttribute("translate", "no"); } });
      if (/^#case-/.test(location.hash)) document.querySelectorAll("#view .top h1, #view .top .sub").forEach(e => { e.classList.add("notranslate"); e.setAttribute("translate", "no"); }); } catch (e) { } }
    function startGoogle(nl) {
      if (nl === "en") return;
      gOn = true;
      let done = false;
      const fail = () => { if (done) return; done = true; gOn = false; setCookie(""); toast("Full-page translation could not start (no internet or blocked). Showing the basic menu translation instead.", "err"); apply(); };
      const hold = setTimeout(fail, 9000);
      window.__gtInit = () => { try {
        let box = document.getElementById("gt_el"); if (!box) { box = document.createElement("div"); box.id = "gt_el"; box.style.cssText = "position:absolute;left:-9999px;top:0;height:0;overflow:hidden"; document.body.appendChild(box); }
        new google.translate.TranslateElement({ pageLanguage: "en", includedLanguages: "hi,bn,mr,te,ta,gu,ur,kn,or,ml,pa,as", autoDisplay: false }, "gt_el");
        let tries = 0; const iv = setInterval(() => { const c = document.querySelector("select.goog-te-combo"); tries++;
          if (c) { clearInterval(iv); clearTimeout(hold); done = true; c.value = nl; c.dispatchEvent(new Event("change")); markNoTranslate(); }
          else if (tries > 40) clearInterval(iv); }, 250);
      } catch (e) { fail(); } };
      if (window.google && window.google.translate && window.google.translate.TranslateElement) { window.__gtInit(); return; }
      const sc = document.createElement("script"); sc.src = "https://translate.google.com/translate_a/element.js?cb=__gtInit"; sc.async = true; sc.onerror = fail; document.head.appendChild(sc);
    }
    { const gs = document.createElement("style"); gs.textContent = ".goog-te-banner-frame,.skiptranslate>iframe,#goog-gt-tt,.goog-tooltip{display:none!important}body{top:0!important}.goog-text-highlight{background:none!important;box-shadow:none!important}"; document.head.appendChild(gs); }
    const app = document.querySelector(".app") || document.body;
    new MutationObserver(() => { if (busy || tick) return; tick = requestAnimationFrame(() => { tick = 0; if (gOn) markNoTranslate(); else apply(); }); }).observe(app, { childList: true, subtree: true });
    const bar = document.querySelector(".tb-right"), th = document.getElementById("themeBtn");
    if (bar && th) {
      const b = document.createElement("select"); b.id = "langBtn"; b.title = "Language / भाषा"; b.setAttribute("aria-label", "Language"); b.style.cssText = "width:auto;max-width:120px;padding:6px 8px;border-radius:10px;font-size:13px";
      b.innerHTML = LANGS.map(([k, n]) => `<option value="${k}"${k === lang ? " selected" : ""}>${n}</option>`).join("");
      b.onchange = () => { const nl = b.value; try { localStorage.setItem("lang", nl); } catch (e) { }
        if (nl === "en" || gOn) { setCookie(nl === "en" ? "" : "/en/" + nl); location.reload(); return; }   // switching needs a clean page, so reload once
        lang = nl; document.documentElement.lang = lang; startGoogle(nl); };
      bar.insertBefore(b, th);
    }
    { const st = document.createElement("style"); st.textContent = 'html:not([lang="en"]):not([lang=""]) .app *{letter-spacing:normal!important}'; document.head.appendChild(st); }
    document.documentElement.lang = lang;
    if (lang !== "en") { setCookie("/en/" + lang); startGoogle(lang); } else apply();
  })();


  /* ================= change history of every report (who changed what, and when) ================= */
  (function () {
    const put0 = g.put;
    const who = () => { const e = (S.user && S.user.email) || "user"; return S.isStaff ? e + " (staff)" : e; };
    const rup = v => "₹" + (+v || 0).toLocaleString("en-IN");
    function describe(o, n) {
      const out = [];
      if (o.status !== n.status && n.status) out.push(n.status === "completed" ? "Report marked ready" : "Report opened again for editing");
      const ch = [];
      (n.tests || []).forEach(t => { const ot = (o.tests || []).find(x => x.testId === t.testId); if (!ot) return;
        (t.params || []).forEach((p, i) => { const op = (ot.params || [])[i]; if (!p.head && op && String(op.value ?? "") !== String(p.value ?? "") && (String(op.value ?? "") !== "" )) ch.push(`${p.name}: ${op.value} → ${p.value === "" ? "(blank)" : p.value}`); }); });
      if (ch.length) out.push("Result changed (" + ch.slice(0, 4).join("; ") + (ch.length > 4 ? "; +" + (ch.length - 4) + " more" : "") + ")");
      const on = (o.tests || []).length, nn = (n.tests || []).length; if (on !== nn) out.push("Tests changed (" + on + " → " + nn + ")");
      if ((+o.discount || 0) !== (+n.discount || 0)) out.push("Discount " + rup(o.discount) + " → " + rup(n.discount));
      const op = (o.payments || []).length, np = (n.payments || []).length;
      if (np > op) (n.payments || []).slice(op).forEach(p => out.push("Payment " + rup(p.amount) + (p.mode ? " (" + p.mode + ")" : "") + " received"));
      else if (np < op) out.push("Payment entry removed");
      const a = o.patient || {}, b = n.patient || {};
      if (["name", "age", "gender", "mobile"].some(k => String(a[k] ?? "") !== String(b[k] ?? ""))) out.push("Patient details edited");
      return out;
    }
    if (typeof put0 === "function") g.put = async function (path, data) {
      try {
        const m = /^cases\/([^/]+)$/.exec(String(path));
        if (m && data && typeof data === "object") {
          const old = S.cases.find(c => c.id === m[1]);
          if (old) { const acts = describe(old, data); if (acts.length) data.history = (old.history || []).concat(acts.map(act => ({ at: new Date().toISOString(), by: who(), act }))).slice(-40); }
        }
      } catch (e) { }
      return put0.apply(this, arguments);
    };
    const ch0 = views.case.html;
    views.case.html = function (id) {
      const base = ch0.apply(this, arguments);
      try {
        if (typeof cw === "undefined" || !cw || cw.id !== id || !(cw.history || []).length) return base;
        const rows = cw.history.slice().reverse().slice(0, 15).map(h => `<tr><td class="small" style="white-space:nowrap">${esc2(fmtDT(h.at))}</td><td class="small">${esc2(h.by)}</td><td class="small">${esc2(h.act)}</td></tr>`).join("");
        return base + `<section class="card" id="histLog" style="margin-top:16px"><h2>Change history</h2><p class="small muted" style="margin:-6px 0 8px">Who changed this report and when. Only the last 15 changes are shown.</p><div class="tbl-wrap"><table><thead><tr><th>When</th><th>Who</th><th>What</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
      } catch (e) { return base; }
    };
  })();


  /* ================= Help page: what works without internet ================= */
  (function () {
    const h0 = views.help && views.help.html; if (!h0) return;
    views.help.html = function () {
      const base = h0.apply(this, arguments);
      return base + `<section class="card" style="margin-top:16px"><h2>Working without internet</h2>
        <p class="small muted" style="margin:-6px 0 8px">Open the website once with internet and it stays ready on this device. After that, a short break in the internet does not stop your work.</p>
        <div class="grid2"><div><b>Works offline</b><ul class="small" style="margin:6px 0 0;padding-left:18px"><li>Register patients and bill them</li><li>Enter results and make the report PDF</li><li>Search patients, tests and old reports</li><li>Stock, expenses, dues and summaries of data already on this device</li></ul></div>
        <div><b>Needs internet</b><ul class="small" style="margin:6px 0 0;padding-left:18px"><li>The first login and plan checks</li><li>Sending WhatsApp, QR online reports and the patient portal</li><li>Uploading your work to the server (it uploads by itself when internet returns)</li><li>Buying or activating a plan</li></ul></div></div>
        <p class="small muted" style="margin:10px 0 0">Tip: keep this device's date and time correct, and connect to the internet at least once a day so your work is saved on the server.</p></section>`;
    };
  })();


  /* ================= usage numbers for the admin: last seen and reports registered ================= */
  (function () {
    const s0 = g.saveCaseWithRegNo;
    if (typeof s0 === "function") g.saveCaseWithRegNo = async function (id, c) {
      const isNew = !S.cases.some(x => x.id === id); const ok = await s0.apply(this, arguments);
      try { if (ok && isNew && !S.isStaff && S.user && S.db) S.db.doc("users/" + S.user.uid).set({ reports: firebase.firestore.FieldValue.increment(1) }, { merge: true }).catch(() => {}); } catch (e) { }
      return ok;
    };
    let last = 0;
    setInterval(() => { try { if (S.isStaff || !S.user || !S.db || navigator.onLine === false || Date.now() - last < 6 * 3600e3) return; last = Date.now();
      S.db.doc("users/" + S.user.uid).set({ lastSeen: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true }).catch(() => { last = 0; }); } catch (e) { } }, 8000);
  })();

  /* quick search box above every long list (doctors, bookings, dues, staff, expenses, stock) */
  ["doctors", "bookings", "dues", "staff", "expenses", "stock", "summary"].forEach(name => {
    const v = views[name]; if (!v || !v.bind) return; const b0 = v.bind;
    v.bind = function (a) {
      const r = b0.apply(this, arguments);
      try {
        document.querySelectorAll("#view .tbl-wrap").forEach((w, i) => {
          const t = w.querySelector("table"); if (!t || w.dataset.sf) return;
          const rows = [...t.querySelectorAll("tbody tr")].filter(x => x.querySelector("td") && !x.querySelector("td[colspan]"));
          if (rows.length < 6 || w.parentElement.querySelector('input[type="search"]')) return;
          w.dataset.sf = "1";
          const inp = document.createElement("input"); inp.type = "search"; inp.placeholder = "Search in this list…"; inp.setAttribute("aria-label", "Search in this list"); inp.autocomplete = "off";
          inp.style.cssText = "width:100%;max-width:340px;box-sizing:border-box;margin:0 0 10px";
          const none = document.createElement("div"); none.className = "empty small muted"; none.style.display = "none"; none.textContent = "Nothing found. Try another word.";
          w.parentNode.insertBefore(inp, w); w.parentNode.insertBefore(none, w.nextSibling);
          inp.addEventListener("input", () => { const q = inp.value.trim().toLowerCase(); let n = 0; rows.forEach(x => { const ok = !q || x.textContent.toLowerCase().includes(q); x.style.display = ok ? "" : "none"; if (ok) n++; }); none.style.display = n ? "none" : ""; });
        });
      } catch (e) {}
      return r;
    };
  });


  /* ---- Login User ID card in Settings (existing labs can set / change their User ID) ---- */
  if (views.settings) {
    const sh0 = views.settings.html, sb0 = views.settings.bind;
    views.settings.html = function () {
      const base = sh0.apply(views.settings, arguments);
      if (S.isStaff || S.isAdmin) return base;
      const cur = (S.profile && S.profile.loginId) || "";
      const card = `<section class="card form" style="max-width:760px;margin-bottom:16px" id="uidCard"><h2>🔑 Login User ID</h2><p class="small muted" style="margin:-6px 0 0">Set a User ID so you can log in with it instead of the email. Your password stays the same.</p><label for="uid_in">User ID<input id="uid_in" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(cur)}" placeholder="e.g. lakshmilab (4-20 letters, numbers, . _)"></label><div class="actions"><button class="btn" id="uid_save" type="button">Save User ID</button></div></section>`;
      return base.replace('<section class="card form" style="max-width:760px;margin-bottom:16px" id="backupCard">', card + '<section class="card form" style="max-width:760px;margin-bottom:16px" id="backupCard">');
    };
    views.settings.bind = function () {
      sb0.apply(views.settings, arguments);
      const b = document.getElementById("uid_save"); if (!b) return;
      b.onclick = async () => {
        const v = cleanUid(document.getElementById("uid_in").value), old = (S.profile && S.profile.loginId) || "";
        if (!okUid(v)) { toast("User ID: 4 to 20 letters, numbers, dot or underscore.", "err"); return; }
        if (v === old) { toast("This is already your User ID."); return; }
        b.disabled = true;
        try {
          const ex = await S.db.doc("usernames/" + v).get();
          if (ex.exists) { toast("This User ID is taken. Choose another.", "err"); b.disabled = false; return; }
          const batch = S.db.batch();
          if (old) batch.delete(S.db.doc("usernames/" + old));
          batch.set(S.db.doc("usernames/" + v), { uid: S.user.uid, email: String(S.user.email || "").toLowerCase() });
          batch.set(S.db.doc("users/" + S.user.uid), { loginId: v }, { merge: true });
          await batch.commit(); S.profile.loginId = v; toast("User ID saved. Next time log in with " + v);
        } catch (e) { toast("Could not save: " + (e.code || e.message), "err"); }
        b.disabled = false;
      };
    };
  }


  /* ---- Phone menu: one clear "Menu" button with every option, Log out, plan and help links ---- */
  (function phoneMenu() {
    const side = document.querySelector(".side"); if (!side || document.getElementById("pmBtn")) return;
    const css = document.createElement("style");
    css.textContent = `#pmBtn,#pmFab{display:none}
@media (max-width:900px){
  #pmBtn{display:inline-flex;align-items:center;gap:6px;flex:none;border:0;border-radius:10px;background:rgba(255,255,255,.16);color:#fff;font:inherit;font-weight:700;font-size:14px;padding:9px 12px;cursor:pointer}
  body.auth #pmBtn,body.auth #pmFab{display:none}
  #pmFab{display:flex;position:fixed;right:14px;bottom:16px;z-index:30;align-items:center;gap:6px;background:var(--accent,#0b6e78);color:#fff;text-decoration:none;font-weight:700;padding:13px 18px;border-radius:999px;box-shadow:0 6px 18px rgba(0,0,0,.28)}
  body.auth #pmFab,body.pm-open #pmFab,body.pm-hidefab #pmFab{display:none}
}
#pmOv{position:fixed;inset:0;z-index:200;background:rgba(0,0,0,.45);display:none}
#pmOv.on{display:block}
#pmPanel{position:absolute;inset:0 0 0 0;max-width:520px;margin:0 auto;background:var(--bg,#f1f5f6);color:var(--ink,#0f2a2e);overflow-y:auto;padding:14px 14px 40px;-webkit-overflow-scrolling:touch}
#pmPanel .pmtop{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px}
#pmPanel .pmtop b{font-size:18px}
#pmPanel .pmx{border:0;background:var(--card,#fff);border-radius:10px;font-size:20px;line-height:1;padding:8px 13px;cursor:pointer;color:inherit}
#pmPanel .pmwho{font-size:13px;color:var(--muted,#5b7075);margin:0 0 12px;word-break:break-all}
#pmPanel h4{margin:16px 2px 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted,#5b7075)}
#pmPanel .pmgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#pmPanel .pmgrid a{display:flex;align-items:center;gap:10px;background:var(--card,#fff);border:1px solid var(--line,#dbe6e8);border-radius:12px;padding:13px 12px;color:inherit;text-decoration:none;font-weight:600;font-size:14.5px;min-height:52px}
#pmPanel .pmgrid a.on{border-color:var(--accent,#0b6e78);color:var(--accent,#0b6e78)}
#pmPanel .pmgrid svg{flex:none;width:22px;height:22px}
#pmPanel .pmbox{background:var(--card,#fff);border:1px solid var(--line,#dbe6e8);border-radius:12px;padding:12px;margin-top:10px;font-size:13px}
#pmPanel .pmlegal{margin-top:14px;font-size:12.5px;text-align:center;color:var(--muted,#5b7075)}
#pmPanel .pmlegal a{color:inherit;margin:0 4px}
#pmPanel .pmout{width:100%;margin-top:14px;justify-content:center;padding:13px}`;
    document.head.appendChild(css);
    const btn = document.createElement("button"); btn.id = "pmBtn"; btn.type = "button"; btn.setAttribute("aria-label", "Open menu");
    btn.innerHTML = '<span style="font-size:18px;line-height:1">☰</span> Menu';
    side.insertBefore(btn, side.firstChild.nextSibling || null);
    const fab = document.createElement("a"); fab.id = "pmFab"; fab.href = "#register"; fab.innerHTML = "＋ New Patient"; document.body.appendChild(fab);
    /* bottom bar for phones: the 4 things used all day + Menu (hidden on desktop by CSS) */
    const mb = document.createElement("nav"); mb.id = "mbNav"; mb.setAttribute("aria-label", "Quick menu"); document.body.appendChild(mb);
    const MB = [["dashboard", "Home"], ["register", "New patient"], ["cases", "Reports"], ["patients", "Patients"]];
    const mbDraw = () => {
      const src = document.getElementById("nav"); if (!src) return;
      const h = (location.hash.replace("#", "").split("-")[0].split("/")[0]) || "dashboard";
      let out = "";
      MB.forEach(([r, label]) => {
        const a = src.querySelector('[data-r="' + r + '"]'); if (!a || getComputedStyle(a).display === "none") return;
        const svg = a.querySelector("svg");
        out += `<a href="#${r}" class="${h === r || (r === "cases" && h === "view") ? "on" : ""}">${svg ? svg.outerHTML : ""}<span>${label}</span></a>`;
      });
      out += `<button type="button" id="mbMore"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg><span>Menu</span></button>`;
      if (mb.dataset.k !== out) { mb.dataset.k = out; mb.innerHTML = out; const m = document.getElementById("mbMore"); if (m) m.onclick = () => btn.click(); }
    };
    const ov = document.createElement("div"); ov.id = "pmOv"; document.body.appendChild(ov);
    const close = () => { ov.classList.remove("on"); document.body.classList.remove("pm-open"); };
    const fabSync = () => { const h = location.hash.replace("#", ""); document.body.classList.toggle("pm-hidefab", !h || /^(register|case|login|help)/.test(h) || !!document.getElementById("signForm") || !document.getElementById("whoami") || !(S && S.user && S.status === "ready")); };
    window.addEventListener("hashchange", () => { fabSync(); mbDraw(); close(); });
    const mbSync = () => { const h = location.hash.replace("#", ""); document.body.classList.toggle("mb-hide", /^(register|case-|login)/.test(h) || !(S && S.user && S.status === "ready") || !document.getElementById("whoami")); };
    window.addEventListener("hashchange", mbSync);
    setInterval(() => { fabSync(); mbDraw(); mbSync(); }, 1500); fabSync(); mbDraw(); mbSync();
    const open = () => {
      const nav = document.getElementById("nav"); if (!nav) return;
      let sec = "", html = "", cur = "";
      Array.from(nav.children).forEach(el => {
        if (el.classList.contains("navsec")) { if (cur) html += `<h4>${esc(sec)}</h4><div class="pmgrid">${cur}</div>`; sec = el.textContent; cur = ""; return; }
        if (el.tagName !== "A" || getComputedStyle(el).display === "none") return;
        const svg = el.querySelector("svg"), label = (el.querySelector("span") || el).textContent.trim();
        cur += `<a href="${esc(el.getAttribute("href") || "#")}" data-pmid="${esc(el.id || "")}" class="${el.classList.contains("on") ? "on" : ""}">${svg ? svg.outerHTML : ""}<span>${esc(label)}</span></a>`;
      });
      if (cur) html += `<h4>${esc(sec)}</h4><div class="pmgrid">${cur}</div>`;
      const who = (document.getElementById("whoami") || {}).textContent || "", plan = (document.getElementById("planBox") || {}).innerHTML || "";
      const nm = (S.lab && S.lab.name) || (S.profile && S.profile.labName) || "";
      ov.innerHTML = `<div id="pmPanel" role="dialog" aria-label="Menu"><div class="pmtop"><b>${esc(nm || "Menu")}</b><button class="pmx" type="button" aria-label="Close menu">✕</button></div>${who ? `<p class="pmwho">${esc(who)}</p>` : ""}${html}${plan ? `<div class="pmbox">${plan}</div>` : ""}<button class="btn ghost pmout" id="pmOut" type="button">Log out</button><div class="pmlegal"><a href="home.html">About</a> · <a href="privacy.html" target="_blank" rel="noopener">Privacy</a> · <a href="terms.html" target="_blank" rel="noopener">Terms</a> · <a href="refund.html" target="_blank" rel="noopener">Refund</a></div></div>`;
      ov.classList.add("on"); document.body.classList.add("pm-open");
    };
    btn.onclick = open;
    ov.addEventListener("click", e => {
      if (e.target === ov || e.target.closest(".pmx")) { close(); return; }
      const a = e.target.closest("a[data-pmid]");
      if (a) { if (a.dataset.pmid === "navInstall") { e.preventDefault(); close(); const ni = document.getElementById("navInstall"); if (ni) ni.click(); } else close(); return; }
      if (e.target.closest("#pmOut")) { close(); const lb = document.getElementById("logoutBtn"); if (lb) lb.click(); }
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    const gq = document.getElementById("gq"); if (gq && !gq.dataset.full) { gq.dataset.full = gq.placeholder; const fit = () => { gq.placeholder = innerWidth <= 600 ? "Search patient…" : gq.dataset.full; }; fit(); addEventListener("resize", fit); }
  })();

  if (typeof render === "function" && (PORTAL || S.user)) { try { render(); } catch (e) {} }
})();

/* Tab pill glide: the highlight of segmented tab buttons (.seg) slides to the newly chosen tab instead of jumping. Visual only. */
(function () {
  try {
    const pos = new Map(); let raf = 0;
    const keyOf = seg => location.hash.split("?")[0] + "|" + (seg.id || "") + "|" + [...document.querySelectorAll(".seg")].indexOf(seg);
    const place = seg => {
      const on = seg.querySelector(":scope > button.on"); let pill = seg.querySelector(":scope > .segpill");
      if (!on || !on.offsetWidth) { if (pill) pill.style.opacity = "0"; return; }
      const to = { left: on.offsetLeft, top: on.offsetTop, width: on.offsetWidth, height: on.offsetHeight }, k = keyOf(seg);
      const apply = (p, v) => { p.style.left = v.left + "px"; p.style.top = v.top + "px"; p.style.width = v.width + "px"; p.style.height = v.height + "px"; p.style.opacity = "1"; };
      if (!pill) {
        pill = document.createElement("span"); pill.className = "segpill"; pill.setAttribute("aria-hidden", "true"); seg.prepend(pill); seg.classList.add("pg");
        pill.style.transition = "none"; apply(pill, pos.get(k) || to); void pill.offsetWidth;   // start where the old pill was (after a re-render)
      }
      pill.style.transition = ""; apply(pill, to); pos.set(k, to);
    };
    const run = () => { raf = 0; document.querySelectorAll(".seg").forEach(place); };
    new MutationObserver(() => { if (!raf) raf = requestAnimationFrame(run); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", () => { if (!raf) raf = requestAnimationFrame(run); });
    raf = requestAnimationFrame(run);
  } catch (e) { console.warn("pill glide", e); }
})();
