// Depends on LINKS from config.js (loaded first). Sections: links, header, theme, nav, reveal, graph, copy.
(function () {
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };

  /* ---- links from config.js (empty values are skipped) ---- */
  function link(label, url, cls) {
    var a = document.createElement("a");
    a.className = "btn" + (cls ? " " + cls : ""); a.href = url; a.rel = "noopener"; a.textContent = label;
    return a;
  }
  var extra = $("extra-links");
  if (LINKS.linkedin) extra.appendChild(link("LinkedIn", LINKS.linkedin));
  if (LINKS.github) extra.appendChild(link("GitHub", LINKS.github));
  document.querySelectorAll(".links").forEach(function (box) {
    var url = LINKS[box.dataset.key];
    if (!url) return;
    box.appendChild(link("View on GitHub", url));
    var live = LINKS[box.dataset.key + "Live"];
    if (live) box.appendChild(link("Live demo", live, "primary"));
  });

  /* ---- header hairline after scroll ---- */
  var header = document.querySelector("header.top");
  function onScroll() { header.classList.toggle("scrolled", window.scrollY > 8); }
  addEventListener("scroll", onScroll, { passive: true }); onScroll();

  /* ---- theme toggle: eases colours for 300ms only, so there is no flash on load ---- */
  var themeBtn = $("theme-btn");
  function theme() { return root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }
  function label() { themeBtn.setAttribute("aria-label", theme() === "dark" ? "Switch to light theme" : "Switch to dark theme"); }
  label();
  themeBtn.addEventListener("click", function () {
    var next = theme() === "dark" ? "light" : "dark";
    root.classList.add("theme-anim");
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = next === "dark" ? "#12161d" : "#eef1f5"; });
    label();
    setTimeout(function () { root.classList.remove("theme-anim"); }, 300);
  });

  /* ---- nav: mark the section in view ---- */
  var links = {};
  document.querySelectorAll("nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
  if ("IntersectionObserver" in window) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(links).forEach(function (k) {
          var on = k === en.target.id;
          links[k].classList.toggle("is-current", on);
          if (on) links[k].setAttribute("aria-current", "true"); else links[k].removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll("section[id]").forEach(function (s) { spy.observe(s); });
  }

  /* ---- scroll reveal: one entrance per container, gaps shrink (a wave, not a metronome) ---- */
  var gaps = [0, 90, 160, 215, 260, 300];
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    var reveal = function (list, base) {
      list.forEach(function (el, i) {
        el.classList.add("reveal");
        el.style.setProperty("--d", reduce ? "0ms" : (base + gaps[Math.min(i, gaps.length - 1)]) + "ms");
        io.observe(el);
      });
    };
    document.querySelectorAll("section").forEach(function (sec) {
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .eyebrow, :scope > h2")), 0);
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .role")), 60);
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .projects:not(.more) > .proj")), 60);
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .more-h")), 0);
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .projects.more > .proj")), 40);
      reveal(Array.prototype.slice.call(sec.querySelectorAll(":scope > .skills, :scope > p, :scope > .cta")), 60);
    });
  }

  /* ---- agent graph ---- */
  var seg = $("seg"), result = $("result"), segBtns = seg.querySelectorAll("button");
  var svg = document.querySelector("svg.graph"), timers = [], touched = false, fills = {};
  svg.querySelectorAll(".edge").forEach(function (e) {   // overlay a copy that "draws" in
    var f = e.cloneNode(); f.removeAttribute("id"); f.setAttribute("class", "edge-fill"); f.setAttribute("pathLength", "1");
    e.parentNode.insertBefore(f, e.nextSibling); fills[e.id] = f;
  });
  var label5 = $("n5-label");
  function clearRun() {
    timers.forEach(clearTimeout); timers = [];
    svg.querySelectorAll(".node").forEach(function (n) { n.classList.remove("on"); });
    Object.keys(fills).forEach(function (k) { fills[k].classList.remove("on"); });
    label5.textContent = "Confidence check";
  }
  function at(ms, fn) { timers.push(setTimeout(fn, reduce ? 0 : ms)); }
  function run(conf) {
    var high = conf === "high", step = 260, score = high ? "0.91" : "0.54";
    clearRun();
    seg.dataset.active = conf;
    segBtns.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.conf === conf)); });
    result.textContent = "Ticket received…";
    var chain = [
      ["n1", null, "Ticket received…"],
      ["n2", "e1", "Classifying and setting priority…"],
      ["n3", "e2", "Searching the knowledge base…"],
      ["n4", "e3", "Drafting a resolution…"],
      ["n5", "e4", "Scoring confidence…"]
    ];
    chain.forEach(function (c, i) {
      var t = 120 + i * step;
      if (c[1]) at(t, function () { fills[c[1]].classList.add("on"); });   // edge starts drawing first…
      at(t + (c[1] ? 140 : 0), function () {                                // …node lands as it arrives
        document.getElementById(c[0]).classList.add("on"); result.textContent = c[2];
        if (c[0] === "n5") label5.textContent = "Confidence " + score;
      });
    });
    var t = 120 + chain.length * step, end = high ? "n6h" : "n6l";
    at(t, function () { fills[high ? "e5h" : "e5l"].classList.add("on"); });
    at(t + 160, function () {
      document.getElementById(end).classList.add("on");
      result.innerHTML = high
        ? "<b class=\"good\">Resolved automatically.</b> Confidence " + score + " is above the review threshold, so no one needs to step in."
        : "<b class=\"hold\">Sent to a reviewer.</b> Confidence " + score + " is below the threshold, so the run pauses until a person approves or edits the fix.";
    });
  }
  segBtns.forEach(function (b) { b.addEventListener("click", function () { touched = true; run(b.dataset.conf); }); });
  // One quiet invitation: after a beat, play the high-confidence run once, unless the visitor got there first.
  if (!reduce) setTimeout(function () { if (!touched) run("high"); }, 2800);

  /* ---- copy email ---- */
  var copyBtn = $("copy-email");
  if (copyBtn) copyBtn.addEventListener("click", function () {
    var done = function () {
      copyBtn.textContent = "Copied"; copyBtn.classList.add("is-done");
      setTimeout(function () { copyBtn.textContent = "Copy email"; copyBtn.classList.remove("is-done"); }, 1600);
    };
    var reset = function () { setTimeout(function () { copyBtn.textContent = "Copy email"; copyBtn.classList.remove("is-done"); }, 1600); };
    var fail = function () {
      var ta = document.createElement("textarea");   // legacy fallback for blocked clipboard API
      ta.value = copyBtn.dataset.copy; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      if (ok) done(); else { copyBtn.textContent = "Copy failed"; reset(); }
    };
    try { navigator.clipboard.writeText(copyBtn.dataset.copy).then(done, fail); } catch (e) { fail(); }
  });
})();
