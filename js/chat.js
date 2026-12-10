// Chat widget (frontend only). Talks to the backend described in backend/README.md.
// Depends on CHAT_CONFIG from config.js. With an empty apiUrl it runs in demo mode.
(function () {
  var cfg = typeof CHAT_CONFIG !== "undefined" ? CHAT_CONFIG : { apiUrl: "" };
  var $ = function (id) { return document.getElementById(id); };
  var fab = $("chat-open"), panel = $("chat-panel"), closeBtn = $("chat-close"), log = $("chat-log"),
      form = $("chat-form"), input = $("chat-input"), send = $("chat-send"), chips = $("chat-chips");
  if (!fab || !panel) return;

  var warmup = Promise.resolve();
  if (cfg.apiUrl) {
    var healthUrl = cfg.apiUrl.replace(/\/api\/chat\/?$/, "/health");
    warmup = fetch(healthUrl, { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
    }).catch(function (err) {
      console.warn("Chat backend warm-up failed:", err);
    });
  }

  var history = [], busy = false, controller = null, lastQuestion = "";
  var finePointer = matchMedia("(pointer: fine)").matches;

  var sessionId = (function () {
    try {
      var v = sessionStorage.getItem("chat-session");
      if (!v) {
        v = window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(16).slice(2);
        sessionStorage.setItem("chat-session", v);
      }
      return v;
    } catch (e) { return String(Date.now()); }
  })();

  function nearBottom() { return log.scrollHeight - log.scrollTop - log.clientHeight < 80; }
  function toBottom() { log.scrollTop = log.scrollHeight; }

  function setOpen(open) {
    panel.classList.toggle("is-open", open);
    if (open) panel.removeAttribute("inert"); else panel.setAttribute("inert", "");
    fab.setAttribute("aria-expanded", String(open));
    if (open) { (finePointer ? input : panel).focus({ preventScroll: true }); toBottom(); }
    else fab.focus({ preventScroll: true });
  }

  function addMessage(role, text) {
    var wrap = document.createElement("div");
    wrap.className = "msg " + (role === "user" ? "msg-user" : "msg-bot");
    var bubble = document.createElement("p");
    bubble.className = "bubble";
    bubble.textContent = text; // textContent only: model output is never parsed as HTML
    wrap.appendChild(bubble);
    var stick = nearBottom();
    log.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add("in"); });
    if (stick) toBottom();
    return bubble;
  }

  function fill(bubble, text) {
    var stick = nearBottom();
    bubble.textContent = text;
    if (text) bubble.classList.remove("is-typing");
    if (stick) toBottom();
  }

  function showSources(bubble, items) {
    if (!Array.isArray(items) || !items.length) return;
    var ul = document.createElement("ul");
    ul.className = "sources";
    items.slice(0, 4).forEach(function (s) {
      if (!s || !/^https?:\/\//.test(s.url || "")) return; // block javascript: and other schemes
      var li = document.createElement("li"), a = document.createElement("a");
      a.href = s.url; a.rel = "noopener"; a.target = "_blank"; a.textContent = s.title || s.url;
      li.appendChild(a); ul.appendChild(li);
    });
    if (ul.children.length) bubble.parentNode.appendChild(ul);
  }

  function setBusy(on) {
    busy = on;
    send.textContent = on ? "Stop" : "Send";
    send.setAttribute("aria-label", on ? "Stop the reply" : "Send message");
  }

  function waitForWarmup(signal) {
    return new Promise(function (resolve, reject) {
      if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
      function onAbort() {
        signal.removeEventListener("abort", onAbort);
        reject(new DOMException("Aborted", "AbortError"));
      }
      signal.addEventListener("abort", onAbort, { once: true });
      warmup.then(function () {
        signal.removeEventListener("abort", onAbort);
        if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
        resolve();
      });
    });
  }

  // Demo mode: no backend yet, so stream a canned reply to exercise the UI.
  function demo(bubble, signal) {
    var text = "This is demo mode: the chat backend isn’t connected yet. Set apiUrl in js/config.js once your API is running (see backend/README.md).";
    var words = text.split(" "), out = "", i = 0;
    return new Promise(function (resolve, reject) {
      (function tick() {
        if (signal.aborted) return reject(new DOMException("Aborted", "AbortError"));
        if (i >= words.length) return resolve({ text: out });
        out += (i ? " " : "") + words[i++]; fill(bubble, out);
        setTimeout(tick, 35);
      })();
    });
  }

  // Real mode. Accepts a streamed text/plain body, or one JSON object { reply, sources? }.
  function remote(question, bubble, signal) {
    return waitForWarmup(signal).then(function () {
      return fetch(cfg.apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, history: history.slice(-10), session_id: sessionId }),
        signal: signal
      });
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      if ((res.headers.get("content-type") || "").indexOf("application/json") > -1) {
        return res.json().then(function (d) { fill(bubble, d.reply || ""); showSources(bubble, d.sources); return { text: d.reply || "" }; });
      }
      var reader = res.body.getReader(), dec = new TextDecoder(), out = "";
      return (function pump() {
        return reader.read().then(function (r) {
          if (r.done) return { text: out };
          out += dec.decode(r.value, { stream: true }); fill(bubble, out);
          return pump();
        });
      })();
    });
  }

  function ask(question) {
    question = question.trim();
    if (busy || !question) return;
    lastQuestion = question;
    chips.hidden = true;
    addMessage("user", question);
    var bubble = addMessage("bot", "");
    bubble.classList.add("is-typing");
    controller = new AbortController();
    setBusy(true);
    var task = cfg.apiUrl ? remote(question, bubble, controller.signal) : demo(bubble, controller.signal);
    task.then(function (r) {
      history.push({ role: "user", content: question }, { role: "assistant", content: r.text });
    }).catch(function (err) {
      bubble.classList.remove("is-typing");
      if (err && err.name === "AbortError") {
        if (!bubble.textContent) bubble.textContent = "Stopped.";
        return;
      }
      bubble.classList.add("is-error");
      bubble.textContent = "Couldn’t reach the assistant. Check your connection and try again.";
      var retry = document.createElement("button");
      retry.type = "button"; retry.className = "retry"; retry.textContent = "Try again";
      retry.addEventListener("click", function () { retry.parentNode.remove(); ask(lastQuestion); });
      bubble.parentNode.appendChild(retry);
    }).then(function () { setBusy(false); controller = null; });
  }

  function grow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 96) + "px"; }

  fab.addEventListener("click", function () { setOpen(!panel.classList.contains("is-open")); });
  closeBtn.addEventListener("click", function () { setOpen(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("is-open")) setOpen(false); });
  chips.addEventListener("click", function (e) { var b = e.target.closest(".chip"); if (b) ask(b.textContent); });
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) { controller && controller.abort(); return; }
    var q = input.value; input.value = ""; grow(); ask(q);
  });
})();
