// Output Browser: the menu sheet. The ⋯ button opens it in place of
// Firefox's menu: this page (favorite, copy link), page tools (find,
// translate, print, zoom), new tab / private window / pop out, four live
// cards (history, downloads, saved sites, passwords), and extensions, clear
// data and settings. Clear data and Extensions open in the sheet's place;
// History and Downloads open as Output's own pages (history.html,
// downloads.html). Loaded into each browser window by output.uc.js.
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
    // The suite window set's pop out: a card with a corner chevron leaving it.
    popout: "M5.75 10h5.5A2.75 2.75 0 0114 12.75v5.5A2.75 2.75 0 0111.25 21h-5.5A2.75 2.75 0 013 18.25v-5.5A2.75 2.75 0 015.75 10zM12 4h8v8",
    history: ring(12, 12, 9) + "M12 7v5l3 2",
    download: "M12 3v12M7 10l5 5 5-5M5 21h14",
    saved: "M6 3h12v18l-6-4-6 4z",
    key: ring(8, 15, 4) + "M11 12l9-9M17 6l3 3M15 8l2 2",
    puzzle: "M10 4a2 2 0 114 0v2h4v4h-2a2 2 0 100 4h2v4h-4v-2a2 2 0 10-4 0v2H6v-4h2a2 2 0 100-4H6V6h4z",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    person: ring(12, 8, 4) + "M4 21c0-4 3.6-7 8-7s8 3 8 7",
    close: "M6 6l12 12M18 6L6 18",
    pin: "M12 17v5M5 9l7-7 7 7-4 1-1 5H10l-1-5z",
    dots: "M5 12h.01M12 12h.01M19 12h.01",
    shield: "M12 3l8 4v6c0 4-3.5 7-8 8-4.5-1-8-4-8-8V7z",
    flag: "M5 21V4h11l-2 4 2 4H5",
    back: "M15 5l-7 7 7 7",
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
      card("history", "History", () => openPage("history"), "hist"),
      card("download", "Downloads", () => openPage("downloads"), "dl"),
      card("saved", "Saved sites", () => window.obOpenOrganiser?.(), "saved"),
      card("key", "Passwords", () => passwords(), "pw"));

    // Extensions, clear data, settings.
    const foot = el("div", "ob-foot");
    parts.ext = btn("ob-pill ob-gear ob-exts", "extensions", () => show("ext"), true);
    parts.ext.append(icon("puzzle"));
    parts.ext.title = "Extensions";
    const clear = btn("ob-pill", "clear data", () => show("clear"), true);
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
    views.main = sheet;
    views.clear = buildClear();
    views.ext = buildExt();
    panel.append(sheet, views.clear, views.ext);
    (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(panel);
    panel.addEventListener("popuphidden", () => { clearInterval(ticker); ticker = null; });
  }

  // ---- The sheet's other views, shown in its place: Clear data and Extensions.
  const views = {};
  function show(name) {
    for (const [k, v] of Object.entries(views)) v.hidden = k !== name;
    if (name === "clear") fillClear();
    if (name === "ext") fillExt();
  }
  function head(iconName, title) {
    const h = el("div", "ob-vhead");
    const back = btn("ob-round ob-flat", "back", () => show("main"), true);
    back.append(icon("back"));
    back.title = "Back";
    h.append(back, icon(iconName), el("b", null, title), el("div", "ob-sp"));
    const x = btn("ob-round ob-flat", "close", () => {});
    x.append(icon("close"));
    x.title = "Close";
    h.append(x);
    return h;
  }
  function sw(on) { const s = el("span", "ob-sw"); s.toggleAttribute("on", !!on); return s; }

  // Clear data: Firefox's own clearing, with its own ranges and choices.
  const SAN = () => imp("resource:///modules/Sanitizer.sys.mjs", "moz-src:///browser/modules/Sanitizer.sys.mjs").Sanitizer;
  const RANGES = [["Last hour", 1], ["2 hours", 2], ["4 hours", 3], ["Today", 4], ["Everything", 0]];
  const KINDS = [
    ["browsingHistoryAndDownloads", "History and downloads list", "Sites you visited and files you saved"],
    ["cookiesAndStorage", "Cookies and site data", "Signs you out of sites"],
    ["cache", "Temporary files", "Helps sites load faster"],
    ["formdata", "Saved form info", "Names, emails and form entries"],
    ["siteSettings", "Site settings", "Permissions like camera and location"],
  ];
  const kindPref = k => "privacy.clearHistory." + k;
  function buildClear() {
    const v = el("div", "ob-sheet ob-view");
    v.hidden = true;
    v.append(head("trash", "Clear data"));
    parts.ranges = el("div", "ob-ranges");
    for (const [label, span] of RANGES) {
      const c = btn("ob-range", "range " + label, () => {
        Services.prefs.setIntPref("privacy.sanitize.timeSpan", span);
        fillClear();
      }, true);
      c.textContent = label;
      c.dataset.span = span;
      parts.ranges.append(c);
    }
    v.append(parts.ranges);
    parts.kinds = {};
    for (const [k, label, sub] of KINDS) {
      const r = btn("ob-opt", "choice " + k, () => {
        Services.prefs.setBoolPref(kindPref(k), !Services.prefs.getBoolPref(kindPref(k), k !== "siteSettings"));
        fillClear();
      }, true);
      const tx = el("div", "ob-tx");
      const subEl = el("span", null, sub);
      tx.append(el("b", null, label), subEl);
      const s = sw(false);
      r.append(tx, s);
      parts.kinds[k] = { s, subEl, sub };
      v.append(r);
    }
    const onClose = btn("ob-opt ob-line", "clear on close", () => {
      const on = !Services.prefs.getBoolPref("privacy.sanitize.sanitizeOnShutdown", false);
      Services.prefs.setBoolPref("privacy.sanitize.sanitizeOnShutdown", on);
      for (const [k] of KINDS) Services.prefs.setBoolPref("privacy.clearOnShutdown_v2." + k, on && chosen(k));
      fillClear();
    }, true);
    const tx = el("div", "ob-tx");
    tx.append(el("b", null, "Clear when Output closes"), el("span", null, "Uses the choices above every time"));
    parts.onClose = sw(false);
    onClose.append(tx, parts.onClose);
    v.append(onClose);
    const go = el("div", "ob-go");
    const cancel = btn("ob-pill ob-big-btn", "clear cancel", () => show("main"), true);
    cancel.textContent = "Cancel";
    parts.clearGo = btn("ob-pill ob-big-btn ob-danger", "clear", () => clearNow(), true);
    parts.clearGo.textContent = "Clear";
    go.append(cancel, parts.clearGo);
    v.append(go);
    return v;
  }
  const chosen = k => Services.prefs.getBoolPref(kindPref(k), k !== "siteSettings");
  const size = b => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " KB";
  function fillClear() {
    const span = Services.prefs.getIntPref("privacy.sanitize.timeSpan", 1);
    for (const c of parts.ranges.children) c.toggleAttribute("on", +c.dataset.span === span);
    for (const [k] of KINDS) parts.kinds[k].s.toggleAttribute("on", chosen(k));
    parts.onClose.toggleAttribute("on", Services.prefs.getBoolPref("privacy.sanitize.sanitizeOnShutdown", false));
    parts.clearGo.disabled = !KINDS.some(([k]) => chosen(k));
    parts.clearGo.textContent = "Clear";
    // Sizes, as Firefox's own dialog shows them.
    try {
      const { SiteDataManager } = imp("resource:///modules/SiteDataManager.sys.mjs",
        "moz-src:///browser/components/preferences/SiteDataManager.sys.mjs");
      SiteDataManager.updateSites().then(() => SiteDataManager.getTotalUsage()).then(b => {
        const k = parts.kinds.cookiesAndStorage; k.subEl.textContent = k.sub + " · " + size(b);
      }).catch(() => {});
      SiteDataManager.getCacheSize?.().then(b => {
        const k = parts.kinds.cache; k.subEl.textContent = k.sub + " · " + size(b);
      }).catch(() => {});
    } catch (e) {}
  }
  async function clearNow() {
    const San = SAN();
    const span = Services.prefs.getIntPref("privacy.sanitize.timeSpan", 1);
    const items = KINDS.map(([k]) => k).filter(chosen);
    parts.clearGo.disabled = true;
    parts.clearGo.textContent = "Clearing…";
    try {
      await San.sanitize(items, { range: span ? San.getClearRange(span) : null, ignoreTimespan: !span });
      log("cleared " + items.join(", ") + " (range " + span + ")");
      panel.hidePopup();
    } catch (e) {
      log("clear: " + e);
      parts.clearGo.textContent = "Couldn't clear";
      // Firefox's own dialog stays a way through.
      setTimeout(() => { panel.hidePopup(); try { San.showUI(window); } catch (x) {} }, 900);
    }
  }

  // Extensions: tap one to open it, pin it to the top bar, turn it on or
  // off, or open its own menu.
  const imod = () => imp("resource://gre/modules/AddonManager.sys.mjs").AddonManager;
  const widgetOf = id => id.toLowerCase().replace(/[^a-z0-9_-]/g, "_") + "-browser-action";
  function buildExt() {
    const v = el("div", "ob-sheet ob-view");
    v.hidden = true;
    v.append(head("puzzle", "Extensions"));
    parts.extList = el("div", "ob-extlist");
    v.append(parts.extList);
    const go = el("div", "ob-go");
    const find = btn("ob-pill ob-big-btn", "find extensions", () => BrowserAddonUI.openAddonsMgr("addons://discover/"));
    find.append(icon("plus"), el("span", null, "Find extensions"));
    const manage = btn("ob-pill ob-big-btn", "manage extensions", () => BrowserAddonUI.openAddonsMgr("addons://list/extension"));
    manage.textContent = "Manage";
    go.append(find, manage);
    v.append(go);
    return v;
  }
  async function fillExt() {
    const box = parts.extList;
    box.textContent = "";
    let addons = [];
    try { addons = (await imod().getAddonsByTypes(["extension"])).filter(a => !a.hidden && !a.isBuiltin && !a.isSystem); }
    catch (e) { log("extensions list: " + e); }
    if (!addons.length) { box.append(el("div", "ob-empty", "No extensions yet")); return; }
    addons.sort((a, b) => a.name.localeCompare(b.name));
    for (const a of addons) {
      const row = el("div", "ob-opt ob-extrow");
      const run = btn("ob-extrun", "open extension", () => runExtension(a));
      const i = el("img", "ob-exti");
      i.src = imod().getPreferredIconURL(a, 32, window) || "chrome://mozapps/skin/extensions/extension.svg";
      const tx = el("div", "ob-tx");
      const wid = widgetOf(a.id);
      const hasButton = !!CustomizableUI.getWidget(wid)?.provider;
      tx.append(el("b", null, a.name), el("span", null, !a.isActive ? "Turned off" : hasButton ? "Tap to open" : "Runs on its own"));
      run.append(i, tx);
      run.disabled = !a.isActive || !hasButton;
      const pinned = CustomizableUI.getPlacementOfWidget(wid)?.area === "nav-bar";
      const pin = btn("ob-round" + (pinned ? " ob-on" : ""), "pin extension", () => {
        try {
          if (pinned) CustomizableUI.addWidgetToArea(wid, CustomizableUI.AREA_ADDONS || "unified-extensions-area");
          else CustomizableUI.addWidgetToArea(wid, "nav-bar");
        } catch (e) { log("pin: " + e); }
        setTimeout(fillExt, 100);
      }, true);
      pin.append(icon("pin"));
      pin.title = pinned ? "Take out of the top bar" : "Show in the top bar";
      pin.disabled = !a.isActive || !hasButton;
      const toggle = btn("ob-swbtn", "extension on/off", async () => {
        try { a.isActive ? await a.disable() : await a.enable(); } catch (e) { log("on/off: " + e); }
        setTimeout(fillExt, 150);
      }, true);
      toggle.append(sw(a.isActive));
      toggle.title = a.isActive ? "Turn off" : "Turn on";
      const more = btn("ob-round", "extension menu", ev => extMenu(a, ev.currentTarget), true);
      more.append(icon("dots"));
      more.title = "More";
      row.append(run, pin, toggle, more);
      box.append(row);
    }
  }
  function runExtension(a) {
    try {
      const { ExtensionParent } = imp("resource://gre/modules/ExtensionParent.sys.mjs");
      const ext = WebExtensionPolicy.getByID(a.id)?.extension;
      const action = ext && ExtensionParent.apiManager.global.browserActionFor?.(ext);
      if (action?.triggerAction) { action.triggerAction(window); return; }
    } catch (e) { log("open extension: " + e); }
    // Firefox's own list, where every extension opens with a tap.
    setTimeout(() => window.gUnifiedExtensions?.togglePanel(), 0);
  }
  function extMenu(a, anchor) {
    let m = doc.getElementById("ob-extmenu");
    if (!m) {
      m = doc.createXULElement("menupopup");
      m.id = "ob-extmenu";
      (doc.getElementById("mainPopupSet") || doc.documentElement).appendChild(m);
    }
    m.textContent = "";
    const item = (label, fn, cls) => {
      const mi = doc.createXULElement("menuitem");
      mi.setAttribute("label", label);
      if (cls) mi.className = cls;
      mi.addEventListener("command", () => { try { fn(); log("extension menu: " + label); } catch (e) { log(label + ": " + e); } });
      m.append(mi);
    };
    // Site access, where Firefox lets this extension's reach be chosen.
    try {
      const { OriginControls } = imp("resource://gre/modules/ExtensionPermissions.sys.mjs");
      const policy = WebExtensionPolicy.getByID(a.id);
      const st = policy && OriginControls?.getState(policy, gBrowser.currentURI);
      if (st && !st.noAccess && !st.allDomains) {
        const h = doc.createXULElement("menucaption");
        h.setAttribute("label", "On this site");
        m.append(h);
        if (st.whenClicked !== undefined) item("Allow once", () => { panel.hidePopup(); runExtension(a); });
        if (st.alwaysOn !== undefined && !st.hasAccess) item("Always allow here", () => OriginControls.setAlwaysOn(policy, gBrowser.currentURI));
        if (st.hasAccess && st.whenClicked !== undefined) item("Only when tapped", () => OriginControls.setWhenClicked(policy, gBrowser.currentURI));
        m.append(doc.createXULElement("menuseparator"));
      }
    } catch (e) {}
    item("Manage", () => { panel.hidePopup(); BrowserAddonUI.openAddonsMgr("addons://detail/" + encodeURIComponent(a.id)); });
    item("Report", () => { panel.hidePopup(); BrowserAddonUI.reportAddon(a.id, "unified_context_menu"); });
    item("Remove", () => { panel.hidePopup(); BrowserAddonUI.removeAddon(a.id, "unifiedExtensions"); }, "ob-red");
    m.openPopup(anchor, "after_end", 0, 4);
  }

  // ---- Output's own History and Downloads pages, in place of Firefox's
  // Library window. They are privileged pages in the profile's chrome folder,
  // given a chrome:// address so they can read history and downloads.
  function registerPages() {
    // registerChrome hands back a handle that unregisters the pages when it is
    // garbage-collected, so it is kept on Services for the whole session.
    if (Services.obOutputPagesHandle) return;
    try {
      const dir = Services.dirsvc.get("UChrm", Ci.nsIFile);
      const manifest = dir.clone();
      manifest.append("chrome.manifest");
      Services.obOutputPagesHandle = Cc["@mozilla.org/addons/addon-manager-startup;1"]
        .getService(Ci.amIAddonManagerStartup)
        .registerChrome(Services.io.newFileURI(manifest),
          [["content", "outputbrowser", Services.io.newFileURI(dir).spec]]);
    } catch (e) { log("pages: " + e); }
  }
  registerPages();
  const PAGES = { history: "chrome://outputbrowser/content/history.html", downloads: "chrome://outputbrowser/content/downloads.html",
    settings: "chrome://outputbrowser/content/settings.html", profiles: "chrome://outputbrowser/content/profiles.html" };
  function openPage(name, part) {
    // Profiles live in Settings, as Profiles and sync.
    if (name === "profiles") return openPage("settings", "sync/profiles" + (part ? "/" + part : ""));
    const url = PAGES[name], want = url + (part ? "#" + part : "");
    const there = gBrowser.tabs.find(t => (t.linkedBrowser.currentURI?.spec || "").split("#")[0] === url);
    if (there) {
      gBrowser.selectedTab = there;
      if (part && there.linkedBrowser.currentURI.spec !== want) there.linkedBrowser.loadURI(Services.io.newURI(want),
        { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
      return;
    }
    gBrowser.selectedTab = gBrowser.addTrustedTab(want);
  }
  // Settings: Output's own page, in place of Firefox's. A request for one of
  // Firefox's whole panes opens the matching section, and a link to one part
  // of Firefox's page opens the section or page that holds that part in
  // Output. A part Output doesn't know still opens Firefox's own page there,
  // so nothing Firefox points to goes missing.
  try {
    const SECTIONS = { paneGeneral: "gen", general: "gen", paneHome: "out", home: "out", paneSearch: "srch", search: "srch",
      panePrivacy: "lock", privacy: "lock", paneSync: "sync", sync: "sync" };
    // Firefox's links to one part of its page, matched to where that part
    // lives in Output's Settings. Anything not listed opens Firefox's page.
    const DEEP = [[/logins|password|form-autofill|address-autofill|credit-card/i, "key"], [/sitedata|cookies/i, "lock/data"],
      [/trackingprotection|etp/i, "lock/exceptions"], [/permissions|notifications|location|camera|microphone|popups|autoplay/i, "perm"],
      [/fonts|colors|zoom/i, "look"], [/translat|language|spell/i, "lang"], [/applications|download|handlers/i, "dl"],
      [/performance/i, "perf"], [/drm|netsettings|connection|proxy|home|startup|tabs|browsing/i, "gen"],
      [/^(paneAi|ai)|smartwindow|chatbot|genai/i, "ai"], [/certificate|security|https|doh/i, "lock"],
      [/sync|account|profiles/i, "sync"], [/experimental|advanced/i, "adv"], [/search/i, "srch"]];
    const deepLink = pane => { for (const [re, part] of DEEP) if (re.test(pane)) return part; return null; };
    const firefoxPrefs = window.openPreferences;
    if (firefoxPrefs && !window.obFirefoxPreferences) {
      window.obFirefoxPreferences = firefoxPrefs;
      window.openPreferences = (pane, extra) => {
        const part = !pane ? "" : SECTIONS[pane] || deepLink(pane);
        if (part !== null) { openPage("settings", part); log("settings: Output's page" + (pane ? " (" + pane + " -> " + (part || "start") + ")" : "")); return; }
        log("settings: Firefox's page at " + pane);
        return firefoxPrefs(pane, extra);
      };
    }
    // Firefox's Help menu "More troubleshooting information" opens Output's
    // Help first; Firefox's own page is linked from there.
    if (window.openTroubleshootingPage && !window.obFirefoxTroubleshooting) {
      window.obFirefoxTroubleshooting = window.openTroubleshootingPage;
      window.openTroubleshootingPage = () => { openPage("settings", "help"); log("help: Output's page"); };
    }
  } catch (e) { log("settings: " + e); }
  // The address bar names our pages (History, Downloads) instead of showing
  // their internal address; tapping into the bar shows the address as usual.
  const PAGE_NAMES = { [PAGES.history]: "History", [PAGES.downloads]: "Downloads", [PAGES.settings]: "Settings", [PAGES.profiles]: "Profiles",
    [(window.obStartURL || "").replace(/start\.html$/, "saved.html")]: "Saved sites" };
  const pageName = () => PAGE_NAMES[(gBrowser.selectedBrowser?.currentURI?.spec || "").split(/[?#]/)[0]];
  function nameBar() {
    const name = pageName();
    if (!name || gURLBar.focused || gURLBar.valueIsTyped) return;
    if (gURLBar.value !== name) gURLBar.value = name;
  }
  const later = () => setTimeout(nameBar, 0);
  try {
    window.obPageNames = {
      onLocationChange: later,
      QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
    };
    gBrowser.addProgressListener(window.obPageNames);
    gBrowser.tabContainer.addEventListener("TabSelect", later);
    gURLBar.inputField.addEventListener("focus", () => { if (pageName()) gURLBar.setURI(); });
    gURLBar.inputField.addEventListener("blur", later);
    later();
  } catch (e) { log("page names: " + e); }
  // ⋯ keeps the same gap from whatever sits before it (the address, or an
  // extension pinned after it) as reload keeps from the address: measured,
  // because Firefox's own button padding differs with its density setting.
  function evenMenuGap(why) {
    try {
      const box = doc.getElementById("PanelUI-button");
      const dots = doc.querySelector("#PanelUI-menu-button > .toolbarbutton-badge-stack")?.getBoundingClientRect();
      const reload = doc.querySelector("#reload-button > .toolbarbutton-icon")?.getBoundingClientRect();
      const bar = doc.getElementById("urlbar-container")?.getBoundingClientRect();
      const before = [...(doc.getElementById("nav-bar-customization-target")?.children || [])]
        .map(e => e.getBoundingClientRect()).filter(r => r.width > 1 && r.right <= (dots?.left ?? 0) + 1)
        .reduce((a, r) => (!a || r.right > a.right ? r : a), null);
      if (!box || !dots?.width || !reload?.width || !bar?.width || !before) return;
      const want = Math.round(bar.left - reload.right), have = Math.round(dots.left - before.right);
      const now = parseFloat(box.style.marginInlineStart) || 0;
      const next = Math.max(0, now + want - have);
      if (next !== now) box.style.setProperty("margin-inline-start", next + "px", "important");
      log(`menu gap (${why}): reload to address ${want} px, before ⋯ ${have} px, ⋯ moved ${next} px`);
    } catch (e) { log("menu gap: " + e); }
  }
  setTimeout(() => evenMenuGap("window opened"), 1500);
  window.addEventListener("resize", () => setTimeout(() => evenMenuGap("resized"), 200));
  // A tap on the open pinned tab that is making sound mutes or unmutes it;
  // the tap that opens it only opens it.
  let tapWasOpen = null;
  gBrowser.tabContainer.addEventListener("pointerdown", ev => {
    const t = ev.target.closest?.(".tabbrowser-tab");
    tapWasOpen = t && t.selected ? t : null;
  }, true);
  gBrowser.tabContainer.addEventListener("click", ev => {
    const t = ev.target.closest?.(".tabbrowser-tab");
    if (ev.button !== 0 || !t || t !== tapWasOpen || !t.pinned || !(t.soundPlaying || t.muted)) return;
    if (ev.target.closest(".tab-audio-button")) return; // Firefox's own handling
    t.toggleMuteAudio();
    log("tab sound: " + (t.muted ? "muted" : "unmuted") + " by a tap on the open pinned tab");
  });
  // What a pin-sized tab making sound actually draws, for the log.
  gBrowser.tabContainer.addEventListener("TabAttrModified", ev => {
    const t = ev.target;
    if (!ev.detail?.changed?.some(a => ["soundplaying", "muted", "activemedia-blocked"].includes(a))) return;
    setTimeout(() => {
      try {
        const b = t.querySelector(".tab-audio-button"), r = b?.getBoundingClientRect();
        const inner = b?.shadowRoot?.querySelector("button");
        const cs = inner && getComputedStyle(inner);
        log(`tab sound: pinned ${t.pinned}, sound ${t.hasAttribute("soundplaying")}, muted ${t.hasAttribute("muted")}; ` +
          `button ${b ? getComputedStyle(b).display : "none"} ${r ? Math.round(r.width) + "x" + Math.round(r.height) : ""}, ` +
          `attrs [${b ? [...b.attributes].map(a => a.name).join(" ") : ""}], ` +
          `inner ${inner ? Math.round(inner.getBoundingClientRect().width) + "px " + cs.backgroundImage.slice(0, 90) + " size " + cs.backgroundSize + " fill " + cs.fill : "none"}; ` +
          `icon stack ${getComputedStyle(t.querySelector(".tab-icon-stack")).display}`);
      } catch (e) { log("tab sound: " + e); }
    }, 300);
  });
  // Ctrl+H, Ctrl+Shift+Y and anything else asking for the Library opens ours.
  try {
    const showOrg = PlacesCommandHook.showPlacesOrganizer.bind(PlacesCommandHook);
    PlacesCommandHook.showPlacesOrganizer = what => {
      const w = Array.isArray(what) ? what[0] : what;
      if (w === "History") return openPage("history");
      if (w === "Downloads") return openPage("downloads");
      // Manage bookmarks, and anything else asking for the bookmarks: Saved sites.
      if (window.obOpenOrganiser) return window.obOpenOrganiser();
      return showOrg(what);
    };
    DownloadsPanel.showDownloadsHistory = () => openPage("downloads");
    if (window.SidebarController) {
      const toggle = SidebarController.toggle.bind(SidebarController);
      SidebarController.toggle = (id, ...rest) => id === "viewHistorySidebar" ? openPage("history") : toggle(id, ...rest);
    }
  } catch (e) { log("library hooks: " + e); }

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
    parts.popout.hidden = !Services.prefs.getBoolPref("outputbrowser.tabs.popOut", true);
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

  function open(view) {
    if (!panel) build();
    if (panel.state === "open" || panel.state === "showing") { panel.hidePopup(); return; }
    fill();
    show(typeof view === "string" && views[view] ? view : "main");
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
  window.obSheet = { open, openPage };
  log("ready");
})();
