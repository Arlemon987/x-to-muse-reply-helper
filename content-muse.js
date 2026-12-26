// X to Muse Reply Helper - muse.ai tab side (v1.1)
// Receives a prompt, types it into the Muse chat input, sends it AUTOMATICALLY
// (button click with realistic pointer events, Enter key, and form submit are
// all tried with verification + retries), waits for the marked reply block,
// and sends the parsed replies back. No manual click needed.

(() => {
  // Replace any older injected version instead of stacking listeners.
  if (window.__xToMuseClaudeHandler) {
    try {
      chrome.runtime.onMessage.removeListener(window.__xToMuseClaudeHandler);
    } catch (e) {}
  }
  window.__xToMuseClaudeInjected = "1.1.0";

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function findInput() {
    const candidates = Array.from(
      document.querySelectorAll(
        'textarea, [contenteditable="true"], div[role="textbox"], [contenteditable=""]'
      )
    ).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 120 && r.height > 20 && r.bottom > 0;
    });
    if (!candidates.length) return null;
    candidates.sort(
      (a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom
    );
    return candidates[0];
  }

  function readInput(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return el.value || "";
    return el.innerText || "";
  }

  function caretToEnd(el) {
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) {}
  }

  async function setInput(el, text) {
    el.focus();
    await sleep(120);
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto =
        el.tagName === "TEXTAREA"
          ? window.HTMLTextAreaElement.prototype
          : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
      setter.call(el, text);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("delete", false, null);
      document.execCommand("insertText", false, text);
      el.dispatchEvent(
        new InputEvent("input", { bubbles: true, inputType: "insertText", data: text })
      );
    }
    // Nudge the editor so its internal state registers the text and enables
    // the send button: type a space at the end, then remove it.
    await sleep(200);
    el.focus();
    if (el.tagName !== "TEXTAREA" && el.tagName !== "INPUT") {
      caretToEnd(el);
      document.execCommand("insertText", false, " ");
      await sleep(120);
      document.execCommand("delete", false, null);
      el.dispatchEvent(new InputEvent("input", { bubbles: true }));
    } else {
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
    }
    await sleep(300);
  }

  function isDisabled(el) {
    return (
      el.disabled === true ||
      el.getAttribute("aria-disabled") === "true" ||
      el.classList.contains("disabled")
    );
  }

  function buttonLabel(el) {
    return (
      (el.getAttribute("aria-label") || "") +
      " " +
      (el.getAttribute("title") || "") +
      " " +
      (el.getAttribute("data-testid") || "") +
      " " +
      (el.id || "") +
      " " +
      (typeof el.className === "string" ? el.className : "") +
      " " +
      (el.textContent || "")
    ).toLowerCase();
  }

  const EXCLUDE =
    /attach|upload|image|photo|file|mic|voice|audio|emoji|plus|add|stop|cancel|close|menu|settings|model|search|new chat|history|sidebar|share|copy|like|dislike|retry|edit|delete/;

  function findSendCandidates(input) {
    const all = Array.from(
      document.querySelectorAll('button, [role="button"], input[type="submit"]')
    ).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && !isDisabled(el);
    });

    const ir = input ? input.getBoundingClientRect() : null;

    // Ancestors of the input = the composer box. Buttons inside it are
    // almost certainly composer buttons (attach / mic / send).
    const ancestors = new Set();
    let node = input;
    for (let i = 0; i < 8 && node; i++) {
      ancestors.add(node);
      node = node.parentElement;
    }

    const scored = all
      .map((el) => {
        const label = buttonLabel(el);
        const r = el.getBoundingClientRect();
        let score = 0;
        if (/\bsend\b|submit/.test(label)) score += 100;
        if (el.type === "submit") score += 60;
        let p = el;
        for (let i = 0; i < 8 && p; i++) {
          if (ancestors.has(p)) {
            score += 40;
            break;
          }
          p = p.parentElement;
        }
        if (ir) {
          // Send buttons sit at the right end of / just below the input.
          if (r.left > ir.left + ir.width * 0.6) score += 25;
          if (Math.abs(r.bottom - ir.bottom) < 90) score += 25;
          const dist = Math.hypot(r.left - ir.right, r.top - ir.bottom);
          if (dist < 160) score += 20;
          if (dist > 420) score -= 40;
        }
        if (EXCLUDE.test(label)) score -= 120;
        // Small round icon-only buttons are typical send buttons.
        if (r.width >= 28 && r.width <= 56 && r.height >= 28 && r.height <= 56) score += 10;
        return { el, score, label: label.trim().slice(0, 60) };
      })
      .filter((c) => c.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored;
  }

  function realisticClick(el) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const opts = {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0
    };
    el.dispatchEvent(new PointerEvent("pointerover", opts));
    el.dispatchEvent(new PointerEvent("pointerdown", { ...opts, pointerId: 1 }));
    el.dispatchEvent(new MouseEvent("mousedown", opts));
    el.focus && el.focus();
    el.dispatchEvent(new PointerEvent("pointerup", { ...opts, pointerId: 1 }));
    el.dispatchEvent(new MouseEvent("mouseup", opts));
    el.dispatchEvent(new MouseEvent("click", opts));
    if (typeof el.click === "function") el.click();
  }

  function pressEnter(input) {
    input.focus();
    if (input.tagName !== "TEXTAREA" && input.tagName !== "INPUT") caretToEnd(input);
    for (const type of ["keydown", "keypress", "keyup"]) {
      input.dispatchEvent(
        new KeyboardEvent(type, {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
          composed: true
        })
      );
    }
  }

  function wasSent(id) {
    const input = findInput();
    if (!input) return true;
    return !readInput(input).includes(id);
  }

  // Try every send method, verifying after each, until the prompt leaves
  // the input box. Returns { sent, diagnostics }.
  async function autoSend(id) {
    const diagnostics = [];
    const deadline = Date.now() + 10000;
    let attempt = 0;

    while (Date.now() < deadline) {
      attempt++;
      if (wasSent(id)) return { sent: true, diagnostics };

      const input = findInput();
      if (!input) return { sent: true, diagnostics }; // input gone = sent / navigating
      input.scrollIntoView({ block: "center" });

      const candidates = findSendCandidates(input);
      diagnostics.push(
        "try" + attempt + ": " +
          (candidates.slice(0, 3).map((c) => c.score + ":" + (c.label || "icon")).join(" | ") ||
            "no button found")
      );

      // 1) Click the best send-button candidates, one at a time.
      for (const c of candidates.slice(0, 3)) {
        realisticClick(c.el);
        await sleep(700);
        if (wasSent(id)) return { sent: true, diagnostics };
      }

      // 2) Enter key in the input.
      const input2 = findInput();
      if (input2) {
        pressEnter(input2);
        await sleep(700);
        if (wasSent(id)) return { sent: true, diagnostics };
      }

      // 3) Form submit, if the composer is a form.
      const form = input2 && input2.closest ? input2.closest("form") : null;
      if (form) {
        try {
          if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        } catch (e) {}
        await sleep(700);
        if (wasSent(id)) return { sent: true, diagnostics };
      }

      await sleep(600);
    }
    return { sent: wasSent(id), diagnostics };
  }

  function parseReplies(id, count) {
    const text = document.body ? document.body.innerText : "";
    const marker = new RegExp(
      "<<<REPLY(\\d)-" + id + "\\|([^>]+)>>>\\s*\\n([\\s\\S]*?)(?=<<<REPLY\\d-" + id + "\\||$)",
      "g"
    );
    const found = [];
    let m;
    while ((m = marker.exec(text)) !== null) {
      found.push({
        n: parseInt(m[1], 10),
        style: m[2].trim(),
        text: m[3].trim()
      });
    }
    if (found.length < count) return null;
    const replies = found
      .sort((a, b) => a.n - b.n)
      .slice(0, count)
      .map((r) => ({ style: r.style, text: r.text.split("\n")[0].trim() }))
      .filter((r) => r.text.length > 0);
    return replies.length === count ? replies : null;
  }

  async function waitForReplies(id, count) {
    const deadline = Date.now() + 135000;
    let lastSignature = "";
    let stableSince = 0;
    while (Date.now() < deadline) {
      const replies = parseReplies(id, count);
      if (replies) {
        const signature = JSON.stringify(replies);
        if (signature === lastSignature) {
          if (Date.now() - stableSince > 2500) return replies;
        } else {
          lastSignature = signature;
          stableSince = Date.now();
        }
      }
      await sleep(900);
    }
    return null;
  }

  const handler = (msg, sender, sendResponse) => {
    if (msg.type !== "GENERATE_REPLIES") return false;

    (async () => {
      const input = findInput();
      if (!input) {
        sendResponse({
          ok: false,
          error:
            "No chat input found on the muse.ai tab. Open a Muse chat there (log in if needed), keep that tab open, then try again."
        });
        return;
      }

      const existingDraft = readInput(input).trim();
      try {
        await setInput(input, msg.prompt);
        if (!readInput(findInput() || input).includes(msg.id)) {
          sendResponse({
            ok: false,
            error:
              "Could not type into the Muse chat input. Click into the Muse message box once, then try again from X."
          });
          return;
        }

        // Fully automatic send, verified.
        const result = await autoSend(msg.id);
        sendResponse({ ok: true, sent: result.sent });

        // Restore any draft the user had typed but not sent.
        if (result.sent && existingDraft) {
          await sleep(1200);
          const input2 = findInput();
          if (input2 && !readInput(input2).trim()) {
            await setInput(input2, existingDraft);
          }
        }

        const replies = await waitForReplies(msg.id, msg.count || 4);
        if (replies) {
          chrome.runtime.sendMessage({
            type: "REPLIES_RESULT",
            id: msg.id,
            replies
          });
        } else {
          chrome.runtime.sendMessage({
            type: "REPLIES_ERROR",
            id: msg.id,
            error: result.sent
              ? "Muse did not return the replies in the expected format in time. Check the muse.ai tab - the answer may be there to copy manually."
              : "Typed into Muse but auto-send could not be verified. Send-button search: " +
                result.diagnostics.join(" ;; ") +
                ". Screenshot the Muse composer area and send it to me, I will fix the exact button."
          });
        }
      } catch (e) {
        sendResponse({
          ok: false,
          error: "Muse tab error: " + (e && e.message ? e.message : e)
        });
      }
    })();

    return true;
  };

  window.__xToMuseClaudeHandler = handler;
  chrome.runtime.onMessage.addListener(handler);
})();
