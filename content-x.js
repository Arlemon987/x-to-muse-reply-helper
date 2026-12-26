// X to Muse Reply Helper - X page side
// Select text -> floating button at selection end -> panel with reply options.

(() => {
  // Replace any older injected version instead of stacking panels.
  if (window.__xToMuseXHost) window.__xToMuseXHost.remove();
  if (window.__xToMuseXHandler) {
    try {
      chrome.runtime.onMessage.removeListener(window.__xToMuseXHandler);
    } catch (e) {}
  }
  window.__xToMuseXInjected = "1.1.0";

  const host = document.createElement("div");
  // No id or identifying attributes: nothing in the page DOM names the extension.
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647;";
  document.documentElement.appendChild(host);
  window.__xToMuseXHost = host;
  const root = host.attachShadow({ mode: "closed" });

  root.innerHTML = `
    <style>
      * { box-sizing: border-box; font-family: -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
      .send-btn {
        position: fixed; pointer-events: auto; display: none;
        background: #1d9bf0; color: #fff; border: none; border-radius: 999px;
        padding: 8px 16px; font-size: 14px; font-weight: 700; cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,.35); white-space: nowrap;
      }
      .send-btn:hover { background: #1a8cd8; }
      .panel {
        position: fixed; pointer-events: auto; display: none;
        right: 16px; bottom: 16px;
        width: min(420px, calc(100vw - 24px)); max-height: min(76vh, 680px);
        min-width: 300px; min-height: 180px; resize: both;
        overflow-y: auto; background: #15202b; color: #e7e9ea;
        border: 1px solid #38444d; border-radius: 16px;
        box-shadow: 0 12px 40px rgba(0,0,0,.55); padding: 14px;
      }
      .panel-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;
        cursor: move; user-select: none; touch-action: none; padding: 2px 0 6px; }
      .drag-hint { color:#536471; font-size:15px; margin-right:7px; letter-spacing:1px; }
      .panel-title { font-size:15px; font-weight:800; }
      .close { background:none;border:none;color:#8b98a5;font-size:20px;cursor:pointer;line-height:1;padding:2px 6px; }
      .close:hover { color:#fff; }
      .source { font-size:12.5px; color:#8b98a5; background:#1e2a36; border-radius:10px;
        padding:8px 10px; margin-bottom:12px; max-height:64px; overflow:hidden; }
      .card { background:#1e2a36; border:1px solid #2f3d4a; border-radius:12px; padding:10px 12px; margin-bottom:10px; }
      .style { font-size:11px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; color:#1d9bf0; margin-bottom:5px; }
      .reply-text { font-size:14.5px; line-height:1.45; white-space:pre-wrap; word-break:break-word;
        border-radius:8px; padding:4px 6px; margin:-4px -6px; outline:none; cursor:text; }
      .reply-text:focus { background:#15202b; box-shadow:0 0 0 1px #1d9bf0; }
      .edit-hint { font-size:11px; color:#536471; margin-top:7px; }
      .row { display:flex; gap:8px; margin-top:9px; }
      .copy { background:#1d9bf0;color:#fff;border:none;border-radius:999px;padding:6px 16px;
        font-size:13px;font-weight:700;cursor:pointer; }
      .copy:hover { background:#1a8cd8; }
      .copy.done { background:#00ba7c; }
      .panel { animation: panelIn .28s cubic-bezier(.2,.9,.3,1.2); }
      @keyframes panelIn { from { opacity:0; transform: translateY(14px) scale(.97); }
                           to { opacity:1; transform: translateY(0) scale(1); } }
      .card { animation: cardIn .35s ease both; }
      @keyframes cardIn { from { opacity:0; transform: translateY(10px); }
                          to { opacity:1; transform: translateY(0); } }
      .copy.done { animation: pop .3s ease; }
      @keyframes pop { 0% { transform: scale(1); } 50% { transform: scale(1.14); } 100% { transform: scale(1); } }
      .loading { padding: 8px 2px 4px; }
      .loading-top { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
      .orb { width:42px; height:42px; border-radius:50%; flex:0 0 auto; position:relative;
        background: conic-gradient(from 0deg, #1d9bf0, #7856ff, #ffd400, #1d9bf0);
        animation: orbSpin 1.6s linear infinite, orbPulse 1.6s ease-in-out infinite;
        box-shadow: 0 0 18px rgba(29,155,240,.55); }
      .orb::after { content:"✦"; position:absolute; inset:0; display:flex; align-items:center;
        justify-content:center; color:#fff; font-size:19px; animation: orbSpinRev 1.6s linear infinite; }
      @keyframes orbSpin { to { transform: rotate(360deg); } }
      @keyframes orbSpinRev { to { transform: rotate(-360deg); } }
      @keyframes orbPulse { 0%,100% { scale:1; } 50% { scale:1.1; } }
      .status { font-size:14.5px; font-weight:700; color:#e7e9ea; line-height:1.4; }
      .status-sub { font-size:12.5px; color:#8b98a5; margin-top:2px; }
      .dots span { animation: dotBlink 1.2s infinite; opacity:.25; }
      .dots span:nth-child(2) { animation-delay:.2s; }
      .dots span:nth-child(3) { animation-delay:.4s; }
      @keyframes dotBlink { 0%,100% { opacity:.25; } 50% { opacity:1; } }
      .progress { height:5px; border-radius:99px; background:#1e2a36; overflow:hidden; margin-bottom:14px; }
      .progress-bar { height:100%; width:38%; border-radius:99px;
        background: linear-gradient(90deg, #1d9bf0, #7856ff, #ffd400);
        animation: progressSlide 1.25s ease-in-out infinite; }
      @keyframes progressSlide { 0% { transform: translateX(-110%); }
                                 100% { transform: translateX(280%); } }
      .skeleton { background:#1e2a36; border:1px solid #2f3d4a; border-radius:12px;
        padding:12px; margin-bottom:10px; overflow:hidden; position:relative; }
      .sk-line { height:11px; border-radius:6px; background:#2b3a4a; margin-bottom:8px; }
      .sk-line.short { width:55%; margin-bottom:0; }
      .skeleton::after { content:""; position:absolute; inset:0;
        background: linear-gradient(100deg, transparent 30%, rgba(255,255,255,.09) 50%, transparent 70%);
        animation: shimmer 1.3s infinite; }
      @keyframes shimmer { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
      @media (prefers-reduced-motion: reduce) {
        .panel, .card, .orb, .orb::after, .progress-bar, .skeleton::after, .dots span { animation: none; }
      }
      .error { color:#f4212e; font-size:13.5px; line-height:1.5; padding:4px 2px 10px; }
      .again { background:none; border:1px solid #38444d; color:#e7e9ea; border-radius:999px;
        padding:6px 14px; font-size:13px; font-weight:700; cursor:pointer; }
      .again:hover { background:#1e2a36; }
    </style>
    <button class="send-btn" id="sendBtn">✦ Send to Muse</button>
    <div class="panel" id="panel">
      <div class="panel-head" id="panelHead" title="Drag to move · double-click to reset to bottom-right">
        <div class="panel-title"><span class="drag-hint">⠿</span>✦ Reply options</div>
        <button class="close" id="closeBtn" title="Close">×</button>
      </div>
      <div class="source" id="sourceText"></div>
      <div id="body"></div>
    </div>
  `;

  const sendBtn = root.getElementById("sendBtn");
  const panel = root.getElementById("panel");
  const body = root.getElementById("body");
  const sourceText = root.getElementById("sourceText");
  root.getElementById("closeBtn").addEventListener("click", () => {
    panel.style.display = "none";
    if (typeof stopLoading === "function") stopLoading();
  });

  let selectedText = "";
  let anchor = { x: 0, y: 0 };
  let currentId = null;

  function hideButton() {
    sendBtn.style.display = "none";
  }

  function showButtonForSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return hideButton();
    const text = sel.toString().trim();
    if (text.length < 10) return hideButton();

    // End point of the selection.
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(false);
    let rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      rect = sel.getRangeAt(0).getBoundingClientRect();
    }

    selectedText = text;
    anchor = { x: rect.left, y: rect.bottom };

    sendBtn.style.display = "block";
    const bw = sendBtn.offsetWidth || 150;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - bw - 8));
    let top = rect.bottom + 8;
    if (top + 44 > window.innerHeight) top = Math.max(8, rect.top - 44);
    sendBtn.style.left = left + "px";
    sendBtn.style.top = top + "px";
  }

  // Selection finished (mouse or keyboard) or user pressed copy.
  document.addEventListener("mouseup", () => setTimeout(showButtonForSelection, 10), true);
  document.addEventListener("keyup", (e) => {
    if (e.shiftKey || e.key === "Shift") setTimeout(showButtonForSelection, 10);
  }, true);
  document.addEventListener("copy", () => setTimeout(showButtonForSelection, 10), true);
  document.addEventListener("mousedown", (e) => {
    if (!e.composedPath().includes(host)) hideButton();
  }, true);
  window.addEventListener("scroll", hideButton, true);

  // Panel position: default bottom-right of the display. Drag the header to
  // move it anywhere; the position is remembered. Double-click the header
  // to reset it to bottom-right.
  let panelPos = null; // { left, top } once the user drags it
  chrome.storage.local.get({ panelPos: null }, (s) => {
    if (s.panelPos && typeof s.panelPos.left === "number") panelPos = s.panelPos;
  });

  function placePanel() {
    panel.style.display = "block";
    if (panelPos) {
      const pw = panel.offsetWidth || 420;
      const ph = panel.offsetHeight || 300;
      const left = Math.max(0, Math.min(panelPos.left, window.innerWidth - Math.min(pw, 120)));
      const top = Math.max(0, Math.min(panelPos.top, window.innerHeight - 60));
      panel.style.left = left + "px";
      panel.style.top = top + "px";
      panel.style.right = "auto";
      panel.style.bottom = "auto";
    } else {
      // Default: bottom-right corner.
      panel.style.left = "auto";
      panel.style.top = "auto";
      panel.style.right = "16px";
      panel.style.bottom = "16px";
    }
  }

  const panelHead = root.getElementById("panelHead");
  let drag = null;
  panelHead.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".close")) return;
    const rect = panel.getBoundingClientRect();
    drag = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    panel.style.left = rect.left + "px";
    panel.style.top = rect.top + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const left = Math.max(
      -panel.offsetWidth + 120,
      Math.min(e.clientX - drag.dx, window.innerWidth - 80)
    );
    const top = Math.max(0, Math.min(e.clientY - drag.dy, window.innerHeight - 50));
    panel.style.left = left + "px";
    panel.style.top = top + "px";
    panelPos = { left, top };
  }, true);
  document.addEventListener("pointerup", () => {
    if (!drag) return;
    drag = null;
    if (panelPos) chrome.storage.local.set({ panelPos });
  }, true);
  panelHead.addEventListener("dblclick", () => {
    panelPos = null;
    chrome.storage.local.remove("panelPos");
    placePanel();
  });

  let loadingTimer = null;
  function stopLoading() {
    if (loadingTimer) {
      clearInterval(loadingTimer);
      loadingTimer = null;
    }
  }

  function showLoading() {
    sourceText.textContent = selectedText;
    body.innerHTML = `
      <div class="loading">
        <div class="loading-top">
          <div class="orb"></div>
          <div>
            <div class="status"><span id="loadStep">Sending to Muse</span><span class="dots"><span>.</span><span>.</span><span>.</span></span></div>
            <div class="status-sub">Your X tab stays here. No click needed in the Muse tab.</div>
          </div>
        </div>
        <div class="progress"><div class="progress-bar"></div></div>
        <div class="skeleton"><div class="sk-line"></div><div class="sk-line short"></div></div>
        <div class="skeleton"><div class="sk-line"></div><div class="sk-line short"></div></div>
        <div class="skeleton"><div class="sk-line"></div><div class="sk-line short"></div></div>
      </div>`;
    placePanel();

    const steps = [
      [0, "Sending to Muse"],
      [2500, "Muse received it, generating"],
      [7000, "Writing human-like replies"],
      [14000, "Polishing the options"],
      [24000, "Almost there, Muse is thinking"]
    ];
    const started = Date.now();
    stopLoading();
    loadingTimer = setInterval(() => {
      const stepEl = root.getElementById("loadStep");
      if (!stepEl) return stopLoading();
      const elapsed = Date.now() - started;
      let label = steps[0][1];
      for (const [at, text] of steps) if (elapsed >= at) label = text;
      stepEl.textContent = label;
    }, 500);
  }

  function showError(error) {
    stopLoading();
    body.innerHTML = "";
    const div = document.createElement("div");
    div.className = "error";
    div.textContent = error;
    body.appendChild(div);
    const again = document.createElement("button");
    again.className = "again";
    again.textContent = "Try again";
    again.addEventListener("click", send);
    body.appendChild(again);
    placePanel();
  }

  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0;";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    btn.textContent = "Copied ✓";
    btn.classList.add("done");
    setTimeout(() => {
      btn.textContent = "Copy";
      btn.classList.remove("done");
    }, 1600);
  }

  function showReplies(replies) {
    stopLoading();
    body.innerHTML = "";
    replies.forEach((r, i) => {
      const card = document.createElement("div");
      card.className = "card";
      card.style.animationDelay = i * 90 + "ms";
      const style = document.createElement("div");
      style.className = "style";
      style.textContent = r.style || "Reply";
      const text = document.createElement("div");
      text.className = "reply-text";
      text.contentEditable = "true";
      text.spellcheck = false;
      text.title = "Tap to edit in your own words before copying";
      text.textContent = r.text;
      const row = document.createElement("div");
      row.className = "row";
      const copy = document.createElement("button");
      copy.className = "copy";
      copy.textContent = "Copy";
      copy.addEventListener("click", () => copyText(text.innerText.trim() || r.text, copy));
      row.appendChild(copy);
      const hint = document.createElement("div");
      hint.className = "edit-hint";
      hint.textContent = "Tap the text to edit it in your own words";
      card.appendChild(style);
      card.appendChild(text);
      card.appendChild(hint);
      card.appendChild(row);
      body.appendChild(card);
    });
    const again = document.createElement("button");
    again.className = "again";
    again.textContent = "↻ Generate again";
    again.addEventListener("click", send);
    body.appendChild(again);
    placePanel();
  }

  function send() {
    if (!selectedText) return;
    hideButton();
    showLoading();
    chrome.runtime.sendMessage(
      { type: "SEND_TO_MUSE", text: selectedText, url: location.href },
      (resp) => {
        if (chrome.runtime.lastError) {
          showError("Extension error: " + chrome.runtime.lastError.message);
          return;
        }
        if (resp && resp.id) currentId = resp.id;
      }
    );
  }

  // Keep the selection alive when clicking our button.
  sendBtn.addEventListener("mousedown", (e) => e.preventDefault());
  sendBtn.addEventListener("click", send);

  const handler = (msg) => {
    if (msg.type === "REPLIES_RESULT") {
      if (currentId && msg.id !== currentId) return;
      showReplies(msg.replies || []);
    }
    if (msg.type === "REPLIES_ERROR") {
      if (currentId && msg.id !== currentId) return;
      showError(msg.error || "Something went wrong.");
    }
  };
  window.__xToMuseXHandler = handler;
  chrome.runtime.onMessage.addListener(handler);
})();
