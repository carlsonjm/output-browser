// Output Browser: the menu sheet. The ⋯ button opens it in place of
// Firefox's menu: this page (favorite, copy link), page tools (find,
// translate, print, zoom), new tab / private window / pop out, four live
// cards (history, downloads, saved sites, passwords), and extensions, clear
// data and settings. Loaded into each browser window by output.uc.js.
(function () {
  "use strict";
  if (window.obSheet) return;
  const doc = document;
  const log = m => console.log("[output-browser] sheet: " + m);
  const H = "http://www.w3.org/1999/xhtml", S = "http://www.w3.org/2000/svg";
  const imp = (...urls) => { for (const u of urls) { try { return ChromeUtils.importESModule(u); } catch (e) {} } return {}; };

  const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const ICONS = {
    star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    link: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
    find: ring(11, 11, 7) + "M20 20l-4-4",
    translate: "M4 5h9M8.5 3v2M6 5c1 4 4 7 7 8M11 5c-1 4-4 7-7 8M13 21l4-10 4 10M14.5 17h5",
    print: "M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z",
    plus: "M12 5v14M5 12h14",
    private: "M3 11h18M6 11l2-6h8l2 6M10 16h4" + ring(7, 16, 3) + ring(17, 16, 3),
    popout: "M5 5h10a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM21 5v14",
    history: ring(12, 12, 9) + "M12 7v5l3 2",
    download: "M12 3v12M7 10l5 5 5-5M5 21h14",
    saved: "M6 3h12v18l-6-4-6 4z",
    key: ring(8, 15, 4) + "M11 12l9-9M17 6l3 3M15 8l2 2",
    puzzle: "M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    person: ring(12, 8, 4) + "M4 21c0-4 3.6-7 8-7s8 3 8 7",
    gear: ring(12, 12, 3) + "M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
  };
  function icon(name) {
    const s = doc.createElementNS(S, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("class", "ob-ic");
    const p = doc.createElementNS(S, "path");
    p.setAttribute("d", ICONS[name]);
    s.appendChild(p);
    return s;
  }
  function el(tag, cls, text) {
    const e = doc.createElementNS(H, tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // A button: runs its job, then the sheet closes unless keep is set.
  function btn(cls, label, job, keep) {
    const b = el("button", cls);
    b.addEventListener("click", ev => {
      ev.stopPropagation();
      if (!keep) panel.hidePopup();
      try { job(ev); log(label); } catch (e) { log(label + ": " + e); }
    });
    return b;
  }

  let panel, parts = {}, ticker = null;
  function build() {
    panel = doc.createXULElement("panel");
    panel.id = "ob-sheet";
    // Firefox's own pop-over kind, as the extensions list uses: it draws the
    // sheet's rounded surface itself, with nothing square behind it.
    panel.setAttribute("type", "arrow");
    panel.classList.add("panel-no-padding");
    panel.setAttribute("noautofocus", "true");
    panel.setAttribute("consumeoutsideclicks", "true");
    const sheet = el("div", "ob-sheet");

    // This page.
    const page = el("div", "ob-page");
    parts.fav = el("div", "ob-fav");
    const pt = el("div", "ob-pt");
    parts.title = el("b"); parts.host = el("span");
    pt.append(parts.title, parts.host);
    parts.star = btn("ob-round", "favorite", () => toggleFavorite(), true);
    parts.star.append(icon("star"));
    parts.star.title = "Add to favorites";
    const copy = btn("ob-round", "copy link", () => {
      Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(gBrowser.currentURI.spec);
      parts.host.textContent = "Link copied";
      setTimeout(() => fill(), 1200);
    }, true);
    copy.append(icon("link"));
    copy.title = "Copy link";
    page.append(parts.fav, pt, parts.star, copy);

    // Page tools.
    const tools = el("div", "ob-chips");
    const chip = (name, label, job) => { const b = btn("ob-chip", label, job); b.append(icon(name), el("span", null, label)); return b; };
    parts.find = chip("find", "Find", () => gBrowser.getFindBar().then(f => f.onFindCommand()));
    parts.translate = chip("translate", "Translate", ev => translate(ev));
    parts.print = chip("print", "Print", () => PrintUtils.startPrintWindow(gBrowser.selectedBrowser.browsingContext));
    // Zoom: the whole tile answers. Its left third zooms out, its right
    // third in, and the number in the middle goes back to 100%.
    const zoom = el("div", "ob-zoom");
    const zbtn = (cls, t, job) => { const b = btn("ob-z " + cls, "zoom " + t, () => { job(); setTimeout(showZoom, 60); }, true); b.textContent = t; return b; };
    parts.zoom = zbtn("ob-zval", "100%", () => FullZoom.reset());
    zoom.append(zbtn("ob-zout", "−", () => FullZoom.reduce()), parts.zoom, zbtn("ob-zin", "+", () => FullZoom.enlarge()));
    tools.append(parts.find, parts.translate, parts.print, zoom);

    // Open something new.
    const big = el("div", "ob-big");
    const tile = (name, label, job, cls) => { const b = btn("ob-tile" + (cls ? " " + cls : ""), label, job); b.append(icon(name), el("span", null, label)); return b; };
    parts.popout = tile("popout", "Pop out", () => { if (gBrowser.visibleTabs.length > 1) gBrowser.replaceTabWithWindow(gBrowser.selectedTab); });
    big.append(
      tile("plus", "New tab", () => (window.BrowserCommands?.openTab ? BrowserCommands.openTab() : BrowserOpenTab())),
      tile("private", "Private", () => OpenBrowserWindow({ private: true }), "ob-priv"),
      parts.popout);

    // Find things again: four live cards.
    const grid = el("div", "ob-cards");
    const card = (name, label, job, key) => {
      const b = btn("ob-card", label, job);
      const tx = el("div", "ob-tx");
      parts[key] = el("span");
      tx.append(el("b", null, label), parts[key]);
      if (key === "dl") { parts.bar = el("div", "ob-bar"); parts.barFill = el("u"); parts.bar.append(parts.barFill); tx.append(parts.bar); }
      b.append(icon(name), tx);
      return b;
    };
    grid.append(
      card("history", "History", () => PlacesCommandHook.showPlacesOrganizer("History"), "hist"),
      card("download", "Downloads", () => DownloadsPanel.showDownloadsHistory(), "dl"),
      card("saved", "Saved sites", () => window.obOpenOrganiser?.(), "saved"),
      card("key", "Passwords", () => passwords(), "pw"));

    // Extensions, clear data, settings.
    const foot = el("div", "ob-foot");
    parts.ext = btn("ob-pill ob-gear ob-exts", "extensions", () => setTimeout(() => window.gUnifiedExtensions?.togglePanel(), 0));
    parts.ext.append(icon("puzzle"));
    parts.ext.title = "Extensions";
    const clear = btn("ob-pill", "clear data", () => {
      const { Sanitizer } = imp("resource:///modules/Sanitizer.sys.mjs", "moz-src:///browser/modules/Sanitizer.sys.mjs");
      Sanitizer.showUI(window);
    });
    clear.append(icon("trash"), el("span", null, "Clear data"));
    const gear = btn("ob-pill ob-gear", "settings", () => openPreferences());
    gear.append(icon("gear"));
    gear.title = "Settings";
    // Firefox's profiles: each has its own sign-ins, history and extensions.
    parts.profile = btn("ob-pill ob-gear ob-prof", "profiles", () => {
      // about:profilemanager draws nothing on its own here; about:profiles
      // lists every profile and opens or makes one.
      gBrowser.selectedTab = gBrowser.addTrustedTab("about:profiles");
    });
    parts.profile.title = "Profiles";
    // The profile button waits for Output's own profiles page: Firefox's
    // about:profiles lists the system Firefox's profiles, not Output's.
    parts.profile.hidden = true;
    foot.append(clear, el("div", "ob-sp"), parts.ext, gear, parts.profile);

    sheet.append(page, tools, big, grid, foot);
    panel.appendChild(sheet);
    (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(panel);
    panel.addEventListener("popuphidden", () => { clearInterval(ticker); ticker = null; });
  }

  function translate(ev) {
    const P = window.FullPageTranslationsPanel;
    if (P?.open) return P.open({ target: doc.getElementById("PanelUI-menu-button"), type: "command" });
    doc.getElementById("cmd_translate")?.doCommand();
  }
  function passwords() {
    const { LoginHelper } = imp("resource://gre/modules/LoginHelper.sys.mjs");
    let host = ""; try { host = gBrowser.currentURI.host; } catch (e) {}
    LoginHelper.openPasswordManager(window, { filterString: host, entryPoint: "mainmenu" });
  }
  async function toggleFavorite() {
    const ob = window.obBookmarks, u = gBrowser.currentURI.spec;
    if (!ob) return;
    if (await ob.favoriteOf(u)) await ob.removeFavorite(u);
    else await ob.addFavorite(u, gBrowser.selectedTab.label);
    showStar();
  }
  async function showStar() {
    let on = false;
    try { on = !!(await window.obBookmarks?.favoriteOf(gBrowser.currentURI.spec)); } catch (e) {}
    parts.star.toggleAttribute("on", on);
    parts.star.title = on ? "Remove from favorites" : "Add to favorites";
  }
  function showZoom() {
    try { parts.zoom.textContent = Math.round(ZoomManager.getZoomForBrowser(gBrowser.selectedBrowser) * 100) + "%"; } catch (e) {}
  }
  const ago = t => {
    const s = Math.max(0, (Date.now() - t) / 1000), f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
    if (s < 60) return "just now";
    if (s < 3600) return f.format(-Math.round(s / 60), "minute");
    if (s < 86400) return f.format(-Math.round(s / 3600), "hour");
    return f.format(-Math.round(s / 86400), "day");
  };

  // Fills the sheet from the window as it is now.
  function fill() {
    const tab = gBrowser.selectedTab, uri = gBrowser.currentURI;
    let host = "";
    try { host = /^https?$/.test(uri.scheme) ? uri.host.replace(/^www\./, "") : ""; } catch (e) {}
    const web = !!host;
    parts.title.textContent = web ? (tab.label || host) : "Start page";
    let secure = false;
    try { secure = !!(gBrowser.securityUI.state & Ci.nsIWebProgressListener.STATE_IS_SECURE); } catch (e) {}
    parts.host.textContent = web ? host + (secure ? " · secure" : " · not secure") : "Output Browser";
    parts.fav.textContent = "";
    if (web && tab.image) { const i = el("img"); i.src = tab.image; parts.fav.append(i); }
    else parts.fav.textContent = (web ? host[0] : "O").toUpperCase();
    for (const b of [parts.star, parts.translate, parts.print, parts.find]) b.disabled = !web;
    parts.popout.disabled = gBrowser.visibleTabs.length < 2;
    showStar(); showZoom();
    parts.hist.textContent = "…"; parts.saved.textContent = "…"; parts.pw.textContent = "…";
    // Passwords for this site.
    if (!web) parts.pw.textContent = "Saved sign-ins";
    else Services.logins.searchLoginsAsync({ origin: uri.prePath })
      .then(l => { parts.pw.textContent = l.length ? l.length + " saved for this site" : "None for this site"; })
      .catch(e => { parts.pw.textContent = "Saved sign-ins"; log("passwords: " + e); });
    // The last site visited before this one.
    try {
      const hs = PlacesUtils.history, o = hs.getNewQueryOptions();
      o.sortingMode = o.SORT_BY_DATE_DESCENDING;
      o.maxResults = 8;
      const root = hs.executeQuery(hs.getNewQuery(), o).root;
      root.containerOpen = true;
      let shown = "Nothing yet";
      for (let i = 0; i < root.childCount; i++) {
        const n = root.getChild(i);
        if (!/^https?:/.test(n.uri) || n.uri === uri.spec) continue;
        let name = n.title;
        if (!name) try { name = new URL(n.uri).host.replace(/^www\./, ""); } catch (e) { name = "A site"; }
        shown = name + " · " + ago(n.time / 1000);
        break;
      }
      root.containerOpen = false;
      parts.hist.textContent = shown;
    } catch (e) { parts.hist.textContent = "Every site you visited"; log("history: " + e); }
    // Favorites and shelves in this Space.
    Promise.resolve(window.obBookmarks?.snapshot()).then(s => {
      if (!s) { parts.saved.textContent = "Favorites and shelves"; return; }
      const f = (s.bar || []).length, sh = (s.spaces || []).length;
      parts.saved.textContent = f + (f === 1 ? " favorite" : " favorites") + " · " + sh + (sh === 1 ? " shelf" : " shelves");
    }).catch(() => { parts.saved.textContent = "Favorites and shelves"; });
    showDownload();
    clearInterval(ticker);
    ticker = setInterval(showDownload, 500);
    showExtensions();
    showProfile();
  }
  async function showDownload() {
    try {
      const { Downloads } = imp("resource://gre/modules/Downloads.sys.mjs");
      const all = await (await Downloads.getList(Downloads.ALL)).getAll();
      const d = all.sort((a, b) => b.startTime - a.startTime)[0];
      if (!d) { parts.dl.textContent = "Nothing yet"; parts.bar.hidden = true; return; }
      const name = (d.target?.path || "").split("/").pop() || "Download";
      const going = !d.stopped;
      parts.dl.textContent = name + " · " + (going ? (d.hasProgress ? d.progress + "%" : "downloading")
        : d.succeeded ? ago(d.endTime || d.startTime) : d.canceled ? "stopped" : "failed");
      parts.bar.hidden = !going;
      parts.barFill.style.width = (d.hasProgress ? d.progress : 30) + "%";
    } catch (e) { parts.dl.textContent = "Your downloads"; parts.bar.hidden = true; }
  }
  // The profile button: its picture where Firefox has one, else its initial.
  async function showProfile() {
    const b = parts.profile;
    b.textContent = "";
    let name = "";
    try {
      const { SelectableProfileService: P } = imp("resource:///modules/profiles/SelectableProfileService.sys.mjs",
        "moz-src:///browser/components/profiles/SelectableProfileService.sys.mjs");
      const cur = P?.currentProfile;
      if (cur) {
        name = cur.name || "";
        const url = typeof cur.getAvatarURL === "function" ? await cur.getAvatarURL(32) : null;
        if (url) { const i = el("img", "ob-profi"); i.src = url; b.append(i); b.title = name; return; }
      }
    } catch (e) {}
    if (name) b.append(el("span", "ob-profl", name[0].toUpperCase())); else b.append(icon("person"));
    b.title = name || "Profiles";
  }
  function showExtensions() {
    parts.ext.toggleAttribute("attention", !!doc.getElementById("unified-extensions-button")?.hasAttribute("attention"));
  }

  function open() {
    if (!panel) build();
    if (panel.state === "open" || panel.state === "showing") { panel.hidePopup(); return; }
    fill();
    panel.openPopup(doc.getElementById("PanelUI-menu-button"), "bottomright topright", 0, 10);
  }

  // The ⋯ button and anything that asks for Firefox's menu open the sheet.
  const button = doc.getElementById("PanelUI-menu-button");
  const take = ev => {
    if (ev.type === "keypress" && ev.key !== "Enter" && ev.key !== " ") return;
    if (ev.type === "mousedown" && ev.button !== 0) return;
    ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
    if (ev.type === "mousedown" || ev.type === "keypress") open();
  };
  if (button) for (const t of ["mousedown", "keypress", "command", "click"]) button.addEventListener(t, take, true);
  try {
    PanelUI.toggle = () => open();
    PanelUI.show = () => { open(); return Promise.resolve(); };
  } catch (e) { log("menu hook: " + e); }
  window.obSheet = { open };
  log("ready");
})();
