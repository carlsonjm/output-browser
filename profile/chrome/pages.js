// Output's own pages (History, Downloads): shared pieces. These pages run in
// the browser itself (chrome://outputbrowser/content/), so they read history
// and downloads directly. The window they sit in does the opening.
"use strict";
const OB = (() => {
  const imp = u => ChromeUtils.importESModule(u);
  const win = () => window.browsingContext.topChromeWindow;
  const log = m => console.log("[output-browser] page: " + m);
  const P = {
    x: "M6 6l12 12M18 6L6 18", tab: "M12 5v14M5 12h14",
    priv: "M3 11h18M6 11l2-6h8l2 6M10 16h4M4 16a3 3 0 106 0 3 3 0 10-6 0M14 16a3 3 0 106 0 3 3 0 10-6 0",
    link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
    star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", open: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    folder: "M4 4h6l2 3h8v12H4z", page: "M4 11a7 7 0 1014 0 7 7 0 10-14 0", retry: "M4 12a8 8 0 0114-5l2 2M20 4v5h-5",
    search: "M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-4-4",
  };
  function icon(k) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", P[k]);
    s.append(p);
    return s;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function button(cls, content, fn) {
    const b = el("button", cls);
    for (const c of [].concat(content)) b.append(typeof c === "string" ? c : c);
    b.addEventListener("click", ev => { ev.stopPropagation(); try { fn(ev); } catch (e) { log(e); } });
    return b;
  }
  function copy(text) {
    Components.classes["@mozilla.org/widget/clipboardhelper;1"].getService(Components.interfaces.nsIClipboardHelper).copyString(text);
  }
  function host(url) { try { return new URL(url).host.replace(/^www\./, ""); } catch (e) { return ""; } }
  // A site's icon, or its first letter when it has none.
  function favicon(url) {
    const f = el("div", "fv", (host(url)[0] || "•").toUpperCase());
    const i = el("img");
    i.onload = () => { f.textContent = ""; f.append(i); f.style.background = "transparent"; };
    i.src = "page-icon:" + url;
    return f;
  }
  // A hold or right-click menu. Items: [iconKey, label, fn, red] or "-".
  // A red item asks for a second tap before it acts.
  let openMenu = null;
  function menu(x, y, items) {
    closeMenu();
    const m = el("div", "menu");
    for (const it of items) {
      if (it === "-") { m.append(el("hr")); continue; }
      const [k, label, fn, red] = it;
      // A step that can't be undone asks first, with Cancel beside it.
      const b = button(red ? "red" : "", [icon(k), label], () => {
        if (red) {
          const ask = el("div", "ask");
          ask.append(el("p", null, red.replace(/^Tap again: ?/i, "") + "?"),
            button("", "Cancel", () => ask.replaceWith(b)),
            button("red", "Yes, " + label.toLowerCase(), () => { closeMenu(); fn(); }));
          b.replaceWith(ask);
          return;
        }
        closeMenu(); fn();
      });
      m.append(b);
    }
    document.body.append(m);
    // A list longer than the page (every font on the computer) is as tall as
    // the page allows and scrolls inside itself. It is placed after that
    // limit, and never above or left of the page: placed by its full height
    // it would sit far above the top edge, open but out of sight.
    m.style.maxHeight = Math.max(120, innerHeight - 16) + "px";
    m.style.overflowY = "auto";
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
    m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
    openMenu = m;
    return m;
  }
  function closeMenu() { openMenu?.remove(); openMenu = null; }
  addEventListener("click", closeMenu);
  addEventListener("keydown", e => { if (e.key === "Escape") { closeMenu(); closeAsk(); } });
  // A step that can't be undone asks first: a sheet in the middle of the
  // page with the question, Cancel and the step. It sits over the whole
  // page, outside anything a page redraws, so it stays until it is answered.
  // The step's button takes no tap for the sheet's first moments, so the tap
  // that opened the sheet can never also answer it.
  let openAsk = null;
  function closeAsk() { openAsk?.remove(); openAsk = null; }
  function ask(title, detail, yesLabel, fn) {
    closeMenu(); closeAsk();
    const veil = el("div", "veil"), card = el("div", "asksheet");
    const note = el("p", null, detail || "This can't be undone.");
    const opened = Date.now();
    const no = button("btn", "Cancel", () => { log("asked \"" + title + "\": cancelled"); closeAsk(); });
    const yes = button("btn red", yesLabel, async () => {
      if (Date.now() - opened < 400 || yes.disabled) return;
      yes.disabled = no.disabled = true;
      log("asked \"" + title + "\": yes");
      try { await fn(); if (openAsk === veil) closeAsk(); }
      catch (e) { log(e); note.textContent = "That didn't work: " + (e.message || String(e)); no.disabled = false; }
    });
    const acts = el("div", "acts");
    acts.append(no, yes);
    card.append(el("b", null, title), note, acts);
    card.addEventListener("click", ev => ev.stopPropagation());
    veil.addEventListener("click", ev => { ev.stopPropagation(); if (!no.disabled) { log("asked \"" + title + "\": cancelled"); closeAsk(); } });
    veil.append(card);
    document.body.append(veil);
    openAsk = veil;
    const r = card.getBoundingClientRect();
    log("asked \"" + title + "\": sheet at " + Math.round(r.left) + "," + Math.round(r.top) + " " + Math.round(r.width) + "x" + Math.round(r.height) + " in " + innerWidth + "x" + innerHeight);
  }
  // Scrolling the page closes a menu; scrolling inside a long menu (a list of
  // fonts) doesn't.
  addEventListener("scroll", e => { if (!openMenu || !openMenu.contains(e.target)) closeMenu(); }, true);
  const day = t => {
    const d = new Date(t), now = new Date();
    const start = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((start(now) - start(d)) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Yesterday";
    return d.toLocaleDateString(undefined, { month: "long", day: "numeric", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
  };
  const time = t => new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const size = b => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB";
  // The search engines. Services.search isn't there in every Firefox: the
  // window keeps the one it found (window.obSearch), else the module's own.
  function search() {
    if (Services.search) return Services.search;
    try { const s = win().obSearch; if (s) return s; } catch (e) {}
    for (const u of ["moz-src:///toolkit/components/search/SearchService.sys.mjs", "resource://gre/modules/SearchService.sys.mjs"]) {
      try { const m = imp(u); const s = m.SearchService?.prototype ? null : m.SearchService; if (s) return s; } catch (e) {}
    }
    return null;
  }
  return { imp, win, log, search, icon, el, button, copy, host, favicon, menu, closeMenu, ask, day, time, size };
})();
