// Output's new tab page. It runs in the browser itself (chrome://), so it
// reads saved sites, history and the search engines directly; the window it
// sits in opens things.
"use strict";
(() => {
  const { imp, win, log, el, host } = OB;
  const $ = id => document.getElementById(id);
  const { PlacesUtils } = imp("resource://gre/modules/PlacesUtils.sys.mjs");
  const S = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    hist: S('<path d="M3 12a9 9 0 103-6.7L3 8M3 3v5h5M12 7v5l3 2"/>', 1.8),
    gear: S('<path d="M12 9a3 3 0 100 6 3 3 0 100-6M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/>', 1.6),
    x: S('<path d="M6 6l12 12M18 6L6 18"/>'),
    find: S('<path d="M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-4-4"/>'),
    go: S('<path d="M5 12h14M13 6l6 6-6 6"/>', 2.4),
    chev: S('<path d="M7 10l5 5 5-5"/>'),
    folder: S('<path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v7.5a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>', 1.7),
    globe: S('<path d="M12 3a9 9 0 100 18 9 9 0 100-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>', 1.7),
    clock: S('<path d="M12 3a9 9 0 100 18 9 9 0 100-18M12 7v5l3 2"/>', 1.7),
    sun: S('<path d="M12 8a4 4 0 100 8 4 4 0 100-8M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', 1.7),
  };
  const html = (e, h) => { e.innerHTML = h; return e; };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const W = () => win();
  const open = (url, ev) => {
    const where = ev && (ev.button === 1 || ev.ctrlKey || ev.metaKey) ? "tab" : "current";
    W().openTrustedLinkIn(url, where, where === "tab" ? { inBackground: !ev.shiftKey } : {});
  };
  // A site's icon, or its first letter.
  function fi(url, title, cls = "fi") {
    const f = el("div", cls, ((title || host(url) || "•").trim()[0] || "•").toUpperCase());
    const i = el("img");
    i.onload = () => { f.textContent = ""; f.append(i); f.classList.add("img"); };
    i.src = "page-icon:" + url;
    return f;
  }

  // ---- Pop-up menus.
  let popEl = null, popFor = null;
  function pop(anchor, build, align = "left") {
    const same = popFor === anchor;
    closePop();
    if (same) return;
    popEl = el("div", "pop");
    build(popEl);
    document.body.append(popEl);
    const r = anchor.getBoundingClientRect(), w = popEl.offsetWidth, h = popEl.offsetHeight;
    popEl.style.left = Math.max(8, Math.min(align === "right" ? r.right - w : r.left, innerWidth - w - 8)) + "px";
    popEl.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - 6 - h) : r.bottom + 6) + "px";
    popFor = anchor;
    anchor.classList.add("on");
  }
  function closePop() { popEl?.remove(); popEl = null; popFor?.classList.remove("on"); popFor = null; }
  const cmd = (p, label, fn, opts = {}) => {
    const b = el("button", "cmd" + (opts.cur ? " cur" : "") + (opts.off ? " off" : ""));
    if (opts.lead) b.append(opts.lead);
    b.append(label);
    if (opts.small) b.append(el("small", null, opts.small));
    if (!opts.off) b.addEventListener("click", e => { e.stopPropagation(); closePop(); fn(e); });
    p.append(b);
    return b;
  };
  const sep = p => p.append(el("div", "sep"));
  addEventListener("click", e => { if (popEl && !popEl.contains(e.target)) closePop(); });
  addEventListener("keydown", e => { if (e.key === "Escape") { if (popEl) closePop(); else if (!$("side").hidden) side(false); } });
  addEventListener("resize", closePop);
  addEventListener("scroll", closePop, { passive: true });

  // ---- Top row: search history, the Space, profile, Settings.
  html($("histBtn"), ICON.hist);
  html($("setBtn"), ICON.gear);
  html($("sideX"), ICON.x);
  $("setBtn").addEventListener("click", () => W().obSheet?.openPage("settings"));
  // The profile letter (or picture) and its menu: this profile, its Mozilla
  // account, the other profiles, and the Profiles page.
  async function drawProfile() {
    try {
      const me = await OBP.current();
      const b = $("profBtn");
      b.textContent = "";
      b.style.background = me.colour;
      if (me.picture) { const i = el("img"); i.src = me.picture; b.append(i); }
      else b.textContent = ((me.name || "?").trim()[0] || "?").toUpperCase();
      b.title = "Profile: " + me.name;
    } catch (e) { log("new tab: profile: " + e); }
  }
  const pages = (name, part) => W().obSheet?.openPage(name, part);
  $("profBtn").addEventListener("click", async e => {
    e.stopPropagation();
    const ps = await OBP.list(), me = ps.find(p => p.current), ac = await OBP.account(me);
    pop($("profBtn"), p => {
      const head = el("div", "phd");
      const tx = el("div", "ptx");
      tx.append(el("b", null, me.name), el("small", null, "This window"));
      const ed = el("button", "pbtn", "Edit");
      ed.addEventListener("click", ev => { ev.stopPropagation(); closePop(); pages("profiles", "edit=" + me.id); });
      head.append(OBP.avatar(me, 36), tx, ed);
      p.append(head);
      const acct = el("div", "pac");
      const at = el("div", "ptx");
      at.append(el("b", null, ac.signedIn ? ac.who || "Mozilla account" : "Mozilla account"), el("small", null, ac.line));
      const ab = el("button", "pbtn", ac.signedIn ? "Sync now" : "Sign in");
      ab.addEventListener("click", ev => { ev.stopPropagation(); closePop(); ac.signedIn ? OBP.sync("doSync") : OBP.sync("openFxAEmailFirstPage", "newtab"); });
      acct.append(at, ab);
      p.append(acct);
      const rest = ps.filter(x => !x.current);
      if (rest.length) {
        sep(p);
        p.append(el("div", "lb", "Switch to"));
        for (const x of rest) cmd(p, x.name, () => OBP.launch(x), { lead: OBP.avatar(x, 22), small: "New window" });
      }
      sep(p);
      cmd(p, "+ New profile", () => pages("profiles", "new"));
      cmd(p, "Manage profiles", () => pages("profiles"));
    }, "right");
  });
  drawProfile();
  addEventListener("focus", drawProfile);

  // ---- Saved sites of the Space showing.
  let data = null;
  async function load(why) {
    try {
      const d = await W().obBookmarks?.snapshot();
      if (!d) { setTimeout(() => load("again"), 600); return; }
      data = d;
      drawSpace(); drawBar(); drawShelves();
    } catch (e) { log("new tab: saved sites: " + e); }
  }
  function drawSpace() {
    const sp = data.space || { t: "Everyday", c: "#6fa8c9" };
    document.documentElement.style.setProperty("--space", sp.c || "#6fa8c9");
    $("spaceBtn").querySelector("span").textContent = sp.t;
    $("spaceBtn").title = "Space: " + sp.t;
  }
  $("spaceBtn").addEventListener("click", e => {
    e.stopPropagation();
    if (!data) return;
    const cur = data.space?.id, ws = data.spaceWorkspace || {};
    pop($("spaceBtn"), p => {
      p.append(el("div", "lb", "Spaces"));
      for (const s of data.spaceList || []) {
        const dot = el("i", "dot"); dot.style.background = s.c;
        cmd(p, s.t, () => act({ c: "switchSpace", sid: s.id }), { cur: s.id === cur, lead: dot, small: ws[s.id]?.t || "" });
      }
      sep(p);
      cmd(p, "+ New space", () => act({ c: "newSpace", t: "New space" }).then(() => W().obOpenOrganiser?.()));
      cmd(p, "Arrange Spaces in Saved sites", () => W().obOpenOrganiser?.());
    }, "right");
  });
  async function act(d) {
    try { const r = await W().obBookmarks.act(d); await load(d.c); return r; }
    catch (e) { log("new tab: " + d.c + ": " + e); }
  }
  Services.prefs.addObserver("outputbrowser.spaces.current", () => load("Space changed"));
  addEventListener("unload", () => { try { Services.prefs.removeObserver("outputbrowser.spaces.current", load); } catch (e) {} });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load("shown again"); });

  // Favorites: icon-only round chips; resting the pointer or holding shows the name.
  const tip = $("tip");
  let tipTimer = 0;
  const showTip = (a, t) => {
    const r = a.getBoundingClientRect();
    tip.textContent = t;
    tip.style.left = (r.left + r.width / 2) + "px";
    tip.style.top = (r.top - 40) + "px";
    tip.hidden = false;
    a.classList.add("held");
  };
  const hideTip = () => { clearTimeout(tipTimer); tip.hidden = true; document.querySelectorAll(".chip.held").forEach(c => c.classList.remove("held")); };
  function drawBar() {
    const bar = $("bar");
    bar.textContent = "";
    for (const n of data.bar || []) {
      const folder = Array.isArray(n.k);
      const a = el(folder ? "button" : "a", "chip");
      const name = n.t || host(n.u);
      if (folder) html(a, ICON.folder);
      else {
        a.href = n.u;
        a.textContent = (name.trim()[0] || "•").toUpperCase();
        const i = el("img");
        i.onload = () => { a.textContent = ""; a.append(i); };
        i.src = "page-icon:" + n.u;
      }
      a.setAttribute("aria-label", name);
      a.addEventListener("mouseenter", () => { clearTimeout(tipTimer); tipTimer = setTimeout(() => showTip(a, name), 450); });
      a.addEventListener("mouseleave", hideTip);
      let held = false;
      a.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { held = false; tipTimer = setTimeout(() => { held = true; showTip(a, name); }, 450); } });
      a.addEventListener("pointerup", () => { if (held) setTimeout(hideTip, 900); });
      a.addEventListener("contextmenu", e => { if (held) e.preventDefault(); });
      a.addEventListener("click", e => {
        if (held) { e.preventDefault(); held = false; return; }
        hideTip();
        e.preventDefault(); e.stopPropagation();
        if (folder) pop(a, p => folderMenu(p, n));
        else open(n.u, e);
      });
      bar.append(a);
    }
  }
  function folderMenu(p, n) {
    p.append(el("div", "lb", n.t || "Folder"));
    const sites = n.k.filter(x => x.u);
    for (const x of n.k) {
      if (Array.isArray(x.k)) { const f = el("div", "fi"); html(f, ICON.folder); cmd(p, x.t || "Folder", () => W().obOpenOrganiser?.(), { lead: f }); }
      else cmd(p, x.t || host(x.u), e => open(x.u, e), { lead: fi(x.u, x.t) });
    }
    if (!n.k.length) cmd(p, "This folder is empty", () => {}, { off: true });
    if (sites.length) { sep(p); cmd(p, "Open all as a group", () => act({ c: "openAll", g: n.g })); }
  }

  // ---- Shelves, one scroll down.
  const full = new Set();
  function drawShelves() {
    const coll = $("coll");
    coll.textContent = "";
    $("nShelves").textContent = String(data.spaces.length);
    const stacks = new Set(data.stacks || []);
    for (const s of data.spaces) {
      const card = el("div", "space");
      const sh = el("div", "sh");
      sh.append(el("b", null, s.t), el("small", null, String(s.k.length)));
      const dots = el("button", "dots", "⋯");
      dots.setAttribute("aria-label", "More for " + s.t);
      dots.addEventListener("click", e => {
        e.stopPropagation();
        pop(dots, p => {
          if (s.k.length) cmd(p, "Open all as a group", () => act({ c: "openAll", g: s.g }));
          cmd(p, "Open in Saved sites", () => W().obOpenOrganiser?.());
        }, "right");
      });
      sh.append(dots);
      card.append(sh);
      const lim = full.has(s.g) ? Infinity : 8;
      for (const n of s.k.slice(0, lim)) {
        const folder = Array.isArray(n.k);
        const it = el(folder ? "button" : "a", "it");
        if (folder) {
          const f = el("div", "fi"); html(f, ICON.folder);
          const count = stacks.has(n.g) ? n.k.length + " tabs, open together" : n.k.length + (n.k.length === 1 ? " site" : " sites");
          it.append(f, el("span", null, n.t || "Folder"), el("small", null, count));
          it.addEventListener("click", e => { e.stopPropagation(); stacks.has(n.g) ? act({ c: "openAll", g: n.g }) : pop(it, p => folderMenu(p, n)); });
        } else {
          it.href = n.u;
          it.append(fi(n.u, n.t), el("span", null, n.t || host(n.u)), el("small", null, host(n.u)));
          it.addEventListener("click", e => { e.preventDefault(); open(n.u, e); });
        }
        card.append(it);
      }
      if (!s.k.length) card.append(el("div", "none", "Nothing on this shelf yet"));
      if (s.k.length > 8) {
        const more = el("button", "addrow", full.has(s.g) ? "Show fewer" : "Show all " + s.k.length);
        more.addEventListener("click", () => { full.has(s.g) ? full.delete(s.g) : full.add(s.g); drawShelves(); });
        card.append(more);
      }
      coll.append(card);
    }
    if (!data.spaces.length) coll.append(el("div", "none", "No shelves in this Space yet. A shelf keeps a set of sites together."));
  }
  $("newShelf").addEventListener("click", async () => { await act({ c: "newShelf", t: "New shelf" }); W().obOpenOrganiser?.(); });
  $("openSaved").addEventListener("click", () => W().obOpenOrganiser?.());
  $("cue").addEventListener("click", () => $("shelves").scrollIntoView({ behavior: "smooth" }));
  // The Shelves cue shows only where it clears the favorites bar (or the
  // search field when there are no favorites) with room to spare.
  function placeCue() {
    const cue = $("cue"), bar = $("bar");
    cue.style.visibility = "";
    const above = (bar.childElementCount ? bar : $("sb")).getBoundingClientRect().bottom;
    cue.style.visibility = cue.getBoundingClientRect().top < above + 16 ? "hidden" : "";
  }
  addEventListener("resize", placeCue);
  try { new ResizeObserver(placeCue).observe($("hero")); new ResizeObserver(placeCue).observe($("bar")); } catch (e) {}
  new MutationObserver(placeCue).observe($("bar"), { childList: true });
  // Scrolled to the shelves: a small search stays at the top.
  const mini = $("mini");
  new IntersectionObserver(([e]) => { mini.hidden = e.isIntersecting; }, { rootMargin: "-60px 0px 0px 0px" }).observe($("fx"));
  mini.addEventListener("click", () => { scrollTo({ top: 0, behavior: "smooth" }); setTimeout(() => q.focus(), 250); });

  // ---- Welcome.
  function welcome() {
    const h = new Date().getHours();
    $("hello").textContent = h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    const line = $("line");
    line.textContent = "";
    // Where you left off, when the last session's tabs are waiting.
    try {
      const { SessionStore } = imp("resource:///modules/sessionstore/SessionStore.sys.mjs");
      if (SessionStore.canRestoreLastSession) {
        html(line, ICON.clock);
        line.append("Your last session is waiting");
        const b = el("button", null, "Pick up where you left off");
        b.addEventListener("click", () => { SessionStore.restoreLastSession(); welcome(); });
        line.append(b);
        line.querySelector("svg").style.cssText = "width:16px;height:16px;color:var(--hint)";
        return;
      }
    } catch (e) {}
    html(line, ICON.sun);
    line.querySelector("svg").style.cssText = "width:16px;height:16px;color:var(--hint)";
    line.append(new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }));
  }

  // ---- Search: the engine chip (icon only), the field, and the bar growing
  // down into its results as you type.
  const q = $("q"), fx = $("fx"), res = $("res"), scr = $("scr"), go = $("go"), eng = $("eng");
  let engines = [], engine = null;
  async function engineIcon(e) {
    try { const u = await e.getIconURL?.(32); if (u) return u; } catch (x) {}
    try { return e.iconURI?.spec || ""; } catch (x) { return ""; }
  }
  async function iconEl(e) {
    const u = await engineIcon(e);
    if (u) { const i = el("img"); i.src = u; return i; }
    return el("span", "lt", (e.name[0] || "?").toUpperCase());
  }
  async function loadEngines() {
    try {
      const SS = OB.search();
      if (!SS) throw new Error("no search service");
      await SS.init?.();
      engines = await SS.getVisibleEngines();
      engine = await SS.getDefault();
      log("new tab: engines " + engines.map(x => x.name).join(", ") + "; default " + engine?.name);
      eng.textContent = "";
      eng.append(await iconEl(engine));
      eng.title = "Search with " + engine.name;
      q.placeholder = "Search with " + engine.name + " or type an address";
      $("mini").querySelector(".ph").textContent = q.placeholder;
      $("mini").querySelector(".eng").replaceChildren(await iconEl(engine));
      $("mini").querySelector(".eng").className = "eng";
    } catch (e) { log("new tab: engines: " + e); }
  }
  Services.obs.addObserver(loadEngines, "browser-search-engine-modified");
  addEventListener("unload", () => Services.obs.removeObserver(loadEngines, "browser-search-engine-modified"));
  eng.addEventListener("click", async e => {
    e.stopPropagation();
    const items = await Promise.all(engines.map(async x => [x, await iconEl(x)]));
    pop(eng, p => {
      p.append(el("div", "lb", "Search with"));
      for (const [x, ic] of items) {
        const f = el("div", "fi"); f.append(ic);
        cmd(p, x.name, async () => {
          await OB.search().setDefault(x, Components.interfaces.nsISearchService.CHANGE_REASON_USER);
          log("new tab: search engine " + x.name);
          q.focus();
        }, { cur: x.name === engine?.name, lead: f, small: x.name === engine?.name ? "Default" : "" });
      }
      sep(p);
      cmd(p, "Add a search engine…", () => W().switchToTabHavingURI("about:preferences#search", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }));
      cmd(p, "Choose the default in Settings", () => W().obSheet?.openPage("settings", "srch"));
      sep(p);
      cmd(p, "Ask an agent", () => {}, { off: true, small: "Later" });
    });
  });

  // What was typed: an address goes there, anything else is searched.
  function asAddress(t) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t) || /^(about|chrome):/i.test(t)) return t;
    if (!/\s/.test(t) && (/^[^\s\/:]+\.[a-z]{2,}(:\d+)?([\/?#].*)?$/i.test(t) || /^localhost(:\d+)?([\/?#].*)?$/i.test(t))) return "https://" + t;
    return null;
  }
  // No engine known: the address bar does what it would do with the words.
  function viaAddressBar(t) {
    const u = W().gURLBar;
    u.value = t;
    u.handleCommand();
    log("new tab: sent to the address bar");
  }
  // A search's words from the common search sites' addresses, for the
  // history fold-out when the engines can't say.
  function termsOf(url) {
    try {
      const u = new URL(url);
      if (!/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|perplexity\.ai|search\.brave\.com|startpage\.com)$/.test(u.hostname)) return null;
      const t = u.searchParams.get("q") || u.searchParams.get("p");
      return t && t.trim() ? t.trim() : null;
    } catch (e) { return null; }
  }
  function searchWith(e, text, ev) {
    const sub = e.getSubmission(text);
    log("new tab: searched with " + e.name);
    open(sub.uri.spec, ev);
  }
  let rows = [], chosen = 0, seq = 0, ctrl = null;
  function row(kind, label, sub, run, lead) {
    const r = el("div", "r");
    if (lead) r.append(lead);
    const span = el("span");
    if (kind === "suggest" && label.toLowerCase().startsWith(q.value.trim().toLowerCase())) {
      span.append(label.slice(0, q.value.trim().length));
      span.append(el("b", null, label.slice(q.value.trim().length)));
    } else span.textContent = label;
    r.append(span);
    if (sub) r.append(el("small", null, sub));
    r.addEventListener("mousedown", e => e.preventDefault());
    r.addEventListener("click", ev => run(ev));
    rows.push({ r, run });
    return r;
  }
  const findIcon = () => html(el("span"), ICON.find).firstChild;
  // The list changes once per letter, when everything for it is ready, so
  // it never empties and refills as you type. Slow suggestions wait at most
  // a moment before the quick rows show on their own.
  async function suggest(text) {
    const mine = ++seq;
    rows = [];
    const quick = [];
    const addr = asAddress(text);
    if (addr) quick.push(row("go", host(addr) || addr, "Go to this address", ev => open(addr, ev), html(el("span"), ICON.globe).firstChild));
    if (engine) quick.push(row("search", text, "Search with " + engine.name, ev => searchWith(engine, text, ev), findIcon()));
    const show = list => { if (mine !== seq) return; scr.replaceChildren(...list); chosen = 0; mark(); fit(); };
    const wait = setTimeout(() => show(quick), 350);
    const [sugs, hist] = await Promise.all([remote(text), fromHistory(text)]);
    clearTimeout(wait);
    if (mine !== seq) return;
    const all = quick.slice();
    for (const s of sugs.filter(s => s.toLowerCase() !== text.toLowerCase()).slice(0, 6)) all.push(row("suggest", s, "", ev => searchWith(engine, s, ev), findIcon()));
    if (hist.length) {
      all.push(el("div", "lbl", "From your history"));
      for (const h of hist) all.push(row("hist", h.title || host(h.url), host(h.url), ev => open(h.url, ev), fi(h.url, h.title)));
    }
    show(all);
  }
  async function remote(text) {
    if (!engine || !Services.prefs.getBoolPref("browser.search.suggest.enabled", true)) return [];
    try {
      let SearchSuggestionController;
      for (const u of ["moz-src:///toolkit/components/search/SearchSuggestionController.sys.mjs", "resource://gre/modules/SearchSuggestionController.sys.mjs"]) {
        try { SearchSuggestionController = imp(u).SearchSuggestionController; if (SearchSuggestionController) break; } catch (e) {}
      }
      if (!SearchSuggestionController) throw new Error("no suggestion module");
      ctrl?.stop?.();
      ctrl = new SearchSuggestionController();
      let priv = false;
      try { priv = imp("resource://gre/modules/PrivateBrowsingUtils.sys.mjs").PrivateBrowsingUtils.isWindowPrivate(W()); } catch (e) {}
      // Newer Firefox takes one object; older takes the words, private, engine.
      let r;
      try { r = await ctrl.fetch({ searchString: text, inPrivateBrowsing: priv, engine, maxLocalResults: 2, maxRemoteResults: 8 }); }
      catch (e) { if (!/searchString|argument/i.test(String(e))) throw e; r = await ctrl.fetch(text, priv, engine); }
      return [...(r?.local || []), ...(r?.remote || [])].map(x => typeof x === "string" ? x : x?.value).filter(Boolean)
        .filter((v, i, a) => a.indexOf(v) === i);
    } catch (e) { log("new tab: suggestions: " + e); return []; }
  }
  async function fromHistory(text) {
    try {
      const db = await PlacesUtils.promiseDBConnection();
      const pat = "%" + text.replace(/[\\%_]/g, "\\$&") + "%";
      const r = await db.execute(
        `SELECT url, title FROM moz_places WHERE url LIKE :web AND (title LIKE :pat ESCAPE '\\' OR url LIKE :pat ESCAPE '\\')
         AND last_visit_date IS NOT NULL ORDER BY frecency DESC LIMIT 3`, { web: "http%", pat });
      return r.map(x => ({ url: x.getResultByName("url"), title: x.getResultByName("title") }));
    } catch (e) { log("new tab: history: " + e); return []; }
  }
  function mark() { rows.forEach((x, i) => x.r.classList.toggle("key", i === chosen)); rows[chosen]?.r.scrollIntoView({ block: "nearest" }); }
  // The results fit the page: they stop just above the window's bottom edge
  // and scroll inside.
  function fit() {
    if (res.hidden) return;
    const top = scr.getBoundingClientRect().top;
    const room = Math.max(120, innerHeight - top - 24 - 12);
    scr.style.maxHeight = room + "px";
    scr.classList.toggle("fade", scr.scrollHeight > room + 1 && scr.scrollTop + room < scr.scrollHeight - 2);
  }
  scr.addEventListener("scroll", () => scr.classList.toggle("fade", scr.scrollTop + scr.clientHeight < scr.scrollHeight - 2), { passive: true });
  addEventListener("resize", fit);
  let soon = 0;
  function typed() {
    const t = q.value.trim();
    go.className = "go0" + (t ? " go" : "");
    html(go, t ? ICON.go : ICON.find);
    go.setAttribute("aria-label", t ? "Go" : "Search");
    if (!t) { res.hidden = true; fx.classList.remove("open"); seq++; return; }
    if (res.hidden) { res.hidden = false; fx.classList.add("open"); fit(); }
    clearTimeout(soon);
    soon = setTimeout(() => suggest(t), 80);
  }
  q.addEventListener("input", typed);
  q.addEventListener("focus", () => fx.classList.add("lit"));
  q.addEventListener("blur", () => { fx.classList.remove("lit"); setTimeout(() => { if (document.activeElement !== q) { res.hidden = true; fx.classList.remove("open"); } }, 150); });
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" && rows.length) { chosen = Math.min(rows.length - 1, chosen + 1); mark(); e.preventDefault(); }
    else if (e.key === "ArrowUp" && rows.length) { chosen = Math.max(0, chosen - 1); mark(); e.preventDefault(); }
    else if (e.key === "Enter") { e.preventDefault(); go.click(); }
    else if (e.key === "Escape") { if (q.value) { q.value = ""; typed(); } else q.blur(); e.stopPropagation(); }
  });
  go.addEventListener("mousedown", e => e.preventDefault());
  go.addEventListener("click", ev => {
    const t = q.value.trim();
    if (!t) { q.focus(); return; }
    if (rows[chosen]) rows[chosen].run(ev);
    else { const a = asAddress(t); a ? open(a, ev) : engine ? searchWith(engine, t, ev) : viaAddressBar(t); }
  });
  q.addEventListener("focus", () => { if (q.value.trim() && res.hidden) typed(); });

  // ---- Search history, folded out from the left: what you searched for,
  // gathered into topics by day. A topic is a run of searches and the pages
  // you opened from them, named by its first search.
  function side(on) {
    $("side").hidden = !on;
    document.body.classList.toggle("side", on);
    if (on) { drawTopics(); $("hq").focus(); }
  }
  $("histBtn").addEventListener("click", e => { e.stopPropagation(); side(true); });
  $("sideX").addEventListener("click", () => side(false));
  $("allHist").addEventListener("click", () => W().obSheet?.openPage("history"));
  $("side").querySelector(".find").prepend(html(el("span"), ICON.find).firstChild);
  $("hq").addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(drawTopics, 120); });
  let topics = null, openTopic = null;
  async function readTopics() {
    const db = await PlacesUtils.promiseDBConnection();
    const since = (Date.now() - 7 * 86400000) * 1000;
    const r = await db.execute(
      `SELECT p.url, p.title, v.visit_date AS t FROM moz_historyvisits v JOIN moz_places p ON p.id = v.place_id
       WHERE v.visit_date >= :since AND p.url LIKE :web ORDER BY v.visit_date ASC LIMIT 4000`, { since, web: "http%" });
    const out = [];
    let cur = null;
    const SS = OB.search();
    try { await SS?.init?.(); } catch (e) {}
    const words = s => new Set(s.toLowerCase().split(/\W+/).filter(w => w.length > 2));
    for (const x of r) {
      const url = x.getResultByName("url"), title = x.getResultByName("title"), t = x.getResultByName("t") / 1000;
      let terms = null;
      try { const s = SS?.parseSubmissionURL(url); if (s?.terms) terms = s.terms; } catch (e) {}
      if (!terms) terms = termsOf(url);
      const gap = cur ? t - cur.end : Infinity;
      const unrelated = terms && cur?.searches.length && ![...words(terms)].some(w => cur.words.has(w)) && t - cur.lastSearch > 10 * 60000;
      if (gap > 30 * 60000 || unrelated) {
        cur = { start: t, end: t, searches: [], pages: [], seen: new Set(), words: new Set(), lastSearch: 0 };
        out.push(cur);
      }
      cur.end = t;
      if (terms) {
        if (!cur.searches.some(s => s.terms === terms)) cur.searches.push({ terms, url });
        words(terms).forEach(w => cur.words.add(w));
        cur.lastSearch = t;
      } else if (!cur.seen.has(url)) { cur.seen.add(url); cur.pages.push({ url, title }); }
    }
    return out.filter(x => x.searches.length).reverse();
  }
  async function drawTopics() {
    const box = $("topics");
    try { topics = await readTopics(); } catch (e) { log("new tab: search history: " + e); topics = []; }
    const f = $("hq").value.trim().toLowerCase();
    box.textContent = "";
    const midnight = n => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d.getTime(); };
    const bucket = t => t >= midnight(0) ? "Today" : t >= midnight(1) ? "Yesterday" : "This week";
    let last = null, n = 0;
    for (const tp of topics) {
      const name = tp.searches[0].terms;
      if (f && ![name, ...tp.searches.map(s => s.terms), ...tp.pages.map(p => (p.title || "") + " " + p.url)].join(" ").toLowerCase().includes(f)) continue;
      const b = bucket(tp.end);
      if (b !== last) { box.append(el("div", "day", b)); last = b; }
      const row = el("button", "tp" + (openTopic === tp.start ? " cur" : ""));
      const ics = el("div", "ics");
      const hosts = [...new Set(tp.pages.map(p => host(p.url)))].slice(0, 2);
      for (const h of hosts) ics.append(fi(tp.pages.find(p => host(p.url) === h).url, h));
      if (!hosts.length) { const f2 = el("div", "fi"); html(f2, ICON.find); ics.append(f2); }
      const nm = el("div", "nm");
      const s = tp.searches.length, p = tp.pages.length;
      nm.append(el("b", null, name[0].toUpperCase() + name.slice(1)),
        el("small", null, s + (s === 1 ? " search" : " searches") + (p ? " · " + p + (p === 1 ? " page" : " pages") : "")));
      row.append(ics, nm);
      row.addEventListener("click", () => { openTopic = openTopic === tp.start ? null : tp.start; drawTopics(); });
      box.append(row);
      if (openTopic === tp.start) {
        const k = el("div", "tk");
        for (const x of tp.searches) {
          const a = el("a", "it"); a.href = x.url;
          a.append(html(el("span"), ICON.find).firstChild, el("span", null, x.terms));
          a.addEventListener("click", e => { e.preventDefault(); open(x.url, e); });
          k.append(a);
        }
        for (const x of tp.pages.slice(0, 12)) {
          const a = el("a", "it"); a.href = x.url;
          a.append(fi(x.url, x.title), el("span", null, x.title || host(x.url)), el("small", null, host(x.url)));
          a.addEventListener("click", e => { e.preventDefault(); open(x.url, e); });
          k.append(a);
        }
        box.append(k);
      }
      n++;
    }
    if (!n) box.append(el("div", "empty", f ? "Nothing in this week's searches matches." : "Your searches from this week gather here by topic."));
  }

  welcome();
  setInterval(welcome, 5 * 60000);
  html(go, ICON.find);
  loadEngines();
  load("opened");
  setTimeout(() => { if (document.activeElement === document.body) q.focus(); }, 50);
  log("new tab page open");
})();
