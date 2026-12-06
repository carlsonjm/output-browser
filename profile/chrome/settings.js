// Output's Settings page, in place of Firefox's settings page. Output's own
// options come first; every option Firefox's settings offer follows in the
// sections on the left, each bound to the same setting Firefox's page
// changes. Lists that Firefox keeps in boxes of its own (passwords, site
// permissions, certificates, file types and the rest) open as pages here
// (settings-pages.js). One quiet link under Advanced still opens Firefox's
// own page, for an option a Firefox update adds before Output has it.
"use strict";
(() => {
  const { el, button, icon, win, log, imp, size } = OB;
  const Ci = Components.interfaces, Cc = Components.classes;
  const prefs = Services.prefs;
  const main = document.getElementById("main"), q = document.getElementById("q");

  const I = {
    out: "M12 3a9 9 0 100 18 9 9 0 100-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
    gen: "M12 9a3 3 0 100 6 3 3 0 100-6M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1",
    look: "M12 3a9 9 0 000 18c1 0 2-1 2-2s-1-2 0-3h3a4 4 0 004-4c0-5-4-9-9-9M7.5 11.5h.01M10.5 7.5h.01M15 8h.01",
    srch: "M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-4-4",
    lock: "M5 11h14v10H5zM8 11V7a4 4 0 018 0v4",
    perm: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
    key: "M15 7a4 4 0 11-3.9 5H3v3h3v3h3v-3h2.1A4 4 0 0115 7",
    dl: "M12 4v11M7 10l5 5 5-5M5 20h14",
    lang: "M4 5h8M8 3v2M6 5c0 4 3 7 6 8M10 5c0 4-3 7-6 8M13 21l4-9 4 9M14.5 18h5",
    a11y: "M12 4a1 1 0 100 2 1 1 0 100-2M5 8l7 1 7-1M12 9v5l-3 6M12 14l3 6",
    perf: "M13 3L4 14h7l-1 7 9-11h-7z",
    ai: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
    sync: "M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5",
    adv: "M4 6h16M4 12h10M4 18h6",
    help: "M12 3a9 9 0 100 18 9 9 0 100-18M9.5 9a2.5 2.5 0 015 0c0 2-2.5 2-2.5 4M12 17h.01",
    chev: "M9 6l6 6-6 6", back: "M15 6l-6 6 6 6", out2: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
    plus: "M12 5v14M5 12h14",
    star: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z",
  };
  const svg = d => {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", d);
    s.append(p);
    return s;
  };

  // ---- Reading and writing settings.
  function get(name, def) {
    try {
      switch (prefs.getPrefType(name)) {
        case prefs.PREF_BOOL: return prefs.getBoolPref(name);
        case prefs.PREF_INT: return prefs.getIntPref(name);
        case prefs.PREF_STRING: return prefs.getStringPref(name);
      }
    } catch (e) {}
    return def;
  }
  function set(name, v) {
    if (v === null) { prefs.clearUserPref(name); log("settings: " + name + " back to default"); return; }
    if (typeof v === "boolean") prefs.setBoolPref(name, v);
    else if (typeof v === "number") prefs.setIntPref(name, v);
    else prefs.setStringPref(name, String(v));
    log("settings: " + name + " = " + v);
  }
  const has = name => prefs.getPrefType(name) !== prefs.PREF_INVALID;
  const locked = name => { try { return prefs.prefIsLocked(name); } catch (e) { return false; } };
  // A string setting's own value, or "" while it keeps Firefox's default.
  const own = name => prefs.prefHasUserValue(name) ? get(name, "") : "";

  // Opens Firefox's own settings page itself, at one of its panes. Only the
  // safety-net link under Advanced uses it.
  function firefox(pane) {
    const w = win();
    const url = "about:preferences" + (pane ? "#" + pane : "");
    w.switchToTabHavingURI(url, true, { ignoreFragment: "whenComparingAndReplace",
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
  }
  const openTab = url => win().switchToTabHavingURI(url, true,
    { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
  function restart(how) {
    const cancel = Cc["@mozilla.org/supports-PRBool;1"].createInstance(Ci.nsISupportsPRBool);
    Services.obs.notifyObservers(cancel, "quit-application-requested", "restart");
    if (cancel.data) return false;
    log("settings: restarting" + (how ? " (" + how + ")" : ""));
    if (how === "safe") Services.startup.restartInSafeMode(Ci.nsIAppStartup.eAttemptQuit);
    else Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit | Ci.nsIAppStartup.eRestart);
    return true;
  }

  // ---- Row builders. Each row: t (title), s (line under it), tag, and a
  // control: sw (switch), seg (choice of a few), pick (value with a list),
  // btn (a button), info (a value only), go (opens a page of its own), text
  // (a typed value), colour (one colour), accent (Output's highlight).
  // Any row may carry show: () => boolean, to appear only when it applies.
  const sw = (t, s, pref, def, more) => ({ t, s, kind: "sw", pref, def, ...more });
  const seg = (t, s, pref, def, opts, more) => ({ t, s, kind: "seg", pref, def, opts, ...more });
  const pick = (t, s, pref, def, opts, more) => ({ t, s, kind: "pick", pref, def, opts, ...more });
  const btn = (t, s, label, fn, more) => ({ t, s, kind: "btn", label, fn, ...more });
  const info = (t, s, value, more) => ({ t, s, kind: "info", value, ...more });
  const go = (t, s, page, more) => ({ t, s, kind: "go", page, ...more });
  const text = (t, s, pref, def, more) => ({ t, s, kind: "text", pref, def, ...more });
  const colour = (t, s, pref, def, more) => ({ t, s, kind: "colour", pref, def, ...more });

  // ---- Values that need more than a setting.
  async function shell() {
    for (const url of ["moz-src:///browser/components/shell/ShellService.sys.mjs", "resource:///modules/ShellService.sys.mjs"]) {
      try { const s = imp(url).ShellService; if (s) return s; } catch (e) {}
    }
    return null;
  }
  const searchReason = () => OB.search()?.CHANGE_REASON?.USER || Ci.nsISearchService?.CHANGE_REASON_USER || "user";
  const zoomName = "browser.content.full-zoom";
  const ZOOMS = [0.3, 0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.2, 1.33, 1.5, 1.7, 2, 2.4, 3];
  const zoomNow = () => new Promise(res => {
    let v = 1;
    try {
      Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2).getGlobal(zoomName, null, {
        handleResult: r => { v = r.value; }, handleCompletion: () => res(v || 1), handleError: () => res(1) });
    } catch (e) { res(1); }
  });
  function setZoom(v) {
    const cb = { handleCompletion() {} };
    if (v === 1) Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2).removeGlobal(zoomName, null, cb);
    else Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2).setGlobal(zoomName, v, null, cb);
    log("settings: default zoom " + Math.round(v * 100) + "%");
  }
  const syncState = () => { try { return imp("resource://services-sync/UIState.sys.mjs").UIState; } catch (e) { return null; } };
  function sync(fn, fallback) { try { const g = win().gSync; if (g?.[fn]) return g[fn](...[].slice.call(arguments, 2)); } catch (e) { log("sync: " + e); } }
  function buttonsSide() {
    try {
      const d = win().document, b = [...d.querySelectorAll(".titlebar-buttonbox-container")]
        .map(x => x.getBoundingClientRect()).find(r => r.width > 0);
      if (!b) return "Desktop's choice";
      return b.left + b.width / 2 < win().innerWidth / 2 ? "Left" : "Right";
    } catch (e) { return "Desktop's choice"; }
  }
  // Fonts installed on this computer, for one kind of type.
  const grp = get("font.language.group", "x-western");
  const fontPref = kind => "font.name." + kind + "." + grp;
  // The list is read once, ahead of the tap, and never waited on for long:
  // a slow or missing list still leaves the picker opening at once.
  const fontLists = {};
  const enumFonts = kind => fontLists[kind] ||= (async () => {
    const fe = Cc["@mozilla.org/gfx/fontenumerator;1"].getService(Ci.nsIFontEnumerator);
    const wait = (p, ms) => Promise.race([p, new Promise(res => setTimeout(() => res(null), ms))]);
    let l = await wait(fe.EnumerateFontsAsync(grp, kind), 4000);
    if (!l || !l.length) l = await wait(fe.EnumerateAllFontsAsync(), 4000);
    if (!l) { delete fontLists[kind]; return []; }
    return l;
  })().catch(e => { log("settings: fonts " + e); delete fontLists[kind]; return []; });
  async function fonts(kind) {
    const list = await enumFonts(kind);
    const def = prefs.getDefaultBranch("").getStringPref(fontPref(kind), "");
    return [["Default" + (def ? " (" + def + ")" : ""), ""], ...[...new Set(list)].map(f => [f, f])];
  }
  const fontRow = (t, kind) => (setTimeout(() => enumFonts(kind), 0), pick(t, "", null, "", [], {
    watch: [fontPref(kind)], options: () => fonts(kind), get: () => own(fontPref(kind)), inFont: kind,
    set: v => set(fontPref(kind), v || null) }));
  const SIZES = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 48, 56, 72].map(n => [String(n), n]);
  // Firefox's AI features: each is on (available) or off (blocked), set
  // through Firefox's own manager where this Firefox has one.
  function aiManager() { try { return imp("chrome://browser/content/preferences/OnDeviceModelManager.mjs").OnDeviceModelManager; } catch (e) { return null; } }
  function aiSet(feature, on) {
    const m = aiManager();
    try { if (m) { on ? m.makeAvailable(feature) : m.block(feature); return; } } catch (e) { log("settings: ai " + e); }
    set("browser.ai.control." + feature, on ? "available" : "blocked");
  }
  const aiOn = feature => {
    const v = get("browser.ai.control." + feature, "default");
    return v === "default" ? get("browser.ai.control.default", "available") !== "blocked" : v !== "blocked";
  };
  const aiRow = (t, s, feature) => sw(t, s, null, true, { watch: ["browser.ai.control." + feature, "browser.ai.control.default"],
    get: () => aiOn(feature), set: v => aiSet(feature, v), show: () => has("browser.ai.control." + feature) });
  const PROXY = () => get("network.proxy.type", 5);

  // ---- The sections. Groups list in two columns: [left groups, right groups].
  // A section with page: draws a page of its own (settings-pages.js).
  // This profile's Mozilla account and what it syncs, drawn on its card in
  // Profiles and sync.
  const SYNC_GROUPS = () => [
    ["Mozilla account", [
        { t: "Mozilla account", kind: "btn", s: "", syncRow: true },
        text("Device name", "How this computer shows on your other devices", "identity.fxaccounts.account.device.name", "", {
          tag: "New", show: () => { const U = syncState(); return !!U && U.get().status === U.STATUS_SIGNED_IN; },
          set: v => { try { imp("resource://gre/modules/FxAccounts.sys.mjs").getFxAccountsSingleton().device.setLocalName(v); } catch (e) { set("identity.fxaccounts.account.device.name", v); } } }),
        btn("Connect another device", "Opens Mozilla's page for linking a phone or computer", "Connect…", () => sync("openConnectAnotherDevice", null, "preferences"),
          { show: () => { const U = syncState(); return !!U && U.get().status === U.STATUS_SIGNED_IN; } })]],
    ["What syncs", [
        sw("Saved sites", "", "services.sync.engine.bookmarks", true),
        sw("History", "", "services.sync.engine.history", true),
        sw("Open tabs", "", "services.sync.engine.tabs", true),
        sw("Passwords", "", "services.sync.engine.passwords", true),
        sw("Addresses", "", "services.sync.engine.addresses", true),
        sw("Payment methods", "", "services.sync.engine.creditcards", true),
        sw("Extensions", "", "services.sync.engine.addons", true),
        sw("Settings", "", "services.sync.engine.prefs", true)]]];
  const S = [
    { id: "out", t: "Output", s: "What Output adds to Firefox. Everything here can be turned off.", cols: [[
      ["Address bar", [
        sw("Favorites before results", "Tapping the address shows this Space's favorites and shelves until you type", "outputbrowser.address.favorites", true)]],
      ["Tab row", [
        seg("Tab row", "Under the address, or folded until the tab button is tapped", "outputbrowser.tabs.shown", false, [["Shown", true], ["Folded", false]]),
        sw("Hide the tab row while scrolling", "Slides away as you read down a page, back when you scroll up", "outputbrowser.tabs.hideOnScroll", false),
        sw("Tab list button", "A ⌄ at the left of the row: every open tab, with search", "outputbrowser.tabs.listButton", true),
        sw("Tabs take their page's colour", "The open tab matches the top of its page", "outputbrowser.tabs.pageColour", true),
        sw("Loading ring", "A ring around a tab's icon while its page loads", "outputbrowser.tabs.loadRing", true)]],
    ], [
      ["Top row", [
        seg("Extensions beside the address", "The rest stay in the puzzle list", "outputbrowser.extensions.shown", 2, [["None", 0], ["1", 1], ["2", 2]]),
        info("Window buttons", "Follow the desktop's side", buttonsSide)]],
      ["Spaces", [
        sw("Space follows Workspace", "Each desktop Workspace opens its own Space", "outputbrowser.spaces.followWorkspace", true, { tag: "With Shuffle" })]],
      ["With Shuffle", [
        sw("Saved sites in Search", "Favorites and shelves appear in Shuffle Search", "outputbrowser.search.savedSites", true),
        sw("Pop out a tab as a card", "Pane button and dragging a tab out", "outputbrowser.tabs.popOut", true, {
          set: v => { set("outputbrowser.tabs.popOut", v); set("browser.tabs.allowTabDetach", v); } })]],
    ]] },

    { id: "gen", t: "General", s: "Firefox's everyday options.", cols: [[
      ["Start-up", [
        sw("Open previous windows and tabs", "", "browser.startup.page", 1, { on: 3, off: 1 }),
        seg("New tabs show", "New tabs and new windows. Output has no home button: a new tab is home.", null, "own", [["Output's page", "own"], ["Blank page", "blank"], ["An address", "url"]], {
          tag: "New", watch: ["outputbrowser.newtab.url"],
          get: () => { const h = get("outputbrowser.newtab.url", ""); return !h ? "own" : h === "about:blank" ? "blank" : "url"; },
          set: v => set("outputbrowser.newtab.url", v === "own" ? null : v === "blank" ? "about:blank" : "https://") }),
        text("New tab address", "The page every new tab opens", "outputbrowser.newtab.url", "", {
          show: () => { const h = get("outputbrowser.newtab.url", ""); return !!h && h !== "about:blank"; }, placeholder: "https://…" }),
        // Sets the default only when tapped; drawing the row only reads it.
        btn("Default browser", "Output opens your links", async () => { const s = await shell(); let d = false; try { d = s?.isDefaultBrowser(false, false); } catch (e) {} return d ? "Output is default" : "Make default"; }, async () => {
          const s = await shell(); if (!s) return;
          try { if (s.isDefaultBrowser(false, false)) return; } catch (e) {}
          try { s.setDefaultBrowser(false); } catch (e) { log("default: " + e); }
          setTimeout(draw, 800);
        }),
        btn("Import browser data", "Bookmarks, passwords and history from another browser", "Import…", () => {
          const w = win();
          try { (w.MigrationUtils || imp("resource:///modules/MigrationUtils.sys.mjs").MigrationUtils).showMigrationWizard(w, { tabModal: true, entrypoint: undefined }); }
          catch (e) { log("import: " + e); }
        })]],
      ["Tabs", [
        sw("Ctrl+Tab goes through tabs in recently used order", "", "browser.ctrlTab.sortByRecentlyUsed", false),
        sw("Open links in tabs instead of new windows", "", "browser.link.open_newwindow", 3, { on: 3, off: 2 }),
        sw("When you open a link, image or media in a new tab, switch to it", "", "browser.tabs.loadInBackground", true, { inv: true }),
        sw("Ask before closing multiple tabs", "", "browser.tabs.warnOnClose", false),
        sw("Ask before quitting with Ctrl+Q", "", "browser.warnOnQuitShortcut", true),
        sw("Show an image preview when you hover on a tab", "", "browser.tabs.hoverPreview.showThumbnails", true)]],
      ["Browsing", [
        sw("Use smooth scrolling", "", "general.smoothScroll", true),
        sw("Use autoscrolling", "", "general.autoScroll", false),
        sw("Recommend extensions as you browse", "", "browser.newtabpage.activity-stream.asrouter.userprefs.cfr.addons", true),
        sw("Recommend features as you browse", "", "browser.newtabpage.activity-stream.asrouter.userprefs.cfr.features", true)]],
    ], [
      ["Video and sound", [
        sw("Play protected video and music", "Netflix, Spotify and other services that need it. Firefox fetches the player from Google the first time.", "media.eme.enabled", true, {
          tag: "New", set: v => { set("media.eme.enabled", v); if (has("media.gmp-widevinecdm.enabled")) set("media.gmp-widevinecdm.enabled", v); } }),
        sw("Picture-in-picture video controls", "", "media.videocontrols.picture-in-picture.video-toggle.enabled", true),
        sw("Control media with keyboard, headset or virtual interface", "", "media.hardwaremediakeys.enabled", true)]],
      ["Network", [
        pick("Connection", "How Output reaches the internet. Work and school networks may need a proxy.", "network.proxy.type", 5,
          [["Use the system's settings", 5], ["No proxy", 0], ["Find the proxy automatically", 4], ["Set a proxy by hand", 1], ["Proxy settings from an address", 2]], { tag: "New" }),
        text("Proxy for web pages", "Host name or address", "network.proxy.http", "", { show: () => PROXY() === 1, placeholder: "proxy.example.com" }),
        text("Port", "", "network.proxy.http_port", 0, { show: () => PROXY() === 1, number: true, placeholder: "8080" }),
        sw("Use the same proxy for secure pages", "", "network.proxy.share_proxy_settings", false, { show: () => PROXY() === 1 }),
        text("SOCKS host", "", "network.proxy.socks", "", { show: () => PROXY() === 1, placeholder: "Leave empty for none" }),
        text("SOCKS port", "", "network.proxy.socks_port", 0, { show: () => PROXY() === 1, number: true, placeholder: "1080" }),
        seg("SOCKS version", "", "network.proxy.socks_version", 5, [["4", 4], ["5", 5]], { show: () => PROXY() === 1 }),
        sw("Look up addresses through the SOCKS proxy", "", "network.proxy.socks_remote_dns", false, { show: () => PROXY() === 1 }),
        text("Proxy settings address", "The PAC file your network gives you", "network.proxy.autoconfig_url", "", { show: () => PROXY() === 2, placeholder: "https://…/proxy.pac" }),
        text("Skip the proxy for", "Sites that connect directly, separated by commas", "network.proxy.no_proxies_on", "", { show: () => [1, 2, 4].includes(PROXY()), placeholder: "localhost, .example.com" }),
        sw("Don't ask to sign in when a password is saved", "", "signon.autologin.proxy", false, { show: () => PROXY() !== 0 && PROXY() !== 5 })]],
      ["Updates", [
        info("Firefox version", "Output follows your system's Firefox and updates with it", () => Services.appinfo.version)]],
    ]] },

    { id: "look", t: "Appearance", s: "How Output, Firefox's own pages and websites look.", cols: [[
      ["Output's look", [
        seg("Theme", "The frame, menus, and Firefox's own pages and boxes", "outputbrowser.look.theme", "dark",
          [["Dark", "dark"], ["Light", "light"], ["System", "system"]], { tag: "New" }),
        { t: "Highlight colour", s: "Selected items, switches and focus rings everywhere, Firefox's pages included. Pick a suggestion or any colour.",
          kind: "accent", pref: "outputbrowser.look.accent", def: "#f8f8ff", tag: "New" },
        seg("Toolbar size", "Touch gives every button more room", "browser.uidensity", 0, [["Compact", 1], ["Normal", 0], ["Touch", 2]], { tag: "New" })]],
      ["Websites", [
        seg("Sites' own dark or light look", "Many sites come in a dark and a light version: this picks which one they show you. Sites keep their own colours; your highlight colour is for Output and Firefox's pages.", "layout.css.prefers-color-scheme.content-override", 2,
          [["Follow theme", 2], ["Dark", 0], ["Light", 1]]),
        colour("Text", "Used when your own colours replace the page's", "browser.display.foreground_color", "#000000"),
        colour("Background", "", "browser.display.background_color", "#ffffff"),
        colour("Links", "", "browser.anchor_color", "#0000ee"),
        colour("Visited links", "", "browser.visited_color", "#551a8b"),
        sw("Use the system's colours", "In place of the four above", "browser.display.use_system_colors", false)]],
    ], [
      ["Text", [
        pick("Font size", "", "font.size.variable." + grp, 16, SIZES),
        seg("Main font", "Used where a page doesn't choose its own", "font.default." + grp, "serif", [["Serif", "serif"], ["Sans-serif", "sans-serif"]]),
        fontRow("Serif", "serif"),
        fontRow("Sans-serif", "sans-serif"),
        fontRow("Monospace", "monospace"),
        pick("Monospace size", "", "font.size.monospace." + grp, 13, SIZES),
        sw("Let pages choose their own fonts", "", "browser.display.use_document_fonts", 1, { on: 1, off: 0 })]],
      ["Zoom", [
        pick("Default zoom", "", null, 1, ZOOMS.map(z => [Math.round(z * 100) + "%", z]), { get: zoomNow, set: setZoom }),
        sw("Zoom text only", "Pictures keep their size", "browser.zoom.full", true, { inv: true }),
        go("Each site's zoom", "Sites you've zoomed in or out on", "zoom")]],
    ]] },

    { id: "srch", t: "Search and address bar", s: "Your search engine and what the address bar suggests.", cols: [[
      ["Search engine", [
        pick("Default search engine", "Used in the address bar and on the new tab page", null, "", [], {
          options: async () => (await OB.search().getVisibleEngines()).map(e => [e.name, e.name]),
          get: async () => (await OB.search().getDefault())?.name || "",
          set: async name => {
            const e = (await OB.search().getVisibleEngines()).find(x => x.name === name);
            if (e) await OB.search().setDefault(e, searchReason());
            log("settings: search engine " + name); draw();
          } }),
        pick("Default search engine in private windows", "", null, "", [], {
          show: () => get("browser.search.separatePrivateDefault.ui.enabled", false),
          options: async () => (await OB.search().getVisibleEngines()).map(e => [e.name, e.name]),
          get: async () => (await OB.search().getDefaultPrivate())?.name || "",
          set: async name => {
            const e = (await OB.search().getVisibleEngines()).find(x => x.name === name);
            if (e) await OB.search().setDefaultPrivate(e, searchReason());
            draw();
          } }),
        go("Search engines", "Add, remove and give keywords to engines", "engines")]],
      ["Search suggestions", [
        sw("Show search suggestions", "", "browser.search.suggest.enabled", true),
        sw("Show search suggestions in address bar results", "", "browser.urlbar.suggest.searches", true, { dep: "browser.search.suggest.enabled", depName: "Show search suggestions" }),
        sw("Show search suggestions ahead of browsing history", "", "browser.urlbar.showSearchSuggestionsFirst", true, { dep: "browser.search.suggest.enabled", depName: "Show search suggestions" }),
        sw("Show search suggestions in private windows", "", "browser.search.suggest.enabled.private", false, { dep: "browser.search.suggest.enabled", depName: "Show search suggestions" }),
        sw("Show recent searches", "", "browser.urlbar.suggest.recentsearches", true, { show: () => has("browser.urlbar.suggest.recentsearches") }),
        sw("Show trending searches", "", "browser.urlbar.suggest.trending", true, { show: () => has("browser.urlbar.suggest.trending") })]],
    ], [
      ["Address bar suggests", [
        sw("Browsing history", "", "browser.urlbar.suggest.history", true),
        sw("Saved sites", "", "browser.urlbar.suggest.bookmark", true),
        sw("Open tabs", "", "browser.urlbar.suggest.openpage", true),
        sw("Shortcuts", "", "browser.urlbar.suggest.topsites", true),
        sw("Search engines", "", "browser.urlbar.suggest.engines", true),
        sw("Quick actions", "", "browser.urlbar.suggest.quickactions", true),
        sw("Clipboard", "Offer a link you just copied", "browser.urlbar.suggest.clipboard", true, { show: () => has("browser.urlbar.suggest.clipboard") })]],
    ]] },

    { id: "lock", t: "Privacy and security", s: "Firefox's protections, unchanged.", cols: [[
      ["Tracking protection", [
        seg("Protection level", "Standard balances protection and pages that work", "browser.contentblocking.category", "standard", [["Standard", "standard"], ["Strict", "strict"], ["Custom", "custom"]]),
        sw("Block trackers", "", "privacy.trackingprotection.enabled", false, { show: () => get("browser.contentblocking.category", "standard") === "custom" }),
        pick("Cookies", "", "network.cookie.cookieBehavior", 5, [["Cross-site tracking cookies", 4], ["Cross-site cookies, isolated", 5], ["All cross-site cookies", 1], ["All cookies", 2], ["Unvisited sites' cookies", 3], ["None", 0]],
          { show: () => get("browser.contentblocking.category", "standard") === "custom" }),
        sw("Block cryptominers", "", "privacy.trackingprotection.cryptomining.enabled", true, { show: () => get("browser.contentblocking.category", "standard") === "custom" }),
        sw("Block fingerprinters", "", "privacy.trackingprotection.fingerprinting.enabled", true, { show: () => get("browser.contentblocking.category", "standard") === "custom" }),
        sw("Tell websites not to sell or share my data", "", "privacy.globalprivacycontrol.enabled", true),
        go("Exceptions", "Sites where protection is off", "exceptions")]],
      ["Cookies and site data", [
        go("Stored on this device", "", "data", { sub: async () => {
          const { SiteDataManager } = imp("resource:///modules/SiteDataManager.sys.mjs");
          await SiteDataManager.updateSites();
          return size(await SiteDataManager.getTotalUsage());
        } }),
        sw("Delete cookies and site data when Output closes", "", "privacy.sanitize.sanitizeOnShutdown", false, {
          set: v => { set("privacy.sanitize.sanitizeOnShutdown", v); set("privacy.clearOnShutdown_v2.cookiesAndStorage", v); } })]],
      ["History", [
        sw("Remember browsing and download history", "", "places.history.enabled", true),
        sw("Remember search and form history", "", "browser.formfill.enable", true),
        sw("Always use private browsing", "Takes effect when Output starts again", "browser.privatebrowsing.autostart", false),
        sw("Clear history when Output closes", "", "privacy.clearOnShutdown_v2.browsingHistoryAndDownloads", false, {
          set: v => { set("privacy.clearOnShutdown_v2.browsingHistoryAndDownloads", v); if (v) set("privacy.sanitize.sanitizeOnShutdown", true); } }),
        btn("Clear data", "Same as Clear data under ⋯", "Clear…", () => win().obSheet?.open("clear"))]],
    ], [
      ["Security", [
        sw("Block dangerous and deceptive content", "", "browser.safebrowsing.malware.enabled", true, {
          set: v => { set("browser.safebrowsing.malware.enabled", v); set("browser.safebrowsing.phishing.enabled", v); } }),
        sw("Block dangerous downloads", "", "browser.safebrowsing.downloads.enabled", true, { dep: "browser.safebrowsing.malware.enabled", depName: "Block dangerous and deceptive content" }),
        sw("Warn about unwanted and uncommon software", "", "browser.safebrowsing.downloads.remote.block_potentially_unwanted", true, {
          dep: "browser.safebrowsing.downloads.enabled", depName: "Block dangerous downloads",
          set: v => { set("browser.safebrowsing.downloads.remote.block_potentially_unwanted", v); set("browser.safebrowsing.downloads.remote.block_uncommon", v); } }),
        seg("HTTPS-only mode", "", null, "off", [["All windows", "all"], ["Private only", "pbm"], ["Off", "off"]], {
          watch: ["dom.security.https_only_mode", "dom.security.https_only_mode_pbm"],
          get: () => get("dom.security.https_only_mode", false) ? "all" : get("dom.security.https_only_mode_pbm", false) ? "pbm" : "off",
          set: v => { set("dom.security.https_only_mode", v === "all"); set("dom.security.https_only_mode_pbm", v === "pbm"); } }),
        pick("Secure DNS", "", "network.trr.mode", 0, [["Default", 0], ["Increased protection", 2], ["Max protection", 3], ["Off", 5]]),
        text("Secure DNS provider", "Leave empty for Firefox's choice", "network.trr.uri", "", { show: () => [2, 3].includes(get("network.trr.mode", 0)), placeholder: "https://…/dns-query" }),
        sw("Ask sites to confirm their certificates are still valid", "", "security.OCSP.enabled", 1, { on: 1, off: 0 }),
        go("Certificates", "Your certificates, authorities and exceptions", "certs")]],
      ["Data sent to Mozilla", [
        sw("Send crash reports automatically", "", "browser.crashReports.unsubmittedCheck.autoSubmit2", false),
        sw("Technical and interaction data", "How Firefox is used. The two below need it.", "datareporting.healthreport.uploadEnabled", true, { tag: "New" }),
        sw("Studies", "Firefox may try out features", "app.shield.optoutstudies.enabled", true, { dep: "datareporting.healthreport.uploadEnabled", depName: "Technical and interaction data" }),
        sw("Personalised extension recommendations", "", "browser.discovery.enabled", true, { dep: "datareporting.healthreport.uploadEnabled", depName: "Technical and interaction data" })]],
    ]] },

    { id: "perm", t: "Site permissions", s: "What sites may use, for all sites and for each one.", page: "permissions" },

    { id: "key", t: "Passwords and autofill", s: "Sign-ins, addresses and cards Firefox fills in.", cols: [[
      ["Passwords", [
        sw("Ask to save passwords", "", "signon.rememberSignons", true),
        sw("Fill in usernames and passwords automatically", "", "signon.autofillForms", true, { dep: "signon.rememberSignons", depName: "Ask to save passwords" }),
        sw("Suggest strong passwords", "", "signon.generation.enabled", true, { dep: "signon.rememberSignons", depName: "Ask to save passwords" }),
        sw("Alerts about passwords for breached websites", "", "signon.management.page.breach-alerts.enabled", true, { dep: "signon.rememberSignons", depName: "Ask to save passwords" }),
        go("Saved passwords", "", "logins", { sub: async () => { const n = (await Services.logins.getAllLogins()).length; return n + (n === 1 ? " sign-in" : " sign-ins"); } }),
        go("Primary password", "Protects saved passwords on this device", "primary", { sub: async () => {
          return Cc["@mozilla.org/security/internalkeytoken;1"].createInstance(Ci.nsIPKCS11Token).hasPassword ? "On: protects saved passwords on this device" : "Off";
        } })]],
    ], [
      ["Autofill", [
        sw("Save and fill addresses", "", "extensions.formautofill.addresses.enabled", true),
        go("Saved addresses", "", "addresses"),
        sw("Save and fill payment methods", "", "extensions.formautofill.creditCards.enabled", true),
        go("Saved cards", "", "cards")]],
    ]] },

    { id: "dl", t: "Downloads and files", s: "Where files go and what opens them.", cols: [[
      ["Downloads", [
        btn("Save files to", "", "Change…", () => {
          const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
          fp.init(window.browsingContext, "Save files to", Ci.nsIFilePicker.modeGetFolder);
          try { const d = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); d.initWithPath(get("browser.download.dir", "")); if (d.exists()) fp.displayDirectory = d; } catch (e) {}
          if (!fp.displayDirectory) { const d = OBS.startDir?.("DfltDwnld", "Home"); if (d) fp.displayDirectory = d; }
          fp.open(r => {
            if (r !== Ci.nsIFilePicker.returnOK || !fp.file) return;
            set("browser.download.folderList", 2); set("browser.download.dir", fp.file.path); draw();
          });
        }, { watch: ["browser.download.dir", "browser.download.folderList"], sub: async () => {
          const { Downloads } = imp("resource://gre/modules/Downloads.sys.mjs");
          return await Downloads.getPreferredDownloadsDirectory();
        } }),
        sw("Always ask where to save files", "", "browser.download.useDownloadDir", true, { inv: true }),
        btn("Your downloads", "Everything downloaded, with search", "Open", () => win().obSheet?.openPage("downloads"))]],
    ], [
      ["Files", [
        sw("Ask what to do with new kinds of files", "", "browser.download.always_ask_before_handling_new_types", false),
        sw("Open PDFs in Output", "", "pdfjs.disabled", false, { inv: true }),
        go("What opens each kind of file", "", "types")]],
    ]] },

    { id: "lang", t: "Languages and translation", s: "The language Output speaks, and the languages pages come in.", cols: [[
      ["Languages", [
        pick("Output's language", "Takes effect when Output starts again", null, "", [], {
          options: async () => {
            const tags = Services.locale.availableLocales;
            const dn = new Intl.DisplayNames([Services.locale.appLocaleAsBCP47], { type: "language" });
            return tags.map(t => [(() => { try { return dn.of(t); } catch (e) { return t; } })(), t]);
          },
          get: () => Services.locale.requestedLocales[0] || Services.locale.appLocaleAsBCP47,
          set: v => { Services.locale.requestedLocales = [v]; log("settings: language " + v); draw(); } }),
        sw("Use your system's settings for dates, times and numbers", "", "intl.regional_prefs.use_os_locales", false),
        go("Languages for pages", "In the order sites should offer them", "pagelangs", { sub: async () => {
          const dn = new Intl.DisplayNames([Services.locale.appLocaleAsBCP47], { type: "language" });
          return OBS.acceptLangs().map(t => { try { return dn.of(t); } catch (e) { return t; } }).join(", ");
        } }),
        sw("Check your spelling as you type", "", "layout.spellcheckDefault", 1, { on: 1, off: 0 }),
        btn("Spelling dictionaries", "More languages for spell check, from Mozilla's add-ons site", "Get more", () =>
          openTab(Services.urlFormatter.formatURLPref("browser.dictionaries.download.url")))]],
    ], [
      ["Translations", [
        sw("Offer to translate pages", "Translated on this computer, nothing is sent away", "browser.translations.automaticallyPopup", true, { tag: "New" }),
        go("Always translate", "Languages translated without asking", "alwaystr"),
        go("Never translate", "Languages and sites left as they are", "nevertr"),
        go("Downloaded languages", "For translating without a connection", "trlangs")]],
    ]] },

    { id: "a11y", t: "Accessibility", s: "Reading, colours and moving around without a mouse.", cols: [[
      ["Reading", [
        pick("Smallest text size", "Pages can't go below this", "font.minimum-size." + grp, 0, [["None", 0], ...SIZES]),
        sw("Always underline links", "", "layout.css.always_underline_links", false, { tag: "New" }),
        pick("Use your own colours over the page's", "Your colours are set under Appearance", "browser.display.document_color_use", 0,
          [["Only with high contrast", 0], ["Never", 1], ["Always", 2]]),
        sw("Prevent pages from reloading or moving on by themselves", "", "accessibility.blockautorefresh", false)]],
    ], [
      ["Moving around", [
        sw("Always use the cursor keys to move within pages", "Press F7 to switch", "accessibility.browsewithcaret", false),
        sw("Search for text when you start typing", "", "accessibility.typeaheadfind", false),
        seg("Reduce motion", "Fewer animations in Output and on pages that honour it", "ui.prefersReducedMotion", -1, [["System", -1], ["On", 1], ["Off", 0]], {
          get: () => prefs.prefHasUserValue("ui.prefersReducedMotion") ? get("ui.prefersReducedMotion", -1) : -1,
          set: v => set("ui.prefersReducedMotion", v === -1 ? null : v) }),
        sw("Scrollbars hide until you scroll", "", "widget.gtk.overlay-scrollbars.enabled", true, { show: () => has("widget.gtk.overlay-scrollbars.enabled") })]],
    ]] },

    { id: "perf", t: "Performance", s: "How Firefox uses this computer.", cols: [[
      ["Performance", [
        sw("Use recommended performance settings", "Chosen for this computer's hardware", "browser.preferences.defaultPerformanceSettings.enabled", true),
        sw("Use hardware acceleration when available", "", "layers.acceleration.disabled", false, { inv: true, depOff: "browser.preferences.defaultPerformanceSettings.enabled" }),
        pick("Content process limit", "More uses more memory", "dom.ipc.processCount", 8, [1, 2, 3, 4, 5, 6, 7, 8].map(n => [String(n), n]),
          { depOff: "browser.preferences.defaultPerformanceSettings.enabled" }),
        sw("Unload tabs when memory runs low", "Tabs you haven't looked at in a while reload when you come back", "browser.tabs.unloadOnLowMemory", true)]],
    ], []] },

    { id: "ai", t: "AI controls", s: "Firefox's AI features. Each one works on this computer unless it says otherwise.", cols: [[
      ["All of Firefox's AI features", [
        sw("Allow AI features", "Off blocks every feature below and removes their downloaded models", null, true, { tag: "New",
          watch: ["browser.ai.control.default"],
          get: () => get("browser.ai.control.default", "available") !== "blocked",
          set: v => {
            const m = aiManager();
            if (m) for (const f of Object.values(m.features || {})) { try { v ? m.makeAvailable(f) : m.block(f); } catch (e) {} }
            set("browser.ai.control.default", v ? "available" : "blocked");
            set("extensions.ml.enabled", v);
          },
          show: () => has("browser.ai.control.default") }),
        sw("Allow AI features", "Firefox's machine learning engine", "browser.ml.enable", true, { show: () => !has("browser.ai.control.default") })]],
      ["On this computer", [
        aiRow("Translations", "Pages translated on this computer", "translations"),
        aiRow("Image descriptions in PDFs", "Alt text written on this computer", "pdfjsAltText"),
        aiRow("Suggest tab group names", "", "smartTabGroups"),
        aiRow("Link previews", "A summary when you hold a link", "linkPreviewKeyPoints"),
        aiRow("Speech recognition", "", "speechRecognition")]],
    ], [
      ["Using an online service", [
        // Off until Output has a place for them: both live in Firefox's
        // sidebar, which isn't part of Output.
        info("AI chatbot", "Not in Output yet: it lives in Firefox's sidebar, which Output doesn't use", "Off"),
        info("Smart window", "Not in Output yet, for the same reason", "Off"),
        aiRow("Generated widgets", "", "generatedWidgets"),
        sw("Link previews", "", "browser.ml.linkPreview.enabled", false, { show: () => !has("browser.ai.control.linkPreviewKeyPoints") && has("browser.ml.linkPreview.enabled") })]],
      ["Models on this computer", [
        go("Downloaded models", "For translation and descriptions", "models")]],
    ]] },

    // Each profile carries its own Mozilla account and what it syncs, so this
    // section is the list of profiles, and this profile's card holds its
    // account and sync choices (settings-pages.js, "profiles").
    { id: "sync", t: "Profiles and sync", s: "Each profile has its own sign-ins, history, saved sites and Mozilla account.", page: "profiles" },

    { id: "adv", t: "Advanced", s: "Every setting by name, and Firefox's own settings page.", cols: [[
      ["Every setting", [
        go("Advanced preferences", "Every setting Firefox has, by name. Change with care.", "config")]],
    ], [
      ["Firefox's own page", [
        btn("Firefox's full settings", "A safety net: a new Firefox option appears there before it appears here", "Open", () => firefox(""))]],
    ]] },

    { id: "help", t: "Help", s: "Fix common problems, and the details to include if you report one.", page: "help" },
  ];

  // ---- Drawing.
  const watched = new Set();
  const sub = row => row.querySelector(".tx span");
  function control(r, row) {
    const name = r.pref;
    const value = () => r.get ? r.get() : get(name, r.def);
    const write = v => r.set ? r.set(v) : set(name, v);
    if (name) watched.add(name);
    (r.watch || []).forEach(p => watched.add(p));
    if (r.dep) watched.add(r.dep);
    if (r.depOff) watched.add(r.depOff);
    // A row that depends on another sits under it and reads as off, never
    // as on, while that one is off.
    const parentOff = (r.dep && !get(r.dep, true)) || (r.depOff && get(r.depOff, false));
    const off = (name && locked(name)) || parentOff;
    if (off) row.setAttribute("disabled", "");
    if (r.dep || r.depOff) row.classList.add("child");
    if (parentOff && !(name && locked(name))) { sub(row).textContent = "Off while " + (r.depName || "the setting above") + " is off"; sub(row).hidden = false; }
    if (name && locked(name)) sub(row).textContent = "Set by this computer's administrator";
    const c = el("div", "ctl");
    switch (r.kind) {
      case "sw": {
        const isOn = v => r.on !== undefined ? v === r.on : r.inv ? !v : !!v;
        const b = button("sw", [], () => {
          if (off) return;
          const now = isOn(value());
          write(r.on !== undefined ? (now ? r.off : r.on) : r.inv ? now : !now);
          draw();
        });
        b.toggleAttribute("on", !parentOff && isOn(value()));
        c.append(b);
        break;
      }
      case "seg": {
        const s = el("div", "seg");
        const v = value();
        for (const [label, val] of r.opts) {
          const b = button("", label, () => { if (!off) { write(val); draw(); } });
          b.toggleAttribute("on", v === val);
          s.append(b);
        }
        c.append(s);
        break;
      }
      case "pick": {
        const b = button("val", ["…", svg(I.chev)], async ev => {
          if (off) return;
          const opts = r.options ? await r.options() : r.opts, now = await value();
          const at = choose(b, opts, now, v => { write(v); setTimeout(draw, 50); }, r.inFont);
          log("settings: " + r.t + " list open, " + opts.length + " choices, at " + at);
        });
        Promise.resolve(value()).then(async v => {
          const opts = r.options ? await r.options() : r.opts;
          const hit = opts.find(o => o[1] === v);
          b.firstChild.textContent = hit ? hit[0] : String(v);
        }).catch(e => log("settings: " + e));
        c.append(b);
        break;
      }
      case "btn": {
        if (r.syncRow) { syncRow(row, c); break; }
        const b = button("btn", typeof r.label === "string" ? r.label : "…", () => { if (!off) r.fn(); });
        if (typeof r.label === "function") r.label().then(t => { b.textContent = t; }).catch(() => {});
        c.append(b);
        break;
      }
      case "info": {
        c.append(el("div", "val info", typeof r.value === "function" ? r.value() : r.value));
        break;
      }
      case "go": {
        row.classList.add("link");
        c.append(svg(I.chev));
        row.addEventListener("click", () => { if (!off) open(r.page); });
        break;
      }
      case "text": {
        const i = el("input", "field");
        const v = value();
        i.value = r.number ? (v ? String(v) : "") : (v || "");
        if (r.placeholder) i.placeholder = r.placeholder;
        if (r.number) i.inputMode = "numeric";
        i.disabled = !!off;
        i.addEventListener("change", () => {
          const t = i.value.trim();
          if (r.number) { const n = parseInt(t, 10); write(Number.isFinite(n) ? n : 0); }
          else write(t);
        });
        i.addEventListener("keydown", e => { if (e.key === "Enter") i.blur(); });
        c.append(i);
        break;
      }
      case "colour": {
        const b = button("dot", [], () => { if (!off) OBS.picker(row, value(), v => { write(v); draw(); }); });
        b.style.background = value();
        b.setAttribute("aria-label", r.t);
        c.append(b);
        break;
      }
      case "accent": {
        const now = String(value()).toLowerCase();
        const d = el("div", "dots");
        let known = false;
        for (const [label, hex] of OBS.ACCENTS) {
          const b = button("dot", [], () => { write(hex); draw(); });
          // Ghost is the look's own ink, so its dot follows the look.
          b.style.background = hex === "#f8f8ff" ? "var(--k-f8f8ff)" : hex;
          b.setAttribute("aria-label", label);
          b.title = label;
          if (hex === now) { b.setAttribute("on", ""); known = true; }
          d.append(b);
        }
        const any = button("dot any", [svg(I.plus)], () => OBS.picker(row, now, v => { write(v); draw(); }));
        any.setAttribute("aria-label", "Any colour");
        any.title = "Any colour";
        if (!known) { any.setAttribute("on", ""); any.style.setProperty("--mine", now); any.classList.add("mine"); }
        d.append(any);
        c.append(d);
        break;
      }
    }
    if (r.sub) r.sub().then(t => { if (t) { sub(row).textContent = t; sub(row).hidden = false; } }).catch(e => log("settings: " + e));
    return c;
  }
  // The Mozilla account row: who is signed in, with Sync now and Sign out,
  // or Sign in.
  function syncRow(row, c) {
    const UI = syncState(), st = UI?.get() || {};
    const tx = row.querySelector(".tx");
    const signedIn = UI && st.status === UI.STATUS_SIGNED_IN;
    if (signedIn) {
      tx.firstChild.textContent = st.displayName || st.email || "Mozilla account";
      const t = st.lastSync?.getTime?.(), d = t && OB.day(t);
      const when = t ? "Synced " + (/^(Today|Yesterday)$/.test(d) ? d.toLowerCase() : "on " + d) + " at " + OB.time(t) : "Not synced yet";
      tx.lastChild.textContent = (st.displayName && st.email ? st.email + " · " : "") + (st.syncing ? "Syncing…" : when);
      c.append(el("div", "seg"));
      c.firstChild.append(
        button("btn", "Sync now", () => sync("doSync")),
        button("btn", "Manage", () => sync("openFxAManagePage", null, "preferences")),
        button("btn", "Sign out", () => sync("disconnect", null, { confirm: true })));
    } else {
      tx.firstChild.textContent = "Mozilla account";
      tx.lastChild.textContent = UI && st.status === UI.STATUS_LOGIN_FAILED ? "Sign in again to keep syncing"
        : UI && st.status === UI.STATUS_NOT_VERIFIED ? "Check your email to finish signing in"
        : "Not signed in: sign in to sync saved sites, passwords and tabs";
      c.append(button("btn w", "Sign in", () => sync("openFxAEmailFirstPage", null, "preferences")));
    }
  }
  // A short list under a value, to choose another.
  // inFont: the list is of fonts, and each name is drawn in its own font (a
  // font with no letters of its own, such as a symbol font, falls back to
  // that kind's ordinary type, so its name stays readable).
  function choose(anchor, opts, now, write, inFont) {
    OB.closeMenu();
    const r = anchor.getBoundingClientRect();
    const m = OB.menu(r.right - 220, r.bottom + 4, opts.map(([label, val]) => ["x", label, () => write(val)]));
    m.querySelectorAll("button").forEach((b, i) => {
      b.querySelector("svg")?.remove();
      if (opts[i][1] === now) b.classList.add("on");
      if (inFont && opts[i][1]) { b.style.fontFamily = JSON.stringify(opts[i][1]) + ", " + inFont; b.style.fontSize = "15px"; }
    });
    const on = m.querySelector(".on");
    if (on) m.scrollTop = on.offsetTop - m.clientHeight / 2;
    const mr = m.getBoundingClientRect();
    return Math.round(mr.left) + "," + Math.round(mr.top) + " " + Math.round(mr.width) + "x" + Math.round(mr.height) + " in " + innerWidth + "x" + innerHeight;
  }
  function rowEl(r) {
    const row = el("div", "row");
    const tx = el("div", "tx");
    const b = el("b", null, r.t);
    if (r.tag) b.append(el("em", "tag" + (r.tag === "New" ? " new" : ""), r.tag));
    tx.append(b, el("span", null, r.s || ""));
    if (!r.s) tx.lastChild.hidden = true;
    row.append(tx);
    try { row.append(control(r, row)); } catch (e) { log("settings: row " + r.t + ": " + e); }
    if (r.syncRow || (r.pref && locked(r.pref))) tx.lastChild.hidden = false;
    return row;
  }
  const visible = r => { try { return !r.show || r.show(); } catch (e) { return false; } };
  function groupEl(h, rows) {
    const shown = rows.filter(visible);
    if (!shown.length) return el("div");
    const f = el("div");
    if (h) f.append(el("h3", null, h));
    const l = el("div", "list");
    shown.forEach(r => l.append(r.el ? r.el : rowEl(r)));
    f.append(l);
    return f;
  }

  const nav = document.getElementById("sections");
  // The address: #section, or #section/page for a page of its own.
  // A section that is a page of its own (#sync) is also reached as
  // #sync/profiles: both draw that page, with no Back to itself.
  const where = () => {
    const [s, p] = location.hash.slice(1).split("/");
    const sec = S.find(x => x.id === s) || S[0];
    return { sec, page: p && p !== sec.page ? p : "" };
  };
  function open(page) {
    const sec = S.find(x => x.id === OBS.pages[page]?.sec) || where().sec;
    q.value = "";
    location.hash = sec.id + "/" + page;
    scrollTo(0, 0);
  }
  function drawNav() {
    nav.textContent = "";
    const now = where().sec;
    for (const sec of S) {
      const b = button("nv", [svg(I[sec.id]), sec.t], () => {
        q.value = "";
        history.replaceState(null, "", "#" + sec.id);
        draw(); scrollTo(0, 0);
      });
      b.toggleAttribute("on", !q.value.trim() && sec === now);
      nav.append(b);
    }
  }
  let drawing = 0;
  async function draw() {
    const n = ++drawing, y = scrollY;
    watched.clear();
    drawNav();
    const text = q.value.trim().toLowerCase();
    const out = document.createDocumentFragment();
    if (text) {
      out.append(el("h2", "t", "Results"));
      let found = 0;
      const cols = el("div", "cols"), L = el("div"), R = el("div");
      cols.append(L, R);
      for (const sec of S) {
        const hay = [sec.t, sec.s].join(" ").toLowerCase();
        if (sec.page && hay.includes(text)) { (found++ % 2 ? R : L).append(groupEl(sec.t, [go(sec.t, sec.s, "", { el: secLink(sec) })])); continue; }
        for (const col of sec.cols || []) for (const [h, rows] of col) {
          const hits = rows.filter(r => visible(r) && [r.t, r.s, h, sec.t].join(" ").toLowerCase().includes(text));
          if (!hits.length) continue;
          (found++ % 2 ? R : L).append(groupEl(sec.t + " · " + h, hits));
        }
      }
      for (const [id, p] of Object.entries(OBS.pages)) {
        if (!p.t || !(p.t + " " + (p.s || "")).toLowerCase().includes(text) || !p.sec) continue;
        const sec = S.find(x => x.id === p.sec);
        const row = rowEl(go(p.t, sec.t, id));
        row.addEventListener("click", () => { location.hash = sec.id + "/" + id; q.value = ""; }, true);
        (found++ % 2 ? R : L).append(groupEl("", [{ el: row }]));
      }
      out.append(found ? cols : el("div", "none", "Nothing in Output's settings matches."));
      if (!found) out.append(button("full", [svg(I.out2), "Look in Firefox's full settings"], () => firefox("search-results")));
    } else {
      const { sec, page } = where();
      const pg = page ? OBS.pages[page] : sec.page ? OBS.pages[sec.page] : null;
      if (pg) {
        if (page) out.append(button("back", [svg(I.back), sec.t], () => { history.replaceState(null, "", "#" + sec.id); draw(); scrollTo(0, 0); }));
        out.append(el("h2", "t", pg.t || sec.t), el("p", "sub", pg.s || sec.s));
        const body = el("div", "pg");
        out.append(body);
        try { await pg.draw(body, { sec, redraw: draw }); }
        catch (e) {
          // A page that fails still leaves a way out: back to where it came
          // from, and the sidebar stays.
          log("settings: page " + (page || sec.page) + ": " + e);
          body.textContent = "";
          const f = el("div", "none", "This page couldn't load (" + e.message + ").");
          f.append(el("br"), button("btn", [page ? "Back to " + sec.t : "Start this page again"], () => {
            try { pg.reset?.(); } catch (x) {}
            if (page) history.replaceState(null, "", "#" + sec.id);
            draw(); scrollTo(0, 0);
          }));
          body.append(f);
        }
      } else {
        out.append(el("h2", "t", sec.t), el("p", "sub", sec.s));
        const cols = el("div", "cols");
        for (const col of sec.cols) {
          const c = el("div");
          for (const [h, rows] of col) c.append(groupEl(h, rows));
          cols.append(c);
        }
        out.append(cols);
      }
    }
    if (n !== drawing) return;
    main.textContent = "";
    main.append(out);
    scrollTo(0, y);
  }
  function secLink(sec) {
    const row = rowEl(go(sec.t, sec.s, ""));
    row.addEventListener("click", e => { e.stopImmediatePropagation(); q.value = ""; location.hash = sec.id; }, true);
    return row;
  }

  // Shared with the pages of their own (settings-pages.js).
  window.OBS = Object.assign(window.OBS || {}, {
    get, set, has, own, locked, firefox, openTab, restart, svg, I, rowEl, groupEl, draw, sw, seg, pick, btn, info, go, text, colour, S, SYNC_GROUPS,
    acceptLangs: () => {
      let v = "";
      try { v = prefs.getComplexValue("intl.accept_languages", Ci.nsIPrefLocalizedString).data; } catch (e) { v = get("intl.accept_languages", ""); }
      return v.split(",").map(x => x.trim()).filter(Boolean);
    },
  });
  OBS.pages = OBS.pages || {};

  // Redrawn when any setting shown changes, here or anywhere else.
  let soon = 0;
  // A redraw waits while a list is open or a step is asking first, so the
  // page doesn't change under either.
  const busy = () => !!document.querySelector(".menu, .veil, .picker");
  const redraw = () => { clearTimeout(soon); soon = setTimeout(() => busy() ? redraw() : draw(), busy() ? 400 : 60); };
  const obs = { observe: (s, topic, name) => { if (topic !== "nsPref:changed" || watched.has(name)) redraw(); } };
  prefs.addObserver("", obs);
  Services.obs.addObserver(obs, "sync-ui-state:update");
  addEventListener("unload", () => { prefs.removeObserver("", obs); Services.obs.removeObserver(obs, "sync-ui-state:update"); });
  addEventListener("hashchange", () => draw());
  document.getElementById("search").prepend(icon("search"));
  q.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(draw, 120); });
  addEventListener("focus", () => { if (!document.querySelector(".pg input:focus, .picker, .menu, .veil")) redraw(); });
  addEventListener("DOMContentLoaded", () => { draw(); log("settings page open: " + where().sec.t + (where().page ? " / " + where().page : "")); });
})();
