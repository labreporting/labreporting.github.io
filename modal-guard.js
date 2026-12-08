/* Every popup gets a Close (X) button at the top, Esc closes it, and no popup stays open after the page changes. */
(function () {
  var m = document.getElementById("modal"); if (!m || window.__modalGuard) return; window.__modalGuard = 1;
  var st = document.createElement("style");
  st.textContent = ".mbox{position:relative;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow-y:auto}" +
    ".mclose{position:absolute;top:8px;right:8px;width:36px;height:36px;border-radius:50%;border:0;background:var(--bg,#eef3f4);color:var(--ink,#0f2a2e);font-size:24px;line-height:1;cursor:pointer;display:grid;place-items:center;z-index:3;padding:0}" +
    ".mclose:hover{background:var(--line,#dbe6e8)}.mbox>h2:first-of-type,.mbox>h3:first-of-type{padding-right:34px}.mbox.pop>h3{padding-right:0}";
  document.head.appendChild(st);
  function dismiss() {
    var box = m.querySelector(".mbox"); if (!box || m.querySelector(".mback.out")) return;
    var cancel = box.querySelector('[data-a="0"],#mCancel');
    if (!cancel) Array.prototype.some.call(box.querySelectorAll("button"), function (b) { if (/^(cancel|close|no|later|not now|back)$/i.test(b.textContent.trim())) { cancel = b; return true; } });
    if (cancel) { cancel.click(); setTimeout(function () { if (m.querySelector(".mbox") && !m.querySelector(".mback.out")) m.innerHTML = ""; }, 300); return; }
    var x = box.querySelector(".mx"); if (x) { x.click(); return; }
    m.innerHTML = "";
  }
  window.dismissModal = dismiss;
  function addX() {
    var box = m.querySelector(".mbox"); if (!box || box.querySelector(".mclose,.mx")) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "mclose"; b.setAttribute("aria-label", "Close"); b.innerHTML = "&times;";
    b.onclick = function (e) { e.stopPropagation(); dismiss(); };
    box.insertBefore(b, box.firstChild);
  }
  new MutationObserver(addX).observe(m, { childList: true, subtree: true });
  addX();
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !e.defaultPrevented && m.querySelector(".mbox")) dismiss(); });
  window.addEventListener("hashchange", function () { if (m.querySelector(".mbox")) dismiss(); });
})();
