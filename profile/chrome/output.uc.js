// Output Browser on Firefox: the frame from the approved mock-up, built from
// Firefox's own parts. Runs in each browser window (loaded by config.js).
//
// The row: back, forward, reload, the address with extensions at its right
// end, the star, the tab button with its count, the menu, and the window
// buttons. The tab strip folds down under the row when the tab button is
// pressed. The page sits in a rounded box on the window's own frame.
(function () {
  "use strict";
  if (window.__outputBrowserLoaded) return;
  window.__outputBrowserLoaded = true;
  const doc = document;
  const log = m => console.log("[output-browser] " + m);

  // Our start page: start.html next to this file.
  const chromeDir = Services.dirsvc.get("UChrm", Ci.nsIFile);
  const startFile = chromeDir.clone();
  startFile.append("start.html");
  const START = Services.io.newFileURI(startFile).spec;
  // Saved sites (saved.html) and the new tab page, Output's own privileged
  // page (newtab.html), which reads saved sites, history and search engines
  // directly. start.html stays the address requests from outside arrive at;
  // opened plainly (the home page), it shows the new tab page.
  const SAVED = START.replace(/start\.html$/, "saved.html");
  const NEWTAB = "chrome://outputbrowser/content/newtab.html";
  window.obStartURL = START;
  try {
    if (!Services.obOutputPagesHandle) {
      const manifest = chromeDir.clone();
      manifest.append("chrome.manifest");
      Services.obOutputPagesHandle = Cc["@mozilla.org/addons/addon-manager-startup;1"]
        .getService(Ci.amIAddonManagerStartup)
        .registerChrome(Services.io.newFileURI(manifest), [["content", "outputbrowser", Services.io.newFileURI(chromeDir).spec]]);
    }
  } catch (e) { console.log("[output-browser] pages: " + e); }
  const isStart = spec => spec === NEWTAB || spec.startsWith(NEWTAB + "#") || spec.startsWith(START);
  // The home page Firefox is given (any of Output's profiles' start.html).
  const plainStart = spec => spec === START || /^file:\/\/.*\/chrome\/start\.html$/.test(spec);

  function onReady(fn) {
    if (window.gBrowserInit && gBrowserInit.delayedStartupFinished) { fn(); return; }
    const o = (subject) => {
      if (subject !== window) return;
      Services.obs.removeObserver(o, "browser-delayed-startup-finished");
      fn();
    };
    Services.obs.addObserver(o, "browser-delayed-startup-finished");
  }

  // ---- the row
  function buildRow() {
    const nav = doc.getElementById("nav-bar");
    const target = doc.getElementById("nav-bar-customization-target");
    if (!nav || !target) { log("no nav-bar"); return; }

    // The row keeps back, forward, reload, the address and up to two shown
    // extensions after it, and nothing else Firefox put there. Extensions
    // shown in the tab strip (where they used to live) come back up here.
    try {
      const isExt = id => id.endsWith("-browser-action");
      for (const id of CustomizableUI.getWidgetIdsInArea("TabsToolbar").filter(isExt))
        CustomizableUI.addWidgetToArea(id, "nav-bar");
      const want = ["back-button", "forward-button", "stop-reload-button", "urlbar-container"];
      for (const id of CustomizableUI.getWidgetIdsInArea("nav-bar")) {
        if (want.includes(id) || isExt(id) || id === "unified-extensions-button") continue;
        try { CustomizableUI.removeWidgetFromArea(id); } catch (e) {}
      }
      want.forEach((id, i) => {
        try {
          const p = CustomizableUI.getPlacementOfWidget(id);
          if (!p || p.area !== "nav-bar") CustomizableUI.addWidgetToArea(id, "nav-bar", i);
          else if (p.position !== i) CustomizableUI.moveWidgetWithinArea(id, i);
        } catch (e) { log("place " + id + ": " + e); }
      });
    } catch (e) { log("placements: " + e); }
    capExtensions();
    placePuzzle();

    const menu = doc.getElementById("PanelUI-button");

    // The star moves out of the address, to after it, as in the mock-up.
    // Firefox may add it to the address a moment later, so look again.
    const moveStar = (tries) => {
      const btn = doc.getElementById("star-button");
      const star = doc.getElementById("star-button-box") || btn?.parentNode;
      if (star && star.parentNode !== nav) {
        star.classList.add("ob-star");
        star.removeAttribute("hidden");
        nav.insertBefore(star, menu);
        log("star moved");
      } else if (!star && tries > 0) {
        setTimeout(() => moveStar(tries - 1), 500);
      } else if (!star) {
        log("no star found");
      }
    };
    moveStar(10);

    // New tabs come from the + after the last tab (and Ctrl+T); the address
    // has no + of its own.
    doc.getElementById("ob-newtab")?.remove();

    // The tab button: the logo, at the left end of the row.
    if (!doc.getElementById("ob-tabs")) {
      const b = doc.createXULElement("toolbarbutton");
      b.id = "ob-tabs";
      b.className = "toolbarbutton-1 chromeclass-toolbar-additional";
      b.setAttribute("tooltiptext", "Tabs");
      // The Output mark, which is also the count and the single card: one
      // drawing whose parts move (on a 20 grid at 22 px). At rest, the grey
      // card behind and the lighter card in front with the O where they
      // overlap. With the strip out, the cards close up to half their offset,
      // the front card lights to white and the O becomes the count. In a
      // pulled-out tab's window, the grey card slides fully under and goes,
      // and the white card sits centred.
      const MARK = '<defs><clipPath id="ob-cut"><path clip-rule="evenodd" d="M-2 -2 H22 V22 H-2 Z M11.315 8.685 A1.859 2.406 -45 1 1 8.685 11.315 A1.859 2.406 -45 1 1 11.315 8.685 Z"/></clipPath></defs>' +
        '<rect class="ob-back" x="1.25" y="6.5" width="12.25" height="10.5" rx="2.625" fill="currentColor" clip-path="url(#ob-cut)"/>' +
        '<rect class="ob-front" x="6.5" y="3" width="12.25" height="10.5" rx="2.625" fill="currentColor"/>' +
        '<path class="ob-o" fill="currentColor" fill-rule="evenodd" d="M6.5 6.5 H10 A3.5 3.5 0 0 1 13.5 10 V13.5 H10 A3.5 3.5 0 0 1 6.5 10 Z M11.315 8.685 A1.859 2.406 -45 1 1 8.685 11.315 A1.859 2.406 -45 1 1 11.315 8.685 Z"/>' +
        '<text id="ob-count" x="11.3125" y="9.125" text-anchor="middle" dominant-baseline="central">1</text>';
      const wrap = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
      wrap.className = "ob-ico";
      const svg = new DOMParser().parseFromString(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">' + MARK + "</svg>", "image/svg+xml").documentElement;
      svg.setAttribute("class", "ob-mark");
      wrap.append(doc.importNode(svg, true));
      b.append(wrap);
      // The disc behind the button shows only while the pointer is over it, and
      // goes once it's pressed: the icon itself shows which state it's in. It
      // comes back when the mouse next arrives over the button.
      b.addEventListener("command", () => b.setAttribute("ob-tapped", "true"));
      b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") b.removeAttribute("ob-tapped"); });
      b.addEventListener("command", () => {
        if (b.hasAttribute("ob-single")) { if (b.obCarried) { b.obCarried = false; return; } mergeBack(); return; }
        setFolded(!folded()); log("tab button: strip " + (folded() ? "out" : "in"));
      });
      // In a pulled-out tab's window, its one card is that tab: pulled by the
      // mouse, the window itself is carried as by its bar, with the placement
      // map; a tap still merges it back.
      let press = null;
      b.addEventListener("pointerdown", e => {
        press = e.pointerType === "mouse" && e.button === 0 && b.hasAttribute("ob-single")
          ? { x: e.screenX, y: e.screenY, id: e.pointerId } : null;
      });
      window.addEventListener("pointermove", e => {
        if (!press || e.pointerId !== press.id || Math.hypot(e.screenX - press.x, e.screenY - press.y) < 12) return;
        press = null; b.obCarried = true;
        log("mouse: the window's one card pulled, so the window itself is carried");
        window.obCarryWhole?.({ x: e.clientX, y: e.clientY });
      }, true);
      for (const ev of ["pointerup", "pointercancel"])
        window.addEventListener(ev, e => {
          if (press && e.pointerId === press.id) press = null;
          // The tap after a carry is not a tap.
          if (b.obCarried) setTimeout(() => { b.obCarried = false; }, 400);
        }, true);
      nav.insertBefore(b, nav.firstChild);
    }

    // The window buttons go at the end of the row (or the start, if the
    // desktop puts them on the left; see userChrome.css).
    let box = nav.querySelector(":scope > .titlebar-buttonbox-container");
    if (!box) {
      box = doc.querySelector("#TabsToolbar .titlebar-buttonbox-container");
      if (box) nav.appendChild(box);
    }
    if (box) box.classList.add("ob-wins");
    // Firefox hands a pop-up window (a sign-in or verification page) back to
    // the desktop's own frame. Ours keeps the same row and window buttons as
    // every other Output window.
    try {
      if (!CustomTitlebar.obKeepsPopups) {
        const allowedBy = CustomTitlebar.allowedBy.bind(CustomTitlebar);
        CustomTitlebar.allowedBy = (condition, allow) => allowedBy(condition, condition === "non-popup" ? true : allow);
        CustomTitlebar.obKeepsPopups = true;
        CustomTitlebar.allowedBy("non-popup", true);
      }
      if (!window.toolbar.visible) log("pop-up window: Output's own frame (" + CustomTitlebar.enabled + ")");
    } catch (e) { log("pop-up frame: " + e); }
    log("row ready");
  }

  // At most two extensions show in the top row, after the address; any more
  // go back into the extensions list, where they stay one tap away.
  // How many is a setting (none, one or two).
  const shownMost = () => Math.max(0, Math.min(2, Services.prefs.getIntPref("outputbrowser.extensions.shown", 2)));
  function capExtensions() {
    const MAX_SHOWN = shownMost();
    const ids = CustomizableUI.getWidgetIdsInArea("nav-bar").filter(id => id.endsWith("-browser-action"));
    const area = CustomizableUI.AREA_ADDONS || "unified-extensions-area";
    for (const id of ids.slice(MAX_SHOWN)) {
      try { CustomizableUI.addWidgetToArea(id, area); log("extensions: " + id + " back in the list (" + MAX_SHOWN + " shown at most)"); }
      catch (e) { log("extensions: cap " + id + ": " + e); }
    }
    // They sit right after the address, before the menu.
    const after = CustomizableUI.getPlacementOfWidget("urlbar-container")?.position ?? 3;
    ids.slice(0, MAX_SHOWN).forEach((id, i) => { try { CustomizableUI.moveWidgetWithinArea(id, after + 1 + i); } catch (e) {} });
  }

  // The puzzle (every extension) has no button of its own: it's "Extensions"
  // in the menu. Its button stays in the row, out of sight just before the
  // menu button, so the list opens from there and Firefox's own extension
  // prompts have their place to point at. When an extension asks for
  // attention, the menu button shows a dot.
  function placePuzzle() {
    const puzzle = doc.getElementById("unified-extensions-button");
    const menu = doc.getElementById("PanelUI-button");
    if (!puzzle || !menu) { log("no puzzle or menu"); return; }
    if (puzzle.nextElementSibling !== menu) menu.parentNode.insertBefore(puzzle, menu);
    puzzle.removeAttribute("hidden");
    puzzle.setAttribute("ob-tucked", "true");
    // Firefox opens the add-ons page instead of the list when every extension
    // is shown outside it. The list always opens, as in the mock-up.
    const ue = window.gUnifiedExtensions;
    if (ue && typeof ue.hasExtensionsInPanel === "function" && !ue.obAlwaysPanel) {
      ue.obAlwaysPanel = true;
      ue.hasExtensionsInPanel = () => true;
    }
    if (!puzzle.obWatched) {
      puzzle.obWatched = true;
      const mark = () => menu.toggleAttribute("ob-attention", puzzle.hasAttribute("attention"));
      new MutationObserver(mark).observe(puzzle, { attributes: true, attributeFilter: ["attention"] });
      mark();
    }
    log("extensions in the top row: " +
        CustomizableUI.getWidgetIdsInArea("nav-bar").filter(id => id.endsWith("-browser-action")).length);
  }
  function openExtensionsList() {
    const ue = window.gUnifiedExtensions;
    try { ue.togglePanel(); log("menu: extensions list"); }
    catch (e) { log("menu: extensions list: " + e); try { BrowserAddonUI.openAddonsMgr("addons://list/extension"); } catch (x) {} }
  }

  // An extension shown later (a new install, or Pin to toolbar in the list)
  // goes to the top row after the address, two at most.
  function keepExtensionsInPlace() {
    CustomizableUI.addListener({
      onWidgetAdded(id, area) {
        if (!id.endsWith("-browser-action")) return;
        if (area !== "nav-bar" && area !== "TabsToolbar") return;
        setTimeout(() => {
          try { if (area === "TabsToolbar") CustomizableUI.addWidgetToArea(id, "nav-bar"); capExtensions(); placePuzzle(); }
          catch (e) { log("move " + id + ": " + e); }
        }, 0);
      },
    });
  }

  // The address's placeholder, as in the mock-up.
  // Firefox's translations set it again whenever the search engine changes,
  // so ours is put back each time.
  function placeholder() {
    const input = doc.getElementById("urlbar-input") || gURLBar?.inputField;
    if (!input) return;
    const TEXT = "Search or type an address";
    const put = () => {
      if (input.hasAttribute("data-l10n-id")) input.removeAttribute("data-l10n-id");
      if (input.getAttribute("placeholder") !== TEXT) input.setAttribute("placeholder", TEXT);
    };
    put();
    new MutationObserver(put).observe(input, { attributes: true, attributeFilter: ["placeholder", "data-l10n-id"] });
  }

  // ---- The tab you're on joins its page: it takes the page's own colour
  // and runs down into the page box, curving out where they meet (the CSS
  // under "joined tab"). The colour is read from the top of the page each
  // time it can change; a tab at the far left squares the page's corner.
  function joinTabs() {
    const box = () => doc.getElementById("tabbrowser-tabbox");
    const canvas = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
    const seen = new WeakMap();
    const apply = (tab, rgb) => {
      const [r, g, b] = rgb;
      tab.style.setProperty("--ob-page", `rgb(${r},${g},${b})`);
      // Dark words on a light page's tab.
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      tab.toggleAttribute("ob-light-page", lum > 0.6);
    };
    const colourOn = () => Services.prefs.getBoolPref("outputbrowser.tabs.pageColour", true);
    const clear = () => { for (const t of gBrowser.tabs) { t.style.removeProperty("--ob-page"); t.removeAttribute("ob-light-page"); seen.delete(t); } };
    Services.prefs.addObserver("outputbrowser.tabs.pageColour", () => {
      if (colourOn()) sample(gBrowser.selectedTab, "turned on in Settings"); else clear();
      log("joined tab: page colour " + (colourOn() ? "on" : "off") + " in Settings");
    });
    const sample = async (tab, why, again) => {
      if (!colourOn()) return;
      const wg = tab?.linkedBrowser?.browsingContext?.currentWindowGlobal;
      if (!wg || tab !== gBrowser.selectedTab) return;
      let bmp;
      try { bmp = await wg.drawSnapshot(null, 0.25, "rgb(20,20,20)"); }
      catch (e) {
        // A tab just chosen may not have drawn yet: look again shortly.
        if (!again) { setTimeout(() => sample(tab, why, true), 200); return; }
        log("joined tab: no picture of the page (" + why + "): " + e); return;
      }
      try {
        canvas.width = bmp.width; canvas.height = Math.min(2, bmp.height);
        const cx = canvas.getContext("2d", { willReadFrequently: true });
        cx.drawImage(bmp, 0, 0);
        // Only the stretch of the page's top edge right under the tab counts, so a
        // page that shades from side to side still meets its tab exactly.
        let x0 = 0, x1 = canvas.width;
        try {
          const r = tab.querySelector(".tab-background")?.getBoundingClientRect(), pr = tab.linkedBrowser.getBoundingClientRect();
          if (r?.width && pr.width) {
            const a = Math.floor((r.left - pr.left) / pr.width * canvas.width), z = Math.ceil((r.right - pr.left) / pr.width * canvas.width);
            if (z - a >= 4) { x0 = Math.max(0, a); x1 = Math.min(canvas.width, z); }
          }
        } catch (e) {}
        const px = cx.getImageData(x0, 0, Math.max(1, x1 - x0), 1).data, count = new Map();
        let best = null, most = 0;
        for (let i = 0; i < px.length; i += 4) {
          const k = (px[i] << 16) | (px[i + 1] << 8) | px[i + 2], n = (count.get(k) || 0) + 1;
          count.set(k, n); if (n > most) { most = n; best = k; }
        }
        bmp.close?.();
        if (best === null) return;
        const rgb = [best >> 16 & 255, best >> 8 & 255, best & 255], key = rgb.join(",");
        if (seen.get(tab) !== key) {
          seen.set(tab, key); apply(tab, rgb);
          log("joined tab: page colour " + key + " (" + why + ", " + Math.round(100 * most / (px.length / 4)) + "% of the top edge)");
        }
      } catch (e) { log("joined tab: reading the colour failed: " + e); }
    };
    const JOIN = false;
    // Which page corners the tab you're on stands over.
    let queued = 0;
    const edges = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        const sel = gBrowser.selectedTab, b = box();
        for (const t of gBrowser.tabs) if (t !== sel) t.removeAttribute("ob-edge-left"), t.removeAttribute("ob-edge-right");
        let L = false, R = false;
        const bg = sel?.querySelector(".tab-background");
        // No tab joins its page now (every tab floats), so none squares a
        // page corner. JOIN brings the joined look back if it's ever wanted.
        if (JOIN && bg && b && folded() && !sel.group) {
          const r = bg.getBoundingClientRect(), p = b.getBoundingClientRect();
          L = r.width > 0 && Math.abs(r.left - p.left) < 2;
          R = r.width > 0 && Math.abs(r.right - p.right) < 2;
        }
        sel?.toggleAttribute("ob-edge-left", L); sel?.toggleAttribute("ob-edge-right", R);
        b?.toggleAttribute("ob-square-left", L); b?.toggleAttribute("ob-square-right", R);
        b?.toggleAttribute("ob-tucked", JOIN && folded());
      });
    };
    const strip = gBrowser.tabContainer;
    strip.addEventListener("TabSelect", () => { sample(gBrowser.selectedTab, "tab chosen"); edges(); });
    for (const ev of ["TabOpen", "TabClose", "TabMove", "TabGrouped", "TabUngrouped", "TabGroupExpand", "TabGroupCollapse"])
      strip.addEventListener(ev, () => setTimeout(edges, 0));
    strip.addEventListener("transitionend", edges);
    doc.getElementById("tabbrowser-arrowscrollbox")?.addEventListener("scroll", edges, { passive: true });
    window.addEventListener("resize", edges);
    new MutationObserver(edges).observe(toolbox(), { attributes: true, attributeFilter: ["ob-folded"] });
    const F = Ci.nsIWebProgressListener;
    gBrowser.addTabsProgressListener({
      onStateChange(browser, wp, req, flags) {
        if (!wp?.isTopLevel || !(flags & F.STATE_STOP) || !(flags & F.STATE_IS_WINDOW)) return;
        const tab = gBrowser.getTabForBrowser?.(browser);
        if (tab !== gBrowser.selectedTab) return;
        sample(tab, "page in");
        // Pages often paint their real colours a moment after they say they're in.
        setTimeout(() => sample(tab, "page settled"), 700);
      },
      onLocationChange(browser, wp, req, loc, flags) {
        if (!wp?.isTopLevel) return;
        const tab = gBrowser.getTabForBrowser?.(browser);
        if (tab === gBrowser.selectedTab) setTimeout(() => sample(tab, "address changed"), 350);
      },
    });
    sample(gBrowser.selectedTab, "window opened"); edges();
    log("joined tab: on");
  }

  // ---- Closing and quitting are never held up. Every step is logged, and
  // if anything turns down a close or a quit, the log says so.
  function watchClosing() {
    const obs = {
      observe(subject, topic) {
        setTimeout(() => {
          let held = false;
          try { held = subject?.QueryInterface(Ci.nsISupportsPRBool).data; } catch (e) {}
          log("closing: " + topic + (held ? " was TURNED DOWN by something" : " went ahead"));
        }, 0);
      },
    };
    for (const t of ["quit-application-requested", "browser-lastwindow-close-requested"]) Services.obs.addObserver(obs, t);
    window.addEventListener("unload", () => {
      for (const t of ["quit-application-requested", "browser-lastwindow-close-requested"]) {
        try { Services.obs.removeObserver(obs, t); } catch (e) {}
      }
    });
    window.addEventListener("close", () => log("closing: window asked to close (" + gBrowser.tabs.length + " tabs)"), true);
    window.addEventListener("DOMWillOpenModalDialog", e => log("closing: a question opened over " + (e.target?.localName || "the window")), true);
    log("closing: watched");
    // What Gecko itself has open: every window it keeps (shown or not) and
    // every menu or panel still open in this one. A close from the window
    // manager can be swallowed by an open pop-up nobody can see.
    window.obDescribeOpen = () => {
      const wins = [];
      for (const w of Services.wm.getEnumerator(null)) {
        let shown = "?";
        try { shown = w.windowState + (w.document.hidden ? " hidden" : " shown"); } catch (e) {}
        wins.push((w.document?.documentElement?.getAttribute("windowtype") || w.location?.href?.slice(0, 60)) + " [" + shown + "]" +
          (w === window ? " (this)" : "") + (w.closed ? " closed" : ""));
      }
      const pops = [...doc.querySelectorAll("panel, menupopup, tooltip")].filter(p => p.state && p.state !== "closed")
        .map(p => (p.id || p.localName) + ":" + p.state);
      return "windows " + wins.join(" | ") + " :: open pop-ups " + (pops.join(" ") || "none");
    };
  }

  // ---- the tab strip
  const toolbox = () => doc.getElementById("navigator-toolbox");
  const folded = () => toolbox().hasAttribute("ob-folded");
  function setFolded(on) {
    toolbox().toggleAttribute("ob-folded", on);
    doc.getElementById("ob-tabs")?.toggleAttribute("checked", on);
  }
  function updateCount() {
    const n = gBrowser.visibleTabs ? gBrowser.visibleTabs.length : gBrowser.tabs.length;
    const c = doc.getElementById("ob-count");
    if (c) { c.textContent = n > 99 ? "99" : String(n); c.toggleAttribute("ob-two", n > 9); }
    doc.getElementById("ob-tabs")?.setAttribute("tooltiptext", n === 1 ? "1 tab" : n + " tabs");
  }

  // ---- the menu: only the rows the mock-up has, in its groups:
  // open something new, read the page, find things again, settings.
  // Bookmark (the star's job) starts it; Pop out as a pane is a window action.
  const MENU = [
    [/^ob-bookmark$/, null],
    "-",
    [/new-tab/, "New tab"],
    [/private-window/, "New private window"],
    [/^ob-popout$/, null],
    "-",
    [/find/, "Find on page"],
    [/zoom/, null],
    "-",
    [/history/, "History"],
    [/downloads/, "Downloads"],
    "-",
    [/^ob-saved$/, null],
    [/^ob-extensions$/, null],
    [/settings|preferences/, "Browser settings"],
  ];
  // Our own rows: Bookmark, and Pop out as a pane.
  function ourMenuRows(body) {
    const row = (id, label, fn) => {
      let b = doc.getElementById(id);
      if (b) return b;
      b = doc.createXULElement("toolbarbutton");
      b.id = id;
      b.className = "subviewbutton";
      b.setAttribute("label", label);
      b.addEventListener("command", () => { try { PanelUI.hide(); } catch (e) {} fn(); });
      body.appendChild(b);
      return b;
    };
    const bm = row("ob-bookmark", "Add to favorites", () => toggleFavorite(gBrowser.currentURI.spec,
      gBrowser.selectedTab.label, "menu"));
    row("ob-saved", "All saved sites", () => window.obOpenOrganiser());
    bm.setAttribute("shortcut", "Ctrl+D");
    bm.classList.add("subviewbutton-iconic");
    const pop = row("ob-popout", "Pop out as a pane", () => {
      const tab = gBrowser.selectedTab;
      if (gBrowser.visibleTabs.length < 2) return;
      try { gBrowser.replaceTabWithWindow(tab); log("menu: popped the tab out as a pane"); } catch (e) { log("menu: pop out: " + e); }
    });
    pop.toggleAttribute("disabled", gBrowser.visibleTabs.length < 2);
    pop.hidden = !Services.prefs.getBoolPref("outputbrowser.tabs.popOut", true);
    const ext = row("ob-extensions", "Extensions", () => setTimeout(openExtensionsList, 0));
    ext.toggleAttribute("ob-attention", !!doc.getElementById("unified-extensions-button")?.hasAttribute("attention"));
    // The star fills, and the row reads Remove from favorites, on a favorite.
    try {
      window.obBookmarks?.favoriteOf(gBrowser.currentURI.spec).then(found => {
        bm.toggleAttribute("starred", !!found);
        bm.setAttribute("label", found ? "Remove from favorites" : "Add to favorites");
      }, () => {});
    } catch (e) {}
  }
  let menuLogged = false, menuShownLogged = false;
  function shapeMenu() {
    const view = doc.getElementById("appMenu-mainView");
    const body = view?.querySelector(".panel-subview-body") || view;
    if (!body) return;
    ourMenuRows(body);
    const items = [...body.children];
    if (!menuLogged) { menuLogged = true; log("menu rows: " + items.map(e => e.id || e.localName).join(" ")); }
    const used = new Set();
    let last = null, group = false;
    for (const row of MENU) {
      if (row === "-") { group = true; continue; }
      const el = items.find(e => !used.has(e) && e.id && row[0].test(e.id) &&
                                 e.localName !== "toolbarseparator");
      if (!el) continue;
      if (row[1]) { el.removeAttribute("data-l10n-id"); el.setAttribute("label", row[1]); }
      el.toggleAttribute("ob-group", group && last !== null);
      group = false;
      used.add(el);
      el.removeAttribute("hidden");
      body.insertBefore(el, last ? last.nextSibling : body.firstChild);
      last = el;
    }
    for (const e of items) if (!used.has(e)) e.setAttribute("hidden", "true");
    // The account and sync banner, wherever it is.
    for (const e of (view?.querySelectorAll("[id*='fxa'], [id*='sync'], .panel-banner-item") || []))
      if (!used.has(e)) e.setAttribute("hidden", "true");
    // For the self-check: anything still drawn in the menu, and its lines.
    if (!menuShownLogged) {
      menuShownLogged = true;
      setTimeout(() => {
        const shown = [...view.querySelectorAll("*")].filter(e => e.getBoundingClientRect().height > 0 &&
          e.parentNode === body);
        log("menu shown: " + shown.map(e => (e.id || e.localName) + (e.hasAttribute("ob-group") ? "^" : "")).join(" "));
      }, 400);
    }
  }
  // ---- Favorites from anywhere: the ⋯ menu, Ctrl+D, a page's or a link's
  // right-click menu and a tab's. Firefox's own bookmark rows are hidden.
  async function toggleFavorite(url, title, from) {
    const ob = window.obBookmarks;
    if (!ob) return;
    try {
      if (await ob.favoriteOf(url)) { await ob.removeFavorite(url); log(from + ": took out of favorites"); }
      else { await ob.addFavorite(url, title); log(from + ": added to favorites"); }
    } catch (e) { log(from + ": favorites: " + e); }
  }
  function favoritesEverywhere() {
    // Ctrl+D (and anything else that asks Firefox to bookmark the page) adds
    // the page to the favorites; on a favorite it does nothing.
    try {
      PlacesCommandHook.bookmarkPage = async () => {
        const u = gBrowser.currentURI.spec;
        if (await window.obBookmarks?.favoriteOf(u)) { log("Ctrl+D: already a favorite"); return; }
        await window.obBookmarks?.addFavorite(u, gBrowser.selectedTab.label);
        log("Ctrl+D: added to favorites");
      };
    } catch (e) { log("Ctrl+D: " + e); }
    const item = (menu, id, before) => {
      let m = doc.getElementById(id);
      if (!m) {
        m = doc.createXULElement("menuitem");
        m.id = id;
        const at = before && menu.querySelector(before);
        at ? menu.insertBefore(m, at) : menu.appendChild(m);
      }
      return m;
    };
    const page = doc.getElementById("contentAreaContextMenu");
    if (page) {
      const pm = item(page, "ob-ctx-favorite", "#context-savepage");
      const lm = item(page, "ob-ctx-link-favorite", "#context-bookmarklink, #context-savelink");
      lm.setAttribute("label", "Add link to favorites");
      pm.addEventListener("command", () => toggleFavorite(gBrowser.currentURI.spec, gBrowser.selectedTab.label, "page menu"));
      lm.addEventListener("command", () => {
        const c = window.gContextMenu;
        if (c?.linkURL) window.obBookmarks?.addFavorite(c.linkURL, c.linkTextStr || c.linkText?.() || "")
          .then(() => log("link menu: added the link to favorites"), e => log("link menu: " + e));
      });
      page.addEventListener("popupshowing", e => {
        if (e.target !== page) return;
        for (const id of ["context-bookmarkpage", "context-bookmarklink"]) doc.getElementById(id)?.setAttribute("hidden", "true");
        const c = window.gContextMenu;
        const onLink = !!c?.onLink && /^https?:/.test(c.linkURL || "");
        const onPage = !onLink && !c?.isContentSelected && !c?.onTextInput && !c?.onImage && !c?.onVideo && !c?.onAudio &&
                       /^(https?|file):/.test(gBrowser.currentURI.spec);
        lm.hidden = !onLink;
        pm.hidden = !onPage;
        if (onPage) {
          pm.setAttribute("label", "Add to favorites");
          window.obBookmarks?.favoriteOf(gBrowser.currentURI.spec).then(f => pm.setAttribute("label", f ? "Remove from favorites" : "Add to favorites"), () => {});
        }
      });
    }
    const tabs = doc.getElementById("tabContextMenu");
    if (tabs) {
      const tm = item(tabs, "ob-tab-favorite", "#context_bookmarkTab, #context_bookmarkSelectedTabs");
      tm.addEventListener("command", () => {
        const t = window.TabContextMenu?.contextTab;
        if (t) toggleFavorite(t.linkedBrowser.currentURI.spec, t.label, "tab menu");
      });
      tabs.addEventListener("popupshowing", e => {
        if (e.target !== tabs) return;
        for (const id of ["context_bookmarkTab", "context_bookmarkSelectedTabs", "context_bookmarkAllTabs"]) doc.getElementById(id)?.setAttribute("hidden", "true");
        const t = window.TabContextMenu?.contextTab;
        const u = t?.linkedBrowser?.currentURI?.spec || "";
        tm.hidden = !/^(https?|file):/.test(u);
        tm.setAttribute("label", "Add to favorites");
        if (!tm.hidden) window.obBookmarks?.favoriteOf(u).then(f => tm.setAttribute("label", f ? "Remove from favorites" : "Add to favorites"), () => {});
      });
    }
    log("favorites: on the ⋯ menu, Ctrl+D, page, link and tab menus");
  }
  // In the Bookmarks part of the menu, "Show bookmarks toolbar" (the bar is
  // never shown) becomes "All bookmarks", which opens the organiser.
  function shapeBookmarksView(view) {
    const body = view.querySelector(".panel-subview-body") || view;
    const old = view.querySelector("[id*='BookmarksToolbar' i], [id*='viewBookmarksToolbar' i]");
    let ours = view.querySelector("#ob-all-bookmarks");
    if (!ours) {
      ours = doc.createXULElement("toolbarbutton");
      ours.id = "ob-all-bookmarks";
      ours.className = "subviewbutton";
      ours.setAttribute("label", "All saved sites");
      ours.addEventListener("command", () => {
        try { PanelUI.hide(); } catch (e) {}
        window.obOpenOrganiser();
      });
      if (old) old.parentNode.insertBefore(ours, old);
      else body.insertBefore(ours, body.firstChild);
      log("menu: All bookmarks " + (old ? "in place of " + old.id : "added at the top"));
    }
    if (old) old.setAttribute("hidden", "true");
  }
  function trimMenu() {
    doc.addEventListener("ViewShowing", e => {
      if (e.target.id === "PanelUI-bookmarks") { try { shapeBookmarksView(e.target); } catch (x) { log("bookmarks menu: " + x); } }
    }, true);
    doc.addEventListener("ViewShowing", e => { if (e.target.id === "appMenu-mainView") shapeMenu(); }, true);
    doc.addEventListener("popupshowing", e => { if (e.target.id === "appMenu-popup") shapeMenu(); }, true);
  }

  // ---- a tab's hold menu: touch and hold a tab, or right-click it. Only the
  // rows for organising the tab, with Add to group first, as in the mock-up.
  const TAB_MENU = [
    /Group/i, /^ob-stack-save$/,
    "-",
    /pinTab|unpinTab/, /moveTabOptions|moveToNewWindow|openTabInWindow/, /duplicateTab/,
    "-",
    /reloadTab$/, /toggleMuteTab/,
    "-",
    /closeTab$/, /closeTabOptions/,
  ];
  let tabMenuLogged = false;
  // A tab in a group: save it to a shelf. Once saved, the
  // row says where it is kept.
  function stackRow(menu) {
    let m = doc.getElementById("ob-stack-save");
    if (!m) {
      m = doc.createXULElement("menu");
      m.id = "ob-stack-save";
      m.setAttribute("label", "Save group to a shelf");
      const pop = doc.createXULElement("menupopup");
      m.appendChild(pop);
      menu.appendChild(m);
      pop.addEventListener("popupshowing", async e => {
        if (e.target !== pop) return;
        const group = m._group;
        pop.replaceChildren();
        let data = null;
        try { data = await window.obBookmarks?.snapshot(); } catch (err) { log("stack: " + err); }
        const item = (label, fn) => {
          const i = doc.createXULElement("menuitem");
          i.setAttribute("label", label);
          i.addEventListener("command", fn);
          pop.appendChild(i);
          return i;
        };
        for (const sh of data?.spaces || [])
          item(sh.t, () => window.obBookmarks.saveStack(group, sh.g).catch(err => log("stack: " + err)));
        if ((data?.spaces || []).length) pop.appendChild(doc.createXULElement("menuseparator"));
        item("New shelf", async () => {
          try { const g = await window.obBookmarks.newShelf(group.label || "New shelf"); await window.obBookmarks.saveStack(group, g); }
          catch (err) { log("stack: " + err); }
        });
      });
    }
    const tab = window.TabContextMenu?.contextTab;
    const group = tab?.group || null;
    m._group = group;
    const saved = group && window.obBookmarks?.openMap?.()[group.id];
    m.toggleAttribute("disabled", !!saved);
    m.setAttribute("label", saved ? "Saved as a group on a shelf" : "Save group to a shelf");
    m.toggleAttribute("ob-show", !!group);
  }
  function shapeTabMenu(menu) {
    stackRow(menu);
    const items = [...menu.children];
    if (!tabMenuLogged) { tabMenuLogged = true; log("tab menu rows: " + items.map(e => e.id || e.localName).join(" ")); }
    const used = new Set();
    let last = null, sepNext = false;
    for (const row of TAB_MENU) {
      if (row === "-") { sepNext = last !== null; continue; }
      for (const el of items.filter(e => !used.has(e) && e.id && row.test(e.id) && e.localName !== "menuseparator")) {
        if (sepNext) {
          const sep = items.find(e => e.localName === "menuseparator" && !used.has(e));
          if (sep) { used.add(sep); sep.removeAttribute("hidden"); menu.insertBefore(sep, last.nextSibling); last = sep; }
          sepNext = false;
        }
        used.add(el);
        menu.insertBefore(el, last ? last.nextSibling : menu.firstChild);
        last = el;
      }
    }
    // Firefox shows or hides each row for the tab at hand; ours only hides the
    // rows that aren't in the list.
    for (const e of items) if (!used.has(e)) e.setAttribute("hidden", "true");
    const st = doc.getElementById("ob-stack-save");
    if (st) { if (st.hasAttribute("ob-show")) st.removeAttribute("hidden"); else st.setAttribute("hidden", "true"); }
  }
  function holdTabs() {
    const menu = doc.getElementById("tabContextMenu");
    if (menu) menu.addEventListener("popupshowing", e => { if (e.target === menu) setTimeout(() => shapeTabMenu(menu), 0); });
    // By touch (pointer events, which reach the strip whether or not the
    // system sends touch events): hold a tab for its menu, or pull it down
    // out of the strip to make it its own window, as the mouse does.
    const strip = gBrowser.tabContainer;
    let hold = null;
    // When a finger last went down, while it stays down (0 when none is).
    let fingerDown = 0;
    window.addEventListener("pointerdown", e => { if (e.pointerType === "touch") fingerDown = Date.now(); }, true);
    for (const ev of ["pointerup", "pointercancel"])
      window.addEventListener(ev, e => { if (e.pointerType === "touch") fingerDown = 0; }, true);
    window.addEventListener("touchend", e => { if (!e.touches?.length) fingerDown = 0; }, { passive: true, capture: true });
    window.addEventListener("mousedown", e => {
      if (!e.mozInputSource || e.mozInputSource === 1) fingerDown = 0;
    }, true);
    strip.addEventListener("pointerdown", e => {
      const mouse = e.pointerType === "mouse";
      if (!mouse && e.pointerType !== "touch") return;
      if (mouse && e.button !== 0) return;
      const tab = e.target.closest?.(".tabbrowser-tab");
      if (!tab) return;
      if (!mouse) log("touch: press on a tab, strip bottom " + Math.round(doc.getElementById("TabsToolbar").getBoundingClientRect().bottom));
      // Every pull is ours, the mouse's too: Firefox's own tab drag is a drag
      // of the whole desktop's, which draws its own picture under the pointer,
      // holds the row still, makes a window of its own when it ends outside,
      // and keeps the pointer from whoever would carry the tab's window.
      const face = (tab.querySelector(".tab-background") || tab).getBoundingClientRect();
      hold = { tab, x: e.screenX, y: e.screenY, id: e.pointerId, moved: false, mouse, shift: 0, at: Date.now(),
               gx: e.clientX - tab.getBoundingClientRect().left, fx: e.clientX - face.left,
               bottom: doc.getElementById("TabsToolbar").getBoundingClientRect().bottom,
               tabBottom: face.bottom,
               // Held still a moment, a finger's tab lifts: it can now be
               // dragged along the row. Let go without moving and its menu
               // opens (the menu waits for the lift, so it never catches the drag).
               timer: mouse ? 0 : setTimeout(() => {
                 if (!hold || hold.moved) return;
                 hold.picked = true; hold.tab.setAttribute("ob-held", "true");
                 log("touch: tab lifted, drag to move it or let go for its menu");
               }, 300) };
      if (mouse) { try { strip.previewPanel?.deactivate?.(); } catch (err) {} }
    }, true);
    // Nothing pops up over a tab in hand: Firefox's tab preview and tooltip
    // open under the pointer as it rests, are windows of their own to the
    // desktop, and moves over them are measured from them, not this window.
    window.addEventListener("popupshowing", e => {
      if (!hold?.mouse && !piece) return;
      const n = e.target?.localName;
      if (n === "panel" || n === "tooltip") { e.preventDefault(); log("mouse: no " + (e.target.id || n) + " while a tab is in hand"); }
    }, true);
    window.addEventListener("TabHoverStart", e => { if (hold?.mouse || piece) e.stopImmediatePropagation(); }, true);
    window.addEventListener("pointermove", e => {
      if (!hold || e.pointerId !== hold.id) return;
      if (hold.mouse && e.target?.closest?.("panel, tooltip, menupopup")) return;
      // A move with no button down is a release this window never saw.
      if (hold.mouse && !(e.buttons & 1)) { end(e); return; }
      const dx = e.screenX - hold.x, dy = e.screenY - hold.y;
      if (!hold.moved && Math.hypot(dx, dy) > (hold.mouse ? 6 : 10)) {
        hold.moved = true; clearTimeout(hold.timer);
        // A finger that sweeps sideways straight away scrolls the row; a tab
        // is moved by holding it a moment first, then dragging.
        if (!hold.mouse && !hold.picked && Math.abs(dx) > Math.abs(dy)) {
          const sb = gBrowser.tabContainer.arrowScrollbox?.scrollbox;
          hold.swipe = { from: sb ? sb.scrollLeft : 0, sb, lastX: e.screenX, lastT: Date.now(), v: 0 };
          log("touch: swipe scrolls the row");
        } else log((hold.mouse ? "mouse" : "touch") + ": tab follows");
      }
      if (!hold.moved) return;
      if (hold.swipe) {
        const w = hold.swipe, now = Date.now();
        if (w.sb) w.sb.scrollLeft = w.from - dx;
        if (now > w.lastT) { w.v = (e.screenX - w.lastX) / (now - w.lastT); w.lastX = e.screenX; w.lastT = now; }
        return;
      }
      if (hold.mouse) {
        // Out of the window by a side or the bottom, it comes out at once.
        // The row is at the window's top, where a sideways drag drifts over
        // the edge, so upward it comes out only well clear of the window.
        const away = e.clientX < -24 || e.clientY < -64 || e.clientX > window.innerWidth + 24 || e.clientY > window.innerHeight + 24;
        // The mouse's tab leaves the row as a piece once the pointer is below
        // the tab's own bottom edge, and is a tab again back up in the row.
        if (!piece && (away || e.clientY > hold.tabBottom)) {
          log("mouse: below the tab at " + Math.round(e.clientX) + "," + Math.round(e.clientY) + " (tab bottom " + Math.round(hold.tabBottom) +
              ", pressed " + Math.round(dy) + " px up, over " + (e.target?.localName || "?") + (e.target?.id ? "#" + e.target.id : "") + ")");
          settle(hold.tab, false);
          liftTab(hold.tab, Math.max(0, Math.min(e.clientX, window.innerWidth - 1)), Math.max(0, Math.min(e.clientY, window.innerHeight - 1)), hold.fx);
          showPiece(e);
        } else if (piece && !piece.pulled && !away && e.clientY < piece.backAbove) dropPiece(true, "back in the row");
        // Past the row by 24 px, where it has ridden as a piece, it is out.
        if (away || (e.clientY > hold.bottom + 24 && dy > 24)) {
          const tab = hold.tab, at = { x: e.clientX, y: e.clientY };
          hold = null;
          log("mouse: tab pulled " + (away ? "out of the window" : "past the row") + ", it comes out");
          pullOut(tab, "mouse", at);
          return;
        }
        // In the row it rides along it under the pointer, and takes a
        // neighbour's place as its middle passes the neighbour's.
        if (!piece) ride(e.clientX);
        return;
      }
      // Held first, a finger's tab moves along the row like the mouse's,
      // until it is pulled down out of the strip.
      if (dy < 24 && e.clientY <= hold.bottom) {
        if (!hold.rode) log("touch: tab rides the row (gx " + Math.round(hold.gx) + ")");
        hold.rode = true; ride(e.clientX); return;
      }
      if (hold.rode) { settle(hold.tab, false); hold.rode = false; }
      // A finger's tab stays its full size under the finger until it leaves the strip.
      hold.tab.setAttribute("ob-held", "true");
      hold.tab.style.transform = "translate(" + Math.round(dx) + "px," + Math.round(Math.max(0, dy)) + "px)";
      // Pulled down past the strip's bottom edge by a finger's width.
      if (e.clientY > hold.bottom + 8 && dy > 24) {
        const tab = hold.tab; hold = null; letGo(tab);
        pullOut(tab, "pointer");
      }
    }, true);
    const letGo = tab => { tab.removeAttribute("ob-held"); tab.style.transform = ""; };
    // ---- The mouse's tab in the row. Its place in the row is its slot; it
    // is drawn `shift` along from there, under the pointer.
    const slotOf = (el, shift) => { const r = el.getBoundingClientRect(); return { left: r.left - (shift || 0), width: r.width }; };
    // Where a tab's slot is, while the tab is still sliding into it.
    const sliding = new WeakMap();
    const middle = t => { const k = sliding.get(t); if (k && Date.now() < k.until) return k.mid; const r = t.getBoundingClientRect(); return r.left + r.width / 2; };
    const groupMiddle = g => { const r = g.getBoundingClientRect(); return r.left + r.width / 2; };
    function ride(x) {
      const tab = hold.tab;
      tab.setAttribute("ob-held", "true");
      let slot = slotOf(tab, hold.shift);
      const mid = x - hold.gx + slot.width / 2;
      const row = gBrowser.visibleTabs.filter(t => t.isConnected && !t.closing && !t.hidden && !!t.pinned === !!tab.pinned
        && (t === tab || t.getBoundingClientRect().width > 1));
      const i = row.indexOf(tab), before = row[i - 1], after = row[i + 1];
      const own = slot.left + slot.width / 2;
      let to = null;
      // It takes a neighbour's place a little before their middles meet, so
      // carried back to where it started it is back in its own place.
      const near = slot.width * 0.15;
      if (after && after.group === tab.group && mid > middle(after) - near) to = ["After", after];
      else if (before && before.group === tab.group && mid < middle(before) + near) to = ["Before", before];
      // At its group's end it steps out of the group; a tab outside a group
      // steps in past the group's nearest tab.
      else if (tab.group && (!after || after.group !== tab.group) && mid > own + slot.width * 0.6) to = ["After", tab.group];
      else if (tab.group && (!before || before.group !== tab.group) && mid < own - slot.width * 0.6) to = ["Before", tab.group];
      // A loose tab never lands between a group's tabs: it passes the whole
      // group at once, once its middle passes the group's middle.
      else if (!tab.group && after?.group && mid > groupMiddle(after.group)) to = ["After", after.group];
      else if (!tab.group && before?.group && mid < groupMiddle(before.group)) to = ["Before", before.group];
      if (to && Date.now() - (hold.swapped || 0) > 60) {
        const others = row.filter(t => t !== tab).map(t => [t, t.getBoundingClientRect().left]);
        tab.style.transform = "";
        try {
          const move = gBrowser["moveTab" + to[0]];
          const wasLoose = !tab.group;
          if (move) move.call(gBrowser, tab, to[1]);
          else if (to[1].localName === "tab") gBrowser.moveTabTo(tab, to[1]._tPos);
          // Passing a group, a loose tab stays loose.
          if (wasLoose && tab.group) { try { gBrowser.ungroupTab ? gBrowser.ungroupTab(tab) : tab.group.removeTab?.(tab); } catch (e) {} log("mouse: tab kept out of the group it passed"); }
        } catch (err) { log("mouse: tab not moved: " + err); }
        hold.swapped = Date.now();
        hold.shift = 0;
        slot = slotOf(tab, 0);
        // The tabs it passed slide to their new places.
        for (const [t, was] of others) {
          if (!t.isConnected) continue;
          const r = t.getBoundingClientRect(), d = was - r.left;
          if (Math.abs(d) < 1) continue;
          sliding.set(t, { mid: r.left + r.width / 2, until: Date.now() + 150 });
          try { t.animate([{ transform: "translateX(" + d + "px)" }, { transform: "none" }], { duration: 140, easing: "ease-out" }); } catch (err) {}
        }
        log("mouse: tab moved " + to[0].toLowerCase() + " " + (to[1].localName === "tab" ? "a tab" : "its group"));
      }
      hold.shift = x - hold.gx - slot.left;
      tab.style.transform = "translateX(" + hold.shift.toFixed(1) + "px)";
    }
    // Let go in the row, it slides into its slot.
    function settle(tab, slide) {
      const shift = hold?.tab === tab ? hold.shift : 0;
      if (hold?.tab === tab) hold.shift = 0;
      letGo(tab);
      if (slide && Math.abs(shift) > 1)
        try { tab.animate([{ transform: "translateX(" + shift.toFixed(1) + "px)" }, { transform: "none" }], { duration: 140, easing: "ease-out" }); } catch (err) {}
    }
    const end = e => {
      if (!hold || e.pointerId !== hold.id) return;
      clearTimeout(hold.timer);
      const h = hold;
      if (h.swipe) {
        // Let go mid-swipe, the row glides on a little and slows to a stop.
        const w = h.swipe; let v = -w.v * 16;
        if (w.sb && Math.abs(v) > 2) {
          const step = () => { w.sb.scrollLeft += v; v *= 0.92; if (Math.abs(v) > 0.5) requestAnimationFrame(step); };
          requestAnimationFrame(step);
        }
        hold = null; return;
      }
      if (!h.mouse && h.picked && !h.moved && Date.now() - h.at >= 450) { letGo(h.tab); hold = null; openHoldMenu(h.tab, h.x, h.y, "pointer"); return; }
      if (h.mouse || h.rode) settle(h.tab, !piece); else letGo(h.tab);
      hold = null;
      if (piece && !piece.pulled) dropPiece(true, "let go before it was out");
    };
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);

    // The touch-event path that J confirmed opens the menu, kept alongside;
    // whichever fires first opens it, once.
    let timer = null, start = null;
    strip.addEventListener("touchstart", e => {
      const tab = e.target.closest?.(".tabbrowser-tab");
      if (!tab || e.touches.length !== 1) return;
      const t = e.touches[0];
      start = { x: t.screenX, y: t.screenY, tab, at: Date.now(), still: true, bottom: doc.getElementById("TabsToolbar").getBoundingClientRect().bottom };
      timer = setTimeout(() => { timer = null; }, 500);
    }, { passive: true });
    window.addEventListener("touchmove", e => {
      const t = e.touches?.[0];
      if (!start?.tab || !t) return;
      if (t.clientY > start.bottom + 40 && t.screenY - start.y > 40) {
        const tab = start.tab; start.tab = null;
        pullOut(tab, "touch");
      }
    }, { passive: true, capture: true });
    window.addEventListener("touchend", () => {
      // Held and let go without moving: the tab's menu (the pointer path
      // opens it too; whichever comes first, once).
      if (start?.tab && start.still && Date.now() - start.at >= 450) openHoldMenu(start.tab, start.x, start.y, "touch");
      if (start) start.tab = null;
    }, { passive: true, capture: true });
    const cancel = e => {
      const t = e.touches?.[0];
      if (e.type === "touchmove" && t && start && Math.hypot(t.screenX - start.x, t.screenY - start.y) >= 10) start.still = false;
      if (!timer) return;
      if (e.type === "touchmove" && t && Math.hypot(t.screenX - start.x, t.screenY - start.y) < 10) return;
      clearTimeout(timer); timer = null;
    };
    for (const ev of ["touchmove", "touchend", "touchcancel"]) strip.addEventListener(ev, cancel, { passive: true });

    // Every pull of a tab is ours (above), so Firefox's own tab drag never
    // starts: a drag whose tab leaves for a new window that Cards carries
    // never gets its drop, and an unfinished drag stops every later one.
    strip.addEventListener("dragstart", e => {
      const src = e.mozInputSource;
      const node = e.originalTarget || e.target;
      const el = node?.nodeType === 1 ? node : node?.parentElement;
      const tab = el?.closest?.(".tabbrowser-tab") || e.target.closest?.(".tabbrowser-tab");
      log("drag start: " + (src === 5 ? "touch" : src === 1 ? "mouse" : "source " + src) +
          (tab ? "" : " (not a tab: " + (el?.localName || node?.nodeName) + "." + (el?.className || "") + ")") +
          " at " + Math.round(e.screenX) + "," + Math.round(e.screenY));
      // A tab is never Firefox's to drag, by finger or by mouse: the pull
      // above has it.
      if (tab || hold) {
        e.preventDefault(); e.stopPropagation(); log("drag start: left to our pull");
      }
    }, true);
    window.addEventListener("drop", e => {
      log("drop: on " + (e.target?.localName || "?") + " at " + Math.round(e.screenX) + "," + Math.round(e.screenY));
    }, true);
    strip.addEventListener("dragend", e => {
      log("drag end: effect " + e.dataTransfer?.dropEffect + " at " + Math.round(e.screenX) + "," +
          Math.round(e.screenY) + ", window " + window.screenX + "," + window.screenY + " " +
          window.outerWidth + "x" + window.outerHeight);
    }, true);
    function endOpenDrag(why) {
      try {
        const ds = Cc["@mozilla.org/widget/dragservice;1"].getService(Ci.nsIDragService);
        let session = null;
        try { session = ds.getCurrentSession(window); } catch (e) {}
        try { session = session || ds.getCurrentSession(); } catch (e) {}
        if (!session) return;
        // On a window coming to the front, end only a drag whose tab has gone
        // (moved to another window); a live drag between windows is left alone.
        if (why === "window active" && session.sourceNode?.isConnected !== false) return;
        log("drag: an unfinished drag was ended (" + why + ")");
        if (session.endDragSession) session.endDragSession(true, 0);
        else if (ds.endDragSession) ds.endDragSession(true, 0);
      } catch (e) { log("drag: " + e); }
    }
    // A new window, or one coming back to the front, starts with no drag held over.
    window.addEventListener("activate", () => endOpenDrag("window active"));
    // The mouse button is still down when the window opens: hand the window to
    // the desktop as if its title bar were grabbed, so it follows the pointer
    // until the button is let go, as a finger's pull does with Cards.
    // A window pulled out by mouse is handed to Cards while the button is
    // still down: Cards picks it up as if held by its bar, shows the placement
    // map, and puts it where the button is let go. Cards matches the next
    // window of this process that appears; the grab point is on the new
    // window's own bar, by its single card.
    let carries = 0;
    // A window with only that tab is carried itself (carryActiveWindow), held
    // where the pointer already is on it.
    function carryWithMouse(own, at) {
      const token = "ob-" + Services.appinfo.processID + "-" + Date.now() + "-" + (++carries);
      const gx = own && at ? Math.max(0, at.x) : 60, gy = own && at ? Math.max(0, at.y) : 22;
      askCards(own ? "carryActiveWindow" : "carryOpenedWindow",
               [token, "uint32 " + Services.appinfo.processID, "output-browser-gecko", gx.toFixed(1), gy.toFixed(1)], token);
      return token;
    }
    window.obCarryWhole = at => carryWithMouse(true, at);
    function askCards(method, rest, token) {
      const args = ["call", "--session", "--dest", "org.kde.KWin", "--object-path", "/Kadunce",
                    "--method", "co.goodinput.Kadunce." + method, ...rest];
      const carry = method !== "carryCardReady";
      for (const path of ["/usr/bin/gdbus", "/bin/gdbus"]) {
        try {
          const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
          f.initWithPath(path);
          if (!f.exists()) continue;
          const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
          proc.init(f);
          proc.runAsync(args, args.length, { observe(subject, topic) {
            const ok = topic === "process-finished" && proc.exitValue === 0;
            if (carry) log("carry: Cards " + (ok ? "took" : "did not take (" + topic + " " + proc.exitValue + ")") + " " + token);
            else if (!ok) log("carry: Cards did not hear the page was drawn (" + topic + " " + proc.exitValue + ")");
          } });
          if (carry) log("carry: asked Cards to carry " + token);
          return;
        } catch (e) { log("carry: " + e); return; }
      }
      log("carry: no gdbus, so Cards can't be asked to carry the window");
    }
    // ---- The piece: a tab pulled down by the mouse leaves the row as a small
    // piece of its own, drawn in this window under the pointer, and the row
    // closes behind it. The piece stays until the new window has drawn, which
    // is when Cards has its card under the pointer; back up in the row, or let
    // go before it is out, it is a tab again.
    let piece = null;
    const HTML = "http://www.w3.org/1999/xhtml";
    function liftTab(tab, x, y, grab) {
      if (piece || !tab?.isConnected || gBrowser.visibleTabs.length <= 1) return;
      // Pictured where it stands in the row: riding below it, the strip
      // clips it, and the page under it (drawn by another process) is no picture.
      tab.style.transform = "";
      const face = tab.querySelector(".tab-background") || tab;
      const r = face.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      const el = doc.createElementNS(HTML, "div");
      el.id = "ob-piece";
      el.style.width = r.width + "px"; el.style.height = r.height + "px";
      let how = "picture";
      try {
        // The tab exactly as it is drawn now.
        const dpr = window.devicePixelRatio || 1;
        const c = doc.createElementNS(HTML, "canvas");
        c.width = Math.max(1, Math.round(r.width * dpr)); c.height = Math.max(1, Math.round(r.height * dpr));
        const ctx = c.getContext("2d");
        ctx.scale(dpr, dpr);
        ctx.drawWindow(window, r.left, r.top, r.width, r.height, "transparent");
        // A picture of one flat colour (no icon, no label) is no picture.
        const px = ctx.getImageData(0, 0, c.width, c.height).data;
        let differ = 0;
        for (let i = 0; i < px.length; i += 16)
          if (Math.abs(px[i] - px[0]) + Math.abs(px[i + 1] - px[1]) + Math.abs(px[i + 2] - px[2]) > 48) differ++;
        if (!px[((c.height >> 1) * c.width + (c.width >> 1)) * 4 + 3] || differ < 8) throw new Error("empty");
        el.appendChild(c);
      } catch (err) {
        // No picture to be had: the same tab, drawn again from its parts.
        how = "drawn";
        el.textContent = "";
        const cs = window.getComputedStyle(face), ls = window.getComputedStyle(tab.querySelector(".tab-label") || tab);
        el.setAttribute("ob-drawn", "true");
        const bg = cs.backgroundColor;
        el.style.background = !bg || bg === "transparent" || /, 0\)$/.test(bg) ? "var(--ob-surface)" : bg;
        el.style.color = "var(--ob-ghost)"; el.style.font = ls.font;
        const src = tab.getAttribute("image");
        if (src) { const i = doc.createElementNS(HTML, "img"); i.src = src; el.appendChild(i); }
        const t = doc.createElementNS(HTML, "span"); t.textContent = tab.label || ""; el.appendChild(t);
      }
      doc.documentElement.appendChild(el);
      // Held where the tab was held, wherever along the row it had ridden.
      const ox = Math.min(Math.max(0, grab ?? x - r.left), r.width), oy = Math.min(Math.max(0, y - r.top), r.height);
      piece = { el, tab, ox, oy, from: r.bottom, backAbove: r.top + r.height / 2, pulled: false, timer: 0 };
      tab.setAttribute("ob-lifted", "true");
      movePiece(x, y);
      if (tab.selected) { try { const next = gBrowser._findTabToBlurTo?.(tab); if (next) gBrowser.warmupTab(next); } catch (e) {} }
      // Its lifted look comes in, not on, in the frame after it stands.
      window.requestAnimationFrame(() => el.setAttribute("ob-up", "true"));
      log("lift: the tab leaves the row as a piece (" + how + ", " + Math.round(r.width) + "x" + Math.round(r.height) + ")");
    }
    function movePiece(x, y) {
      if (!piece) return;
      // As it comes down out of the row it slides along until the pointer
      // holds it near its left end, where the card's bar is held.
      const k = Math.min(1, Math.max(0, (y - piece.from) / 28)), e = 1 - Math.pow(1 - k, 3);
      const ox = piece.ox + (Math.min(piece.ox, 14) - piece.ox) * e, oy = piece.oy + (Math.min(piece.oy, 11) - piece.oy) * e;
      piece.el.style.left = (x - ox) + "px"; piece.el.style.top = (y - oy) + "px";
    }
    function dropPiece(back, why) {
      if (!piece) return;
      const p = piece; piece = null;
      clearTimeout(p.timer);
      p.el.remove();
      if (back && p.tab.isConnected) p.tab.removeAttribute("ob-lifted");
      log("lift: piece gone (" + why + ")");
    }
    function fadePiece(why) {
      if (!piece || piece.fading) return;
      const p = piece; p.fading = true;
      clearTimeout(p.timer);
      p.el.setAttribute("ob-gone", "true");
      setTimeout(() => {
        if (piece === p) piece = null;
        p.el.remove();
        // A tab still here after all never left: it is a tab again.
        setTimeout(() => { if (p.tab.isConnected && p.tab.ownerGlobal === window) p.tab.removeAttribute("ob-lifted"); }, 2500);
      }, 140);
      log("lift: the piece fades (" + why + ")");
    }
    // Outside this window the piece cannot be drawn where the pointer is, and
    // the desktop draws the card's bar there: the piece is not left behind
    // at the window's edge.
    function showPiece(e) {
      if (!piece) return;
      const inside = e.clientX >= 0 && e.clientY >= 0 && e.clientX < window.innerWidth && e.clientY < window.innerHeight;
      piece.el.style.visibility = inside ? "" : "hidden";
    }
    for (const ev of ["mousemove", "pointermove"])
      window.addEventListener(ev, e => {
        if (!piece || piece.fading || e.target?.closest?.("panel, tooltip, menupopup")) return;
        movePiece(e.clientX, e.clientY); showPiece(e);
      }, true);
    // The button let go before the card stood: the window lands by itself.
    window.addEventListener("mouseup", () => {
      if (!piece) return;
      if (piece.pulled) fadePiece("button up"); else dropPiece(true, "button up in the row");
    }, true);
    let pulledAt = 0;
    function pullOut(tab, how, at) {
      if (Date.now() - pulledAt < 800 || !tab.isConnected) { dropPiece(true, "not pulled out"); return; }
      if (!Services.prefs.getBoolPref("outputbrowser.tabs.popOut", true)) { dropPiece(true, "pulling a tab out is off in Settings"); return; }
      pulledAt = Date.now();
      log("touch: tab pulled out (" + how + ", " + gBrowser.visibleTabs.length + " tabs)");
      // From here the piece is on its way out: the drag's end leaves it up.
      if (piece) piece.pulled = true;
      endOpenDrag("pull-out");
      if (gBrowser.visibleTabs.length <= 1) {
        if (how === "mouse") { log("mouse: the only tab, so the window itself is carried"); carryWithMouse(true, at); }
        return;
      }
      // The tab shown next is shown before this one leaves, so the window it
      // leaves never shows a bare page; the piece is under the pointer meanwhile.
      const next = tab.selected ? gBrowser._findTabToBlurTo?.(tab) : null;
      // Cards is asked at once: it ends the drag holding the pointer, so the
      // piece follows the pointer again while the next tab is shown, and it
      // takes the window that opens next.
      const token = how === "mouse" ? carryWithMouse(false) : null;
      if (next && next !== tab && next.isConnected) {
        let done = false;
        const go = why => {
          if (done) return; done = true; clearTimeout(cap);
          window.removeEventListener("TabSwitchDone", onDone, true);
          log("pull-out: " + why);
          if (tab.isConnected) pulledOut(tab, token);
          else dropPiece(false, "tab gone");
        };
        const onDone = () => go("next tab shown first");
        const cap = setTimeout(() => go("next tab not shown in time"), 200);
        window.addEventListener("TabSwitchDone", onDone, true);
        gBrowser.selectedTab = next;
        if (gBrowser.selectedTab !== next) go("next tab could not be shown");
        return;
      }
      pulledOut(tab, token);
    }
    function pulledOut(tab, token) {
      const win = gBrowser.replaceTabWithWindow(tab);
      if (token && win) tellWhenDrawn(win, token);
      if (!piece) return;
      if (!win) { dropPiece(true, "no window came"); return; }
      piece.pulled = true;
      // The new window's first picture is when Cards can draw its card; the
      // piece stays a moment past it, under the card, so nothing is ever bare.
      const p = piece;
      // Cards shows the card once the page in it is drawn; the piece goes
      // under it a moment later (tellWhenDrawn), or by itself if no word comes.
      p.timer = setTimeout(() => { if (piece === p) fadePiece("no picture in time"); }, 900);
    }
    // Cards holds the card as a short bar, the top of its window, until the
    // page in it is drawn, then grows it to the whole card: never a blank card.
    function tellWhenDrawn(win, token) {
      // A swapped-in page has its layers at once, before the new window has
      // drawn it; the window's own start-up finishing, then two pictures more
      // (and 100 ms at the least) is when its page is on screen.
      let sent = false, started = false, paints = 0;
      const since = Date.now();
      const send = why => {
        if (sent) return; sent = true; clearTimeout(cap);
        win.removeEventListener("MozAfterPaint", onPaint);
        try { Services.obs.removeObserver(onStarted, "browser-delayed-startup-finished"); } catch (e) {}
        log("carry: the page is drawn (" + why + ", " + (Date.now() - since) + " ms) " + token);
        askCards("carryCardReady", [token], token);
        if (piece?.pulled) { const p = piece; setTimeout(() => { if (piece === p) fadePiece("the card has its page"); }, 60); }
      };
      const onStarted = subject => { if (subject === win) started = true; };
      const onPaint = () => {
        if (!started && win.gBrowserInit?.delayedStartupFinished) started = true;
        if (started && ++paints >= 2 && Date.now() - since >= 100) send("window started, " + paints + " pictures");
      };
      const cap = setTimeout(() => send("not seen in time"), 450);
      Services.obs.addObserver(onStarted, "browser-delayed-startup-finished");
      win.addEventListener("MozAfterPaint", onPaint);
    }
    let openedAt = 0;
    // A finger's tab menu is ours, opened when the finger lifts. The system's
    // own long-press menu (which would open mid-hold and catch the drag) is
    // turned away, and so is any tab menu while a finger still holds a tab.
    let ourMenu = false;
    window.addEventListener("contextmenu", e => {
      if ((e.mozInputSource === 5 || (hold && !hold.mouse)) && e.target?.closest?.(".tabbrowser-tab")) {
        e.preventDefault(); e.stopPropagation(); log("touch: system long-press menu turned away");
      }
    }, true);
    window.addEventListener("popupshowing", e => {
      if (e.target?.id !== "tabContextMenu") return;
      if (hold && !hold.mouse && !ourMenu) { e.preventDefault(); log("touch: tab menu held back while the finger is down"); }
      ourMenu = false;
    }, true);
    function openHoldMenu(tab, x, y, how) {
      if (Date.now() - openedAt < 800) return;
      openedAt = Date.now(); ourMenu = true;
      TabContextMenu.contextTab = tab;
      menu?.openPopupAtScreen(x, y, true);
      log("touch: hold menu (" + how + ")");
    }
  }


  // ---- Firefox's import dialog: every button in it, the browser picker
  // included, fills with Firefox's violet-grey under the pointer and when
  // pressed (the --button-background-color-hover and -active colours), and a
  // finger's tap leaves the picker in that state. The dialog's own rules
  // forbid a style written into the page, and a part of the wizard can't be
  // reached from the frame's style file, so Output's greys go on as a sheet
  // the dialog's window loads itself, which neither limit applies to.
  function importDialogLook() {
    if (Services.__obImportLook) return;
    Services.__obImportLook = true;
    const CSS = `
      :root, migration-wizard {
        --button-background-color-hover: #3a3a3c !important;
        --button-background-color-active: #444448 !important; --button-background-color-selected: #444448 !important;
        --button-background-color-ghost-hover: #3a3a3c !important; --button-background-color-ghost-active: #444448 !important;
        --button-background-color-menu-hover: #3a3a3c !important; --button-background-color-menu-active: #444448 !important;
        --button-text-color-hover: #f8f8ff !important; --button-text-color-active: #f8f8ff !important;
        --color-accent-primary: #f8f8ff !important; --color-accent-primary-hover: #ffffff !important; --color-accent-primary-active: #e8e8ef !important;
        --button-background-color-primary: #f8f8ff !important; --button-background-color-primary-hover: #ffffff !important;
        --button-background-color-primary-active: #e8e8ef !important; --button-text-color-primary: #141414 !important;
        --button-text-color-primary-hover: #141414 !important; --button-text-color-primary-active: #141414 !important;
        --focus-outline-color: #6a6a72 !important; accent-color: #f8f8ff !important; }
      #browser-profile-selector { background-color: #2c2c2e !important; background-image: none !important; color: #f8f8ff !important;
        border-color: transparent !important; box-shadow: none !important; }
      #browser-profile-selector:hover { background-color: #3a3a3c !important; }
      #browser-profile-selector:is(:active, [open], [aria-expanded="true"]) { background-color: #444448 !important; }
      #browser-profile-selector:focus-visible { outline-color: #6a6a72 !important; }
      /* The picker's list: the row under the pointer is the one rounded
         fill; the current choice carries a check at its end instead of a
         second, square fill. The fill is see-through so the check shows
         when the pointer is on the current choice. */
      panel-item { --button-background-color-menu-hover: rgba(248, 248, 255, .09) !important;
        --button-background-color-menu-active: rgba(248, 248, 255, .15) !important;
        --button-text-color-menu-hover: #f8f8ff !important; --button-text-color-menu-active: #f8f8ff !important; }
      panel-item.selected { background-color: transparent !important; color: #f8f8ff !important;
        background-image: url("chrome://global/skin/icons/check.svg") !important; background-repeat: no-repeat !important;
        background-size: 16px !important; background-position: right 20px center !important;
        -moz-context-properties: fill !important; fill: #f8f8ff !important; }
      panel-item.selected:dir(rtl) { background-position: left 20px center !important; }`;
    const URI = "data:text/css;charset=utf-8," + encodeURIComponent(CSS);
    const dress = d => {
      const win = d.defaultView;
      if (!win || win.__obImportSheet) return;
      win.windowUtils.loadSheetUsingURIString(URI, win.windowUtils.AGENT_SHEET);
      win.__obImportSheet = true;
      // The rows that import from a file carry Firefox's logo; they take a
      // plain page icon in the text's colour. The wizard rebuilds its rows
      // as it learns what can be imported, so this follows each rebuild.
      const plain = () => {
        const sr = d.querySelector("migration-wizard")?.shadowRoot;
        if (!sr) return false;
        for (const it of sr.querySelectorAll('panel-item[type="file"]')) {
          const b = it.shadowRoot?.querySelector("button");
          if (b && !b.style.backgroundImage.includes("page-portrait")) b.style.backgroundImage = 'url("chrome://global/skin/icons/page-portrait.svg")';
        }
        if (!win.__obImportRows) { win.__obImportRows = new win.MutationObserver(plain); win.__obImportRows.observe(sr, { childList: true, subtree: true }); }
        return true;
      };
      let m = 0;
      const rows = () => { try { if (!plain() && ++m < 40) win.setTimeout(rows, 150); } catch (e) { console.log("[output-browser] import dialog: rows: " + e); } };
      rows();
      // For the log: the colours the picker now has at rest and under the pointer.
      let n = 0;
      const report = () => {
        const b = d.querySelector("migration-wizard")?.shadowRoot?.querySelector("#browser-profile-selector");
        if (!b || !b.getBoundingClientRect().width) { if (++n < 40) win.setTimeout(report, 150); return; }
        const cs = win.getComputedStyle(b);
        console.log("[output-browser] import dialog: Output's sheet on; picker at rest " + cs.backgroundColor +
          ", under the pointer " + cs.getPropertyValue("--button-background-color-hover").trim() +
          ", pressed " + cs.getPropertyValue("--button-background-color-active").trim());
      };
      report();
    };
    Services.obs.addObserver(subject => {
      try {
        if (!String(subject?.documentURI || "").startsWith("chrome://browser/content/migration/")) return;
        try { dress(subject); } catch (e) { console.log("[output-browser] import dialog: early: " + e); }
        subject.addEventListener("DOMContentLoaded", () => { try { dress(subject); } catch (e) { console.log("[output-browser] import dialog: " + e); } }, { once: true });
      } catch (e) {}
    }, "document-element-inserted");
  }

  // ---- Output's look (Settings > Appearance) beyond its own pages: Firefox's
  // theme for its own pages and boxes, the colours Firefox hands its menus,
  // fields and pop-ups, the page colour websites are offered, and the
  // highlight colour in Firefox's own pages. Done once for the whole browser;
  // each window and Output page marks itself with look.js.
  function lookEverywhere() {
    if (Services.obLookStarted) return;
    Services.obLookStarted = true;
    const P = Services.prefs, D = P.getDefaultBranch("");
    const THEMES = { dark: "firefox-compact-dark@mozilla.org", light: "firefox-compact-light@mozilla.org", system: "default-theme@mozilla.org" };
    const DARK = {
      "ui.window": "#242424", "ui.windowtext": "#F8F8FF", "ui.-moz-dialog": "#242424", "ui.-moz-dialogtext": "#F8F8FF",
      "ui.field": "#242424", "ui.fieldtext": "#F8F8FF", "ui.menu": "#242424", "ui.menutext": "#F8F8FF",
      "ui.-moz-menuhover": "#333333", "ui.-moz-menuhovertext": "#F8F8FF", "ui.-moz-combobox": "#242424",
      "ui.-moz-comboboxtext": "#F8F8FF", "ui.buttonface": "#2E2E2E", "ui.buttontext": "#F8F8FF", "ui.threedface": "#242424",
      "ui.-moz-headerbar": "#141414", "ui.-moz-headerbartext": "#F8F8FF", "ui.-moz-headerbarinactive": "#141414",
      "ui.-moz-headerbarinactivetext": "#9A9AA2", "ui.highlight": "#4A4A4F", "ui.highlighttext": "#F8F8FF",
      "ui.selecteditem": "#4A4A4F", "ui.selecteditemtext": "#F8F8FF" };
    const LIGHT = {
      "ui.window": "#ECECEF", "ui.windowtext": "#141414", "ui.-moz-dialog": "#ECECEF", "ui.-moz-dialogtext": "#141414",
      "ui.field": "#ECECEF", "ui.fieldtext": "#141414", "ui.menu": "#ECECEF", "ui.menutext": "#141414",
      "ui.-moz-menuhover": "#DCDCE0", "ui.-moz-menuhovertext": "#141414", "ui.-moz-combobox": "#ECECEF",
      "ui.-moz-comboboxtext": "#141414", "ui.buttonface": "#E2E2E6", "ui.buttontext": "#141414", "ui.threedface": "#ECECEF",
      "ui.-moz-headerbar": "#F8F8FF", "ui.-moz-headerbartext": "#141414", "ui.-moz-headerbarinactive": "#F8F8FF",
      "ui.-moz-headerbarinactivetext": "#5E5E66", "ui.highlight": "#C8C8CE", "ui.highlighttext": "#141414",
      "ui.selecteditem": "#C8C8CE", "ui.selecteditemtext": "#141414" };
    const ACCENT_KEYS = ["ui.accentcolor", "ui.-moz-accent-color", "ui.accentcolortext", "ui.-moz-accent-color-foreground"];
    // Earlier versions pinned these as the person's own values; Output owns
    // them now and keeps them as defaults, so they follow the look.
    for (const k of [...Object.keys(DARK), ...ACCENT_KEYS]) { try { if (P.prefHasUserValue(k)) P.clearUserPref(k); } catch (e) {} }
    const dark = () => matchMedia("(prefers-color-scheme: dark)");
    let sheet = null;
    async function apply(why) {
      let theme = P.getStringPref("outputbrowser.look.theme", "dark");
      if (!THEMES[theme]) theme = "dark";
      // Firefox's own pages and boxes: its theme (0 dark, 1 light, 2 the
      // system's). Websites follow it unless Website colours says otherwise.
      const mode = { dark: 0, light: 1, system: 2 }[theme];
      if (theme === "system") { if (P.prefHasUserValue("ui.systemUsesDarkTheme")) P.clearUserPref("ui.systemUsesDarkTheme"); }
      else P.setIntPref("ui.systemUsesDarkTheme", theme === "dark" ? 1 : 0);
      P.setIntPref("browser.theme.toolbar-theme", mode);
      P.setIntPref("browser.theme.content-theme", mode);
      try {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        const addon = await AddonManager.getAddonByID(THEMES[theme]);
        if (addon && !addon.isActive) await addon.enable();
      } catch (e) { log("look: theme: " + e); }
      const isDark = theme === "dark" || (theme === "system" && dark().matches);
      const pal = isDark ? DARK : LIGHT;
      for (const k in pal) D.setStringPref(k, pal[k]);
      // The highlight colour: Ghost means the look's own ink.
      let accent = P.getStringPref("outputbrowser.look.accent", "#f8f8ff").toLowerCase();
      if (!/^#[0-9a-f]{6}$/.test(accent) || accent === "#f8f8ff") accent = isDark ? "#f8f8ff" : "#141414";
      const on = window.obOnColour ? window.obOnColour(accent) : (isDark ? "#141414" : "#f8f8ff");
      D.setStringPref("ui.accentcolor", accent); D.setStringPref("ui.-moz-accent-color", accent);
      D.setStringPref("ui.accentcolortext", on); D.setStringPref("ui.-moz-accent-color-foreground", on);
      // Firefox's own pages (about: pages) take the highlight for their
      // selected items, primary buttons, switches and focus rings.
      const sss = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
      if (sheet && sss.sheetRegistered(sheet, sss.AGENT_SHEET)) sss.unregisterSheet(sheet, sss.AGENT_SHEET);
      // Set on every element, not only the page's root, because Firefox's
      // parts (switches, buttons) set their own copies inside themselves.
      const mix = n => "color-mix(in srgb, " + accent + " " + n + "%, " + on + ")";
      const T = {
        "--color-accent-primary": accent, "--color-accent-primary-hover": mix(85), "--color-accent-primary-active": mix(70),
        "--color-accent-primary-selected": accent,
        "--button-background-color-primary": accent, "--button-background-color-primary-hover": mix(85),
        "--button-background-color-primary-active": mix(70), "--button-border-color-primary": "transparent",
        "--button-text-color-primary": on, "--button-text-color-primary-hover": on, "--button-text-color-primary-active": on,
        "--in-content-primary-button-background": accent, "--in-content-primary-button-background-hover": mix(85),
        "--in-content-primary-button-background-active": mix(70), "--in-content-primary-button-text-color": on,
        "--in-content-accent-color": accent, "--in-content-accent-color-active": mix(70),
        "--focus-outline-color": accent, "--toggle-background-color-pressed": accent,
        "--toggle-background-color-pressed-hover": mix(85), "--toggle-background-color-pressed-active": mix(70),
        "--toggle-border-color-pressed": accent, "--toggle-dot-background-color-on-pressed": on,
        "--checkbox-checked-bgcolor": accent, "--checkbox-checked-color": on, "--checkbox-checked-border-color": accent,
        "--link-color": accent, "--link-color-hover": mix(85), "--link-color-active": mix(70), "--link-color-visited": accent,
        "--in-content-link-color": accent, "--in-content-link-color-hover": mix(85), "--in-content-link-color-active": mix(70),
        "--in-content-link-color-visited": accent };
      const raised = isDark ? "#242424" : "#e2e2e6", ink = isDark ? "#f8f8ff" : "#141414";
      const css = '@-moz-document url-prefix("about:") { :root, :host, * {' +
        Object.entries(T).map(([k, v]) => " " + k + ": " + v + " !important;").join("") +
        ' accent-color: ' + accent + ' !important; } }' +
        // Firefox's diagnostics page: its table's header column in Output's
        // greys, not Firefox's colour.
        ' @-moz-document url-prefix("about:support") { th { background-color: ' + raised + ' !important; color: ' + ink +
        ' !important; border-color: transparent !important; } }';
      sheet = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(css));
      sss.loadAndRegisterSheet(sheet, sss.AGENT_SHEET);
      log("look (" + why + "): " + theme + (theme === "system" ? (isDark ? " (dark now)" : " (light now)") : "") +
        ", highlight " + accent + ", toolbar size " + P.getIntPref("browser.uidensity", 0));
    }
    const run = why => apply(why).catch(e => log("look: " + e));
    run(window.obLookHandedOver ? "window handed over" : "start");
    const KEYS = ["outputbrowser.look.theme", "outputbrowser.look.accent"];
    const obs = { observe: (s, t, k) => run(k.split(".").pop()) };
    for (const k of KEYS) P.addObserver(k, obs);
    // System follows the desktop. This window watches for everyone; when it
    // closes, another open window takes over.
    const mq = dark();
    mq.addEventListener("change", () => { if (P.getStringPref("outputbrowser.look.theme", "dark") === "system") run("desktop changed"); });
    window.addEventListener("unload", () => {
      for (const k of KEYS) P.removeObserver(k, obs);
      Services.obLookStarted = false;
      for (const w of Services.wm.getEnumerator("navigator:browser"))
        if (w !== window && !w.closed && w.obLookEverywhere) { w.obLookHandedOver = true; try { w.obLookEverywhere(); } catch (e) {} break; }
    }, { once: true });
  }
  window.obLookEverywhere = lookEverywhere;

  // ---- Output's own settings (the Output section of Settings) that the
  // window applies as they change.
  function outputSettings() {
    const P = Services.prefs, root = doc.documentElement;
    const apply = why => {
      root.toggleAttribute("ob-no-ring", !P.getBoolPref("outputbrowser.tabs.loadRing", true));
      log("settings applied (" + why + "): tab row " + (P.getBoolPref("outputbrowser.tabs.shown", false) ? "shown" : "folded") +
        ", loading ring " + (root.hasAttribute("ob-no-ring") ? "off" : "on") + ", extensions shown " + shownMost());
    };
    setFolded(P.getBoolPref("outputbrowser.tabs.shown", false));
    apply("window opened");
    const watch = (name, fn) => P.addObserver(name, () => { try { fn(); } catch (e) { log("settings: " + e); } });
    watch("outputbrowser.tabs.shown", () => { setFolded(P.getBoolPref("outputbrowser.tabs.shown", false)); apply("tab row"); });
    watch("outputbrowser.tabs.loadRing", () => apply("loading ring"));
    watch("outputbrowser.extensions.shown", () => { capExtensions(); apply("extensions"); });
  }

  // ---- A loading tab's ring fills with the page's real progress. It never
  // runs backwards; when the page goes quiet without saying how far along it
  // is, it creeps on slowly toward nine tenths, so it never looks stuck, and
  // it closes the circle only when the page is in.
  function loadRings() {
    const C = 31.416, NS = "http://www.w3.org/2000/svg";
    const state = new WeakMap();
    const ringOf = tab => {
      let svg = tab.querySelector(".ob-load");
      if (svg) return svg;
      const stack = tab.querySelector(".tab-icon-stack");
      if (!stack) return null;
      svg = doc.createElementNS(NS, "svg");
      svg.setAttribute("class", "ob-load"); svg.setAttribute("viewBox", "0 0 12 12");
      for (const cls of ["ob-track", "ob-arc"]) {
        const c = doc.createElementNS(NS, "circle");
        c.setAttribute("class", cls); c.setAttribute("cx", "6"); c.setAttribute("cy", "6"); c.setAttribute("r", "5");
        if (cls === "ob-arc") { c.setAttribute("stroke-dasharray", String(C)); c.setAttribute("stroke-dashoffset", String(C)); }
        svg.append(c);
      }
      stack.append(svg);
      return svg;
    };
    const draw = (tab, st) => {
      const arc = ringOf(tab)?.querySelector(".ob-arc");
      if (arc) arc.setAttribute("stroke-dashoffset", String(C * (1 - st.shown)));
    };
    const start = tab => {
      let st = state.get(tab);
      if (st?.timer) return;
      st = { shown: 0, real: 0, timer: 0 };
      state.set(tab, st);
      tab.setAttribute("ob-loading", "true");
      draw(tab, st);
      st.began = Date.now();
      st.timer = setInterval(() => {
        if (!tab.isConnected) { clearInterval(st.timer); return; }
        if (Date.now() - st.began > 20000) { finish(tab, "the 20 s limit"); return; }
        st.shown = Math.max(st.shown, st.real, Math.min(0.9, st.shown + (0.9 - st.shown) * 0.02));
        draw(tab, st);
      }, 100);
    };
    const finish = (tab, why) => {
      const st = state.get(tab);
      if (!st?.timer) return;
      log("load rings: closed by " + why + " after " + ((Date.now() - st.began) / 1000).toFixed(1) + " s, " +
          Math.round(st.shown * 100) + "% shown (" + (tab.label || "").slice(0, 40) + ")");
      clearInterval(st.timer); st.timer = 0;
      st.shown = 1; draw(tab, st);
      setTimeout(() => { if (!state.get(tab)?.timer) tab.removeAttribute("ob-loading"); }, 260);
    };
    const tabOf = browser => gBrowser.getTabForBrowser?.(browser);
    const F = Ci.nsIWebProgressListener;
    gBrowser.addTabsProgressListener({
      onStateChange(browser, wp, req, flags) {
        if (!wp?.isTopLevel) return;
        const tab = tabOf(browser); if (!tab) return;
        if ((flags & F.STATE_START) && (flags & F.STATE_IS_NETWORK)) start(tab);
        // The page's own document finishing counts as in, even when the page
        // keeps streaming afterwards (video sites never go quiet).
        else if ((flags & F.STATE_STOP) && (flags & (F.STATE_IS_NETWORK | F.STATE_IS_WINDOW | F.STATE_IS_DOCUMENT)))
          finish(tab, (flags & F.STATE_IS_NETWORK) ? "network stop" : (flags & F.STATE_IS_WINDOW) ? "window stop" : "document stop");
      },
      onProgressChange(browser, wp, req, curSelf, maxSelf, curTotal, maxTotal) {
        const tab = tabOf(browser), st = tab && state.get(tab);
        if (st && maxTotal > 0) st.real = Math.min(0.99, curTotal / maxTotal);
      },
    });
    // Firefox's own word that the tab has stopped loading closes it too, and a
    // ring that has crept for 20 s with nothing more said closes on its own.
    gBrowser.tabContainer.addEventListener("TabAttrModified", e => {
      if (e.detail?.changed?.includes("busy") && !e.target.hasAttribute("busy")) finish(e.target, "Firefox's busy ending");
    });
    log("load rings: on");
  }

  function groupSizes() {
    const KEY = "ob-small-groups";
    let small = new Set();
    try { small = new Set(JSON.parse(SessionStore.getCustomGlobalValue(KEY) || "[]")); } catch (e) {}
    const save = () => { try { SessionStore.setCustomGlobalValue(KEY, JSON.stringify([...small])); } catch (e) {} };
    const groups = () => [...doc.querySelectorAll("#TabsToolbar tab-group")];
    const refresh = () => {
      for (const g of groups()) {
        g.toggleAttribute("ob-small", small.has(g.id));
        const n = g.tabs ? g.tabs.length : g.querySelectorAll(".tabbrowser-tab").length;
        g.querySelector(".tab-group-label")?.setAttribute("ob-count", String(n));
        // A group with no name still shows a name pill to tap, reading "Group".
        g.querySelector(".tab-group-label")?.toggleAttribute("ob-unnamed", !String(g.label || "").trim());
        // The pill already shows the name; Firefox's "name — Collapsed" tip
        // only covers the group's menu when a finger holds it.
        for (const el of g.querySelectorAll(".tab-group-label, .tab-group-label-container"))
          for (const a of ["tooltiptext", "title"]) if (el.hasAttribute(a)) el.removeAttribute(a);
        g.toggleAttribute("ob-active", !!g.querySelector(".tabbrowser-tab[selected]"));
      }
    };
    for (const ev of ["TabOpen", "TabClose", "TabSelect", "TabGrouped", "TabUngrouped", "TabGroupCreate",
                      "TabGroupCollapse", "TabGroupExpand", "TabGroupRemoved", "TabGroupUpdate"])
      gBrowser.tabContainer.addEventListener(ev, () => setTimeout(refresh, 0));
    setTimeout(refresh, 500);
    // Firefox puts the tip back whenever a group changes: take it off again.
    new MutationObserver(list => {
      for (const m of list) if (m.target.matches?.(".tab-group-label, .tab-group-label-container") && m.target.hasAttribute(m.attributeName))
        m.target.removeAttribute(m.attributeName);
    }).observe(gBrowser.tabContainer, { subtree: true, attributes: true, attributeFilter: ["tooltiptext", "title"] });

    // Which group the menu is for: the one last held or right-clicked.
    let menuGroup = null, heldAt = 0, typedAt = 0;
    // The group's menu, wherever this Firefox keeps it.
    const editorPanel = () => {
      const m = gBrowser.tabGroupMenu;
      return m?.panel || (m?.localName === "panel" ? m : m?.querySelector?.("panel")) ||
        doc.querySelector("#tab-group-editor, [id*='tabGroupEditor' i], [id*='tab-group-editor' i]");
    };
    const editorOpen = () => /open|showing/.test(editorPanel()?.state || "");
    // After a hold, the name box is let go of for a moment however and
    // whenever Firefox focuses it, until a finger touches the menu.
    const noTyping = () => {
      heldAt = Date.now();
      const until = heldAt + 1500;
      const tick = () => {
        if (Date.now() > until || typedAt > heldAt) return;
        for (const tip of doc.querySelectorAll("tooltip")) if (tip.state === "open") tip.hidePopup?.();
        const panel = editorPanel(), f = doc.activeElement;
        if (panel && f && panel.contains(f) && /input|textarea/i.test(f.localName || "") && !gBrowser.tabGroupMenu?.createMode) {
          f.blur(); panel.focus?.();
          log("group menu: name box left unfocused (" + f.localName + ")");
        }
        setTimeout(tick, 40);
      };
      tick();
    };
    doc.addEventListener("pointerdown", e => { if (editorPanel()?.contains(e.target)) typedAt = Date.now(); }, true);
    const strip = gBrowser.tabContainer;
    strip.addEventListener("contextmenu", e => {
      const g = e.target.closest?.("tab-group");
      if (g && e.target.closest(".tab-group-label-container")) {
        menuGroup = g;
        // A long press makes this too, and Firefox opens the group's menu
        // from it: the same rules as a hold (no typing, no tip on top).
        noTyping();
      }
    }, true);
    // A finger held on the name opens the group's menu; the lift that
    // follows doesn't also fold the group.
    let hold = null, swallowClick = false;
    strip.addEventListener("pointerdown", e => {
      // A new press starts clean: a hold whose lift landed on the menu, not
      // the pill, mustn't eat the next tap on the pill.
      swallowClick = false;
      if (e.pointerType !== "touch") return;
      const label = e.target.closest?.(".tab-group-label-container");
      if (!label) return;
      const g = label.closest("tab-group");
      hold = { x: e.screenX, y: e.screenY, timer: setTimeout(() => {
        hold = null; menuGroup = g; swallowClick = true;
        const r = label.getBoundingClientRect();
        noTyping();
        let opened = false;
        try { if (gBrowser.tabGroupMenu?.openEditModal) { gBrowser.tabGroupMenu.openEditModal(g); opened = true; } } catch (err) {}
        if (!opened) label.querySelector(".tab-group-label")?.dispatchEvent(new MouseEvent("contextmenu",
          { bubbles: true, cancelable: true, clientX: r.left + 8, clientY: r.bottom, button: 2 }));
        log("group: hold menu");
      }, 500) };
    }, true);
    window.addEventListener("pointermove", e => {
      if (hold && Math.hypot(e.screenX - hold.x, e.screenY - hold.y) > 10) { clearTimeout(hold.timer); hold = null; }
    }, true);
    const lift = () => { if (hold) { clearTimeout(hold.timer); hold = null; } };
    window.addEventListener("pointerup", lift, true);
    window.addEventListener("pointercancel", lift, true);
    strip.addEventListener("click", e => {
      if (swallowClick && e.target.closest?.(".tab-group-label-container")) {
        e.stopPropagation(); e.preventDefault(); swallowClick = false;
      }
    }, true);

    // Folding a group hides all of its tabs. If the page you're on is one of
    // them, you move first to the nearest tab outside the group (the one
    // after it, else the one before); if every tab is in the group, a new
    // tab opens outside it so the group can still fold.
    // Folding a group with the tab you're on keeps that tab in the row (the
    // other tabs tuck away behind the name pill); you stay on your page.
    const leaveGroup = g => {
      const sel = gBrowser.selectedTab;
      setTimeout(() => log("group: folded" + (sel?.group === g ? ", the tab you're on stays shown" : "") +
        (gBrowser.selectedTab !== sel ? " (Firefox moved you to another tab)" : "")), 0);
      // For the self-check: what each of its tabs looks like once folded.
      setTimeout(() => {
        try {
          const lbl = g.querySelector(".tab-group-label");
          log("group: folded look: collapsed=" + g.collapsed + " attr=" + g.hasAttribute("collapsed") +
            " label " + Math.round(lbl?.getBoundingClientRect().width || 0) + "px count=" + lbl?.getAttribute("ob-count") +
            "; tabs " + g.tabs.map(t => { const cs = getComputedStyle(t); return (t.selected ? "*" : "") + cs.display + "/" + cs.visibility + "/" +
              Math.round(t.getBoundingClientRect().width) + "px"; }).join(" ") +
            "; Firefox " + Services.appinfo.version);
        } catch (e) { log("group: folded look: " + e); }
      }, 400);
    };
    // A tap anywhere on the group's mark (the dot's whole 24 by 32 px square,
    // or the name pill) folds or opens it. The tap is handled here, not left
    // to Firefox, whose own target is only the 12 px dot itself.
    strip.addEventListener("click", e => {
      if (e.button !== 0 || e.defaultPrevented) return;
      const label = e.target.closest?.(".tab-group-label-container");
      const g = label?.closest("tab-group");
      if (!g) {
        const inGroup = e.target.closest?.("tab-group");
        if (inGroup && !e.target.closest?.(".tabbrowser-tab"))
          log("group: tap missed the mark, on " + e.target.localName + "." + (e.target.className || ""));
        return;
      }
      e.preventDefault(); e.stopPropagation();
      const fold = !g.collapsed;
      g.collapsed = fold;
      if (!fold) log("group: opened"); // folding logs from TabGroupCollapse
    }, true);
    // Folded some other way (keyboard, menu, restored): the same rule.
    strip.addEventListener("TabGroupCollapse", e => {
      const g = e.target.closest?.("tab-group") || e.target;
      setTimeout(() => leaveGroup(g), 0);
    });
    // A tab put into a folded group opens the group, so the tab stays in view
    // instead of seeming to close.
    const openFor = (g, why) => {
      if (!g || g.localName !== "tab-group") return;
      // Once Firefox has finished placing the tab: it may fold the group
      // again as it settles, so look twice.
      for (const ms of [0, 250]) setTimeout(() => {
        if (!g.collapsed && !g.hasAttribute("collapsed")) return;
        g.collapsed = false; g.removeAttribute("collapsed");
        log("group: opened, a tab joined it while folded (" + why + ", " + ms + " ms); now collapsed=" + g.collapsed);
      }, ms);
    };
    gBrowser.tabContainer.addEventListener("TabGrouped", e => {
      const t = e.target;
      const g = (e.detail?.localName === "tab-group" && e.detail) || (t.localName === "tab-group" && t) ||
        t.group || t.closest?.("tab-group") || (e.detail?.group);
      log("group: a tab joined " + (g ? "'" + (g.label || "") + "' collapsed=" + g.collapsed : "an unknown group"));
      openFor(g, "event");
    });
    // A pinned tab can't sit in a group, and Firefox leaves it where it was
    // when asked: it's unpinned first, then it joins.
    for (const name of ["moveTabToGroup", "moveTabsToGroup", "addTabGroup"]) {
      const orig = gBrowser[name];
      if (typeof orig !== "function" || orig.__ob) continue;
      const wrapped = function (first, ...rest) {
        const list = Array.isArray(first) ? first : [first];
        const pinned = list.filter(t => t && t.pinned);
        for (const t of pinned) gBrowser.unpinTab(t);
        if (pinned.length) log("group: " + pinned.length + " pinned tab(s) unpinned to join a group");
        const out = orig.call(this, first, ...rest);
        const g = (rest[0]?.localName === "tab-group" && rest[0]) || (out?.localName === "tab-group" && out) || list[0]?.group;
        log("group: " + name + " (" + list.length + " tab(s))");
        openFor(g, name);
        return out;
      };
      wrapped.__ob = true;
      gBrowser[name] = wrapped;
    }
    // "Add tab to group" also lists groups saved away (closed); a tab sent
    // to one leaves the window with it and seems to close. Only the groups
    // open in a window are offered.
    doc.addEventListener("popupshowing", e => {
      const menu = e.target;
      if (!/moveTabToGroup/i.test(menu.id || "")) return;
      let savedIds = new Set();
      try { savedIds = new Set((window.SessionStore?.getSavedTabGroups?.() || []).map(x => x.id)); } catch (err) {}
      let hidden = 0;
      for (const item of menu.querySelectorAll("menuitem")) {
        const id = item.getAttribute("tab-group-id") || item.dataset?.tabGroupId || "";
        if (!id) continue;
        let grp = null;
        for (const w of Services.wm.getEnumerator("navigator:browser"))
          grp = grp || w.gBrowser?.getTabGroupById?.(id) || w.document.getElementById(id) ||
            [...(w.gBrowser?.tabGroups || [])].find(x => x.id === id);
        // Only a group Firefox lists as saved away, and open in no window,
        // is left out; anything else (a group just made, on a shelf, in
        // another window) stays.
        const open = !!grp || !savedIds.has(id);
        item.hidden = !open;
        // A group with no name is "Group" here as on its pill.
        if (grp && !String(grp.label || "").trim()) item.setAttribute("label", "Group");
        if (!open) hidden++;
      }
      // A heading or rule left with nothing under it goes too.
      for (const extra of menu.querySelectorAll("menuseparator, .tab-group-saved-header, [id*='saved' i]")) {
        if (extra.localName === "menuitem" && extra.getAttribute("tab-group-id")) continue;
        if (hidden && /saved/i.test(extra.id || extra.className || "")) extra.hidden = true;
      }
      // Every group open in this window is offered, even one Firefox's own
      // list skipped: it goes after the groups already listed.
      try {
        const ctx = window.TabContextMenu?.contextTab || gBrowser.selectedTab;
        const tabs = ctx?.multiselected ? gBrowser.selectedTabs : [ctx];
        const listed = new Set([...menu.querySelectorAll("menuitem[tab-group-id]")].filter(i => !i.hidden).map(i => i.getAttribute("tab-group-id")));
        for (const old of menu.querySelectorAll(".ob-added-group")) old.remove();
        const after = [...menu.querySelectorAll("menuitem[tab-group-id]")].filter(i => !i.hidden).pop();
        let added = 0;
        for (const g of gBrowser.tabGroups || []) {
          if (listed.has(g.id) || tabs.every(t => t?.group === g)) continue;
          const item = doc.createXULElement("menuitem");
          item.className = "ob-added-group " + (after?.className || "");
          item.setAttribute("label", String(g.label || "").trim() || "Group");
          item.setAttribute("tab-group-id", g.id);
          item.addEventListener("command", ev => {
            ev.stopPropagation();
            gBrowser.moveTabsToGroup ? gBrowser.moveTabsToGroup(tabs, g) : tabs.forEach(t => gBrowser.moveTabToGroup(t, g));
            log("group menu: moved " + tabs.length + " tab(s) to '" + (g.label || "") + "'");
          });
          if (after) after.after(item); else menu.appendChild(item);
          added++;
        }
        if (added) log("group menu: " + added + " open group(s) Firefox left out were added");
      } catch (err) { log("group menu: adding open groups: " + err); }
      log("group menu: " + hidden + " saved group(s) left out of Add tab to group; items " +
        [...menu.children].map(i => i.localName[0] + ":" + (i.getAttribute("label") || "").slice(0, 12) + "[" +
          [...i.attributes].map(a => a.name).filter(n => !/^(label|class|style)$/.test(n)).join(",") + "]" + (i.hidden ? "-" : "")).join(" "));
    });
    // A tab selected inside a folded group (from the menu or a link) opens it.
    strip.addEventListener("TabSelect", e => {
      const g = e.target.group;
      if (g && g.collapsed) { g.collapsed = false; log("group: opened for the tab you went to"); }
    });

    // Holding a group's pill opens its menu to act on it, not to type: the
    // name box isn't focused, so the on-screen keyboard stays down. A tap
    // in the box still focuses it. A group just made still starts in it.
    const editorOf = n => n?.closest?.("panel, [id*='tab-group-editor' i], [id*='tabGroupEditor' i]");
    doc.addEventListener("focusin", e => {
      if (!heldAt || Date.now() - heldAt > 1500) return;
      const f = e.target, panel = editorOf(f);
      if (!panel || !/tab-group-editor|tabGroupEditor/i.test(panel.id || "")) return;
      if (gBrowser.tabGroupMenu?.createMode) return;
      if (!/input|textarea/i.test(f.localName || "")) return;
      setTimeout(() => { f.blur(); log("group menu: name box left unfocused (" + f.localName + ")"); }, 0);
    }, true);
    // While the held menu is up, the pill's "name, Expanded" tip stays away.
    doc.addEventListener("popupshowing", e => {
      if (e.target.localName !== "tooltip") return;
      if ((heldAt && Date.now() - heldAt < 1500) || editorOpen()) e.preventDefault();
    }, true);
    // The row in the group's menu.
    doc.addEventListener("popupshowing", e => {
      const panel = e.target;
      if (!/tab-group-editor|tabGroupEditor/i.test(panel.id || "")) return;
      const g = (gBrowser.tabGroupMenu?.activeGroup) || menuGroup;
      let row = panel.querySelector("#ob-group-small");
      if (!row) {
        const first = panel.querySelector("toolbarbutton, .subviewbutton, button");
        if (!first) { log("group menu: no rows found"); return; }
        row = doc.createXULElement("toolbarbutton");
        row.id = "ob-group-small";
        row.className = first.className;
        row.addEventListener("command", () => {
          const grp = row._group;
          if (!grp) return;
          small.has(grp.id) ? small.delete(grp.id) : small.add(grp.id);
          save(); refresh();
          log("group: " + (small.has(grp.id) ? "smaller" : "full-size") + " tabs");
          panel.hidePopup?.();
        });
        first.parentNode.insertBefore(row, first);
        const sep = doc.createXULElement("toolbarseparator");
        first.parentNode.insertBefore(sep, first);
      }
      row._group = g;
      row.setAttribute("label", g && small.has(g.id) ? "Full-size tabs" : "Smaller tabs");
      log("group menu shown" + (g ? "" : " (group not known)"));
    }, true);
  }


  // ---- A tab pulled out into its own window.
  // Its row shows one card in place of the logo; tapping it merges the tab
  // back into the tabs of the window it came from (or, if that one has
  // closed, the browser window used last). Once the window holds more than
  // one tab it is a browser window like any other, with the logo and count.
  const PULLED = "ob-pulled";
  function markPullOuts() {
    const wrap = name => {
      const orig = gBrowser[name];
      if (typeof orig !== "function" || orig.__ob) return;
      gBrowser[name] = function (...args) {
        log("pull-out asked: " + name);
        const win = orig.apply(this, args);
        try {
          if (win) {
            win.obPulledFrom = window;
            const mark = () => { try { SessionStore.setCustomWindowValue(win, PULLED, "1"); } catch (e) {} };
            if (win.gBrowserInit?.delayedStartupFinished) mark();
            else win.addEventListener("load", () => setTimeout(mark, 0), { once: true });
            log("pulled out: " + name);
          }
        } catch (e) { log("pull mark: " + e); }
        return win;
      };
      gBrowser[name].__ob = true;
    };
    wrap("replaceTabWithWindow");
    wrap("replaceTabsWithWindow");
  }
  function isPulled() {
    if (window.obPulledFrom) return true;
    try { return SessionStore.getCustomWindowValue(window, PULLED) === "1"; } catch (e) { return false; }
  }
  function updateSingle() {
    const b = doc.getElementById("ob-tabs");
    if (!b) return;
    const one = isPulled() && gBrowser.tabs.length === 1;
    if (one === b.hasAttribute("ob-single")) return;
    b.toggleAttribute("ob-single", one);
    if (one) { setFolded(false); b.setAttribute("tooltiptext", "Back to the browser's tabs"); }
    else updateCount();
    // A window that has grown past one tab stays a browser window of its own.
    if (!one && isPulled() && gBrowser.tabs.length > 1) {
      window.obPulledFrom = null;
      try { SessionStore.deleteCustomWindowValue(window, PULLED); } catch (e) {}
      log("pulled-out window now holds " + gBrowser.tabs.length + " tabs: a browser window of its own");
    }
  }
  function mergeBack() {
    const isOpenBrowser = w => w && w !== window && !w.closed && w.gBrowser &&
      PrivateBrowsingUtils.isWindowPrivate(w) === PrivateBrowsingUtils.isWindowPrivate(window);
    let target = isOpenBrowser(window.obPulledFrom) ? window.obPulledFrom : null;
    if (!target) {
      for (const w of Services.wm.getZOrderDOMWindowEnumerator?.("navigator:browser", true) ||
                      Services.wm.getEnumerator("navigator:browser"))
        if (isOpenBrowser(w)) { target = w; break; }
    }
    if (!target) {
      log("merge: no other browser window; this one stays");
      window.obPulledFrom = null;
      try { SessionStore.deleteCustomWindowValue(window, PULLED); } catch (e) {}
      doc.getElementById("ob-tabs")?.removeAttribute("ob-single");
      updateCount();
      return;
    }
    const tab = gBrowser.selectedTab;
    let moved = null;
    try { moved = target.gBrowser.adoptTab(tab, { selectTab: true }); } catch (e) {}
    if (!moved) { try { moved = target.gBrowser.adoptTab(tab, target.gBrowser.tabs.length, true); } catch (e) { log("merge: " + e); } }
    log("merge: " + (moved ? "tab went back to its browser window" : "tab could not move"));
    if (moved) target.focus();
  }

  // ---- the new tab page: our organiser, never Firefox Home.
  // Firefox can put its own page back after we set ours (its built-in New Tab
  // add-on starts after the first window), so ours is set again whenever the
  // address changes away from it, and each step is logged.
  function holdNewTabPage() {
    try {
      const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
      // What new tabs (and new windows) show: Settings > General > New tabs.
      // Empty means Output's own page.
      const want = () => Services.prefs.getStringPref("outputbrowser.newtab.url", "").trim() || NEWTAB;
      window.obNewTabWanted = want;
      const put = why => {
        if (AboutNewTab.newTabURL === want()) return;
        AboutNewTab.newTabURL = want();
        log("new tab page: ours (" + why + "), now " + AboutNewTab.newTabURL);
      };
      put("window opened");
      if (!AboutNewTab.__obHeld) {
        AboutNewTab.__obHeld = true;
        let again = 0;
        Services.prefs.addObserver("outputbrowser.newtab.url", () => put("setting changed"));
        Services.obs.addObserver((s, t, url) => {
          if (url === want()) return;
          if (++again > 20) { log("new tab page: Firefox keeps changing it (" + url + "); left"); return; }
          log("new tab page: Firefox set " + url);
          Services.tm.dispatchToMainThread(() => put("put back"));
        }, "newtab-url-changed");
      }
      if (window.gInitialPages) for (const u of [START, NEWTAB]) if (!gInitialPages.includes(u)) gInitialPages.push(u);
      // start.html opened plainly (the home page, an old session) shows the
      // new tab page in its place.
      if (!window.__obStartToNewTab) {
        window.__obStartToNewTab = true;
        gBrowser.addTabsProgressListener({
          onLocationChange(browser, wp, req, loc) {
            if (!wp?.isTopLevel || !plainStart(loc?.spec || "")) return;
            Services.tm.dispatchToMainThread(() => {
              try {
                browser.fixupAndLoadURIString(want(), { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
                  loadFlags: Ci.nsIWebNavigation.LOAD_FLAGS_REPLACE_HISTORY });
                log("start page: shows the new tab page");
              } catch (e) { log("start page: " + e); }
            });
          },
        });
      }
    } catch (e) { log("new tab page: " + e); }
  }

  // A restart brings the last session's tabs back, and Firefox also opens a
  // fresh start page with them (first or last, depending on timing). That
  // unused start page goes, and the tab you were on is shown again, so a
  // restart never adds a start tab. Only a start page nobody used, not
  // pinned or in a group, in a window with other tabs; and only the first
  // one that was there when the session came back or opened in the 5 seconds after.
  function dropStartTabAfterRestore() {
    if (Services.__obRestoreWatch) return;
    Services.__obRestoreWatch = true;
    const fresh = t => {
      const b = t.linkedBrowser, spec = b?.currentURI?.spec || "";
      const hist = b?.browsingContext?.sessionHistory?.count ?? b?.sessionHistory?.count ?? 1;
      return isStart(spec) && hist <= 1 && !t.pinned && !t.group;
    };
    const tidy = (w, t, why) => {
      const gb = w.gBrowser;
      if (!gb || w.__obStartDropped || gb.tabs.length < 2 || !fresh(t)) return false;
      if (!gb.tabs.some(o => o !== t && !fresh(o))) return false;
      const wasShown = gb.selectedTab === t;
      const back = wasShown ? [...gb.tabs].filter(o => o !== t).sort((x, y) => (y.lastAccessed || 0) - (x.lastAccessed || 0))[0] : null;
      w.__obStartDropped = true;
      gb.removeTab(t, { animate: false });
      if (back) gb.selectedTab = back;
      log("start: the extra start page went (" + why + "), the last session's tabs are back");
      return true;
    };
    let ran = false;
    const done = () => {
      if (ran) return;
      ran = true;
      try { Services.obs.removeObserver(done, "sessionstore-windows-restored"); } catch (e) {}
      log("start: the session is back");
      said("session back");
      const until = Date.now() + 5000;
      for (const w of Services.wm.getEnumerator("navigator:browser")) {
        const gb = w.gBrowser; if (!gb) continue;
        // Only tabs there when the session came back, or opened in the 5 s
        // after: a new tab you open later is never taken for the extra page.
        const known = new Set(gb.tabs);
        // The newest start page first: the session's own come back older.
        const now = [...gb.tabs].filter(fresh).sort((x, y) => gb.tabs.indexOf(y) - gb.tabs.indexOf(x));
        if (now.length && tidy(w, now[0], "with the session")) continue;
        const onOpen = e => {
          if (Date.now() > until || w.__obStartDropped) { gb.tabContainer.removeEventListener("TabOpen", onOpen); return; }
          const t = e.target;
          known.add(t);
          w.setTimeout(() => tidy(w, t, "after the session"), 400);
        };
        gb.tabContainer.addEventListener("TabOpen", onOpen);
        w.setTimeout(() => gb.tabContainer.removeEventListener("TabOpen", onOpen), 5200);
        // One more look once things settle, for a page that was already open
        // but still loading when the session came back.
        // A start page still waiting to load (Firefox restored it lazily,
        // behind the others) is never one you opened: a tab you open loads
        // at once. It can arrive well after the session says it's back.
        for (const ms of [1500, 5000, 10000, 20000, 30000]) w.setTimeout(() => {
          const late = [...gb.tabs].filter(t => (known.has(t) || (t.hasAttribute("pending") && !t.selected)) && fresh(t))
            .sort((x, y) => gb.tabs.indexOf(y) - gb.tabs.indexOf(x));
          if (late.length) tidy(w, late[0], "once settled, " + ms + " ms");
        }, ms);
      }
    };
    Services.obs.addObserver(done, "sessionstore-windows-restored");
    // Already back by the time this window's code ran: go now. The window
    // has SessionStore as its own global; the module moved between versions.
    try {
      const SS = window.SessionStore;
      if (SS && SS.promiseAllWindowsRestored) SS.promiseAllWindowsRestored.then(() => window.setTimeout(done, 0));
      else log("start: no SessionStore in this window");
    } catch (e) { log("start: " + e); }
    // What the tabs are at each moment of a start, for the self-check.
    const said = why => {
      for (const w of Services.wm.getEnumerator("navigator:browser")) {
        const gb = w.gBrowser; if (!gb) continue;
        log("start tabs (" + why + "): " + [...gb.tabs].map((t, i) => {
          const b = t.linkedBrowser, spec = b?.currentURI?.spec || "";
          const hist = b?.browsingContext?.sessionHistory?.count ?? b?.sessionHistory?.count ?? "?";
          return i + (t === gb.selectedTab ? "*" : "") + ":" + (isStart(spec) ? "start" : spec.slice(0, 24)) + "/h" + hist +
            (t.pinned ? "/pin" : "") + (t.group ? "/grp" : "") + (t.hasAttribute("pending") ? "/lazy" : "");
        }).join(" "));
      }
    };
    for (const ms of [0, 1500, 5000, 12000]) window.setTimeout(() => said("window +" + ms + " ms"), ms);
    const opened = e => {
      const i = gBrowser.tabs.indexOf(e.target);
      window.setTimeout(() => log("start: a tab opened at " + i + ", now " + (e.target.linkedBrowser?.currentURI?.spec || "").slice(0, 60)), 300);
    };
    gBrowser.tabContainer.addEventListener("TabOpen", opened);
    window.setTimeout(() => gBrowser.tabContainer.removeEventListener("TabOpen", opened), 15000);
  }

  // The address results' edges, measured once per window the first time the
  // results open: where the field, the panel and a row's highlight sit.
  function measureResults() {
    const ub = doc.getElementById("urlbar");
    if (!ub) return;
    let done = false;
    new MutationObserver(() => {
      if (done || !ub.hasAttribute("open")) return;
      setTimeout(() => {
        if (done) return;
        const r = sel => { const e = sel && (typeof sel === "string" ? doc.querySelector(sel) : sel); if (!e) return "none";
          const b = e.getBoundingClientRect(); return Math.round(b.left) + "-" + Math.round(b.right); };
        const row = doc.querySelector(".urlbarView-row[selected] > .urlbarView-row-inner, .urlbarView-row-inner[selected]") ||
                    doc.querySelector(".urlbarView-row > .urlbarView-row-inner");
        if (!row) return;
        done = true;
        log("address results edges (x from-to): pill " + r("#urlbar-container") + ", field " + r(ub.querySelector(".urlbar-background, #urlbar-background")) + ", box " + r(ub.querySelector(".urlbar-input-container, #urlbar-input-container")) + ", urlbar " + r(ub) + ", panel " + r(".urlbarView") +
            ", body " + r(".urlbarView-body-inner") + ", results " + r(".urlbarView-results") + ", row " + r(row.parentNode) + ", highlight " + r(row));
      }, 150);
    }).observe(ub, { attributes: true, attributeFilter: ["open", "popover-open"] });
  }
  // A window restored at a size made for a larger screen (the BenQ) onto a
  // smaller one (the Tablet's own) shrinks to fit the screen it opened on.
  function fitScreen(why) {
    try {
      if (window.windowState !== window.STATE_NORMAL) return;
      const aw = screen.availWidth, ah = screen.availHeight, w = window.outerWidth, h = window.outerHeight;
      if (!aw || !ah || (w <= aw && h <= ah)) return;
      const nw = Math.min(w, aw), nh = Math.min(h, ah);
      window.resizeTo(nw, nh);
      log("window fitted to its screen (" + why + "): " + w + "x" + h + " -> " + nw + "x" + nh + " on " + aw + "x" + ah);
    } catch (e) { log("fit screen: " + e); }
  }

  // The organiser's browser side (organiser.js): it reads and changes the
  // real bookmarks for the page.
  function loadOrganiser() {
    try {
      window.obStartURL = START;
      Services.scriptloader.loadSubScript("resource://outputbrowser/organiser.js", window);
    } catch (e) { log("organiser: " + e); }
    try { Services.scriptloader.loadSubScript("resource://outputbrowser/surface.js", window); }
    catch (e) { log("surface: " + e); }
  }
  window.obOpenOrganiser = () => {
    const tab = gBrowser.tabs.find(t => t.linkedBrowser?.currentURI?.spec?.startsWith(SAVED));
    if (tab) gBrowser.selectedTab = tab;
    else gBrowser.selectedTab = gBrowser.addTrustedTab(SAVED);
    log("menu: All saved sites opened");
  };

  // ---- start page and search
  async function startPageAndSearch() {
    holdNewTabPage();
    try { dropStartTabAfterRestore(); } catch (e) { log("start: " + e); }
    loadOrganiser();
    // Our start page shows an empty address, as a new tab should.
    if (window.gInitialPages) for (const u of [START, NEWTAB]) if (!gInitialPages.includes(u)) gInitialPages.push(u);
    try {
      let search = Services.search;
      for (const url of ["moz-src:///toolkit/components/search/SearchService.sys.mjs",
                         "resource://gre/modules/SearchService.sys.mjs"]) {
        if (search) break;
        try {
          const m = ChromeUtils.importESModule(url);
          search = m.SearchService?.prototype ? null : m.SearchService;
        } catch (e) {}
      }
      if (!search) { log("search engine: left to the policy file"); return; }
      // Output's own pages reach the search engines through the window.
      window.obSearch = search;
      await search.init();
      // DuckDuckGo is the default once, on a profile's first start; a
      // search engine picked in Settings afterwards is kept.
      const ONCE = "outputbrowser.search.defaultSet";
      const ddg = (await search.getVisibleEngines()).find(e => /duckduckgo/i.test(e.name));
      if (ddg && !Services.prefs.getBoolPref(ONCE, false)) {
        if ((await search.getDefault())?.name !== ddg.name)
          await search.setDefault(ddg, Ci.nsISearchService.CHANGE_REASON_USER);
        Services.prefs.setBoolPref(ONCE, true);
      }
      log("search engine: " + (await search.getDefault())?.name);
    } catch (e) { log("search engine: " + e); }
  }

  // ---- Default browser: Firefox asks the desktop whether "firefox" is the
  // default, so Settings said Output wasn't, and its Make default button set
  // the system's Firefox. Both now ask about and set Output's own launcher.
  function defaultBrowserIsOutput() {
    const ID = "output-browser-gecko.desktop";
    let ShellService;
    for (const url of ["moz-src:///browser/components/shell/ShellService.sys.mjs",
                       "resource:///modules/ShellService.sys.mjs"]) {
      try { ShellService = ChromeUtils.importESModule(url).ShellService; if (ShellService) break; } catch (e) {}
    }
    if (!ShellService || ShellService.obDefault) return;
    // The desktop's own default-apps lists, read as the desktop reads them:
    // its own list (kde-mimeapps.list on Plasma) first, then mimeapps.list.
    // Firefox's own lookup answered nothing here, so the files are read.
    const readText = path => {
      try {
        const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
        f.initWithPath(path);
        if (!f.exists()) return "";
        const fs = Cc["@mozilla.org/network/file-input-stream;1"].createInstance(Ci.nsIFileInputStream);
        fs.init(f, -1, 0, 0);
        const ss = Cc["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
        ss.init(fs);
        const t = ss.read(ss.available());
        ss.close(); fs.close();
        return t;
      } catch (e) { return ""; }
    };
    const app = () => {
      const env = Services.env;
      const conf = env.get("XDG_CONFIG_HOME") || env.get("HOME") + "/.config";
      const desks = (env.get("XDG_CURRENT_DESKTOP") || "").toLowerCase().split(":").filter(Boolean);
      for (const name of [...desks.map(d => d + "-mimeapps.list"), "mimeapps.list"]) {
        let sec = "";
        for (const line of readText(conf + "/" + name).split("\n")) {
          if (line.startsWith("[")) { sec = line.trim(); continue; }
          if (sec === "[Default Applications]" && line.startsWith("x-scheme-handler/https="))
            return line.slice(23).split(";")[0].trim() || "none";
        }
      }
      return "none";
    };
    const ours = () => app() === ID;
    ShellService.obDefault = true;
    ShellService.isDefaultBrowser = () => ours();
    ShellService.setDefaultBrowser = () => {
      for (const dir of ["/usr/bin", "/usr/local/bin", "/bin"]) {
        const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
        f.initWithPath(dir + "/xdg-mime");
        if (!f.exists()) continue;
        const p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
        p.init(f);
        p.run(true, ["default", ID, "x-scheme-handler/http", "x-scheme-handler/https",
                     "text/html", "application/xhtml+xml"], 6);
        log("default browser: set to Output, now " + (ours() ? "ours" : "not ours"));
        return;
      }
      log("default browser: xdg-mime missing, nothing set");
    };
    log("default browser: " + (ours() ? "Output" : "another browser, " + app()));
  }

  onReady(() => {
    try { buildRow(); } catch (e) { log("row: " + e); }
    try { keepExtensionsInPlace(); } catch (e) { log("extensions: " + e); }
    try { trimMenu(); } catch (e) { log("menu: " + e); }
    try { holdTabs(); } catch (e) { log("tab menu: " + e); }
    try { favoritesEverywhere(); } catch (e) { log("favorites: " + e); }
    try { measureResults(); } catch (e) { log("results edges: " + e); }
    for (const ms of [300, 1200, 3000]) setTimeout(() => fitScreen("start, " + ms + " ms"), ms);
    try { loadRings(); } catch (e) { log("load rings: " + e); }
    try { outputSettings(); } catch (e) { log("settings: " + e); }
    try { Services.scriptloader.loadSubScript("resource://outputbrowser/look.js", window); } catch (e) { log("look: " + e); }
    try { lookEverywhere(); } catch (e) { log("look: " + e); }
    try { importDialogLook(); } catch (e) { log("import dialog: " + e); }
    try { ChromeUtils.importESModule("resource://outputbrowser/boxes.sys.mjs").startBoxes(); } catch (e) { log("boxes: " + e); }
    try { Services.scriptloader.loadSubScript("resource://outputbrowser/boxes.js", window); } catch (e) { log("boxes: " + e); }
    try { joinTabs(); } catch (e) { log("joined tab: " + e); }
    try { watchClosing(); } catch (e) { log("closing: " + e); }
    try { defaultBrowserIsOutput(); } catch (e) { log("default browser: " + e); }
    try { Services.scriptloader.loadSubScript("resource://outputbrowser/sheet.js", window); } catch (e) { log("sheet: " + e); }
    try { Services.scriptloader.loadSubScript("resource://outputbrowser/tabrow.js", window); } catch (e) { log("tab row: " + e); }
    startPageAndSearch().then(() => setTimeout(placeholder, 300));
    placeholder();
    // For the self-check: say when the menu opens and closes.
    doc.addEventListener("popupshown", e => {
      if (e.target.id === "appMenu-popup" || e.target.id === "unified-extensions-panel") {
        const r = e.target.getBoundingClientRect();
        log(e.target.id + " shown at " + Math.round(r.x) + "," + Math.round(r.y) + " size " +
            Math.round(r.width) + "x" + Math.round(r.height));
      }
    }, true);
    doc.addEventListener("popuphidden", e => {
      if (e.target.id === "appMenu-popup" || e.target.id === "unified-extensions-panel")
        log(e.target.id + " hidden");
    }, true);
    updateCount();
    for (const ev of ["TabOpen", "TabClose", "TabShow", "TabHide"])
      gBrowser.tabContainer.addEventListener(ev, () => setTimeout(updateCount, 0));
    // Firefox holds tab widths after a close until the pointer leaves the
    // strip, which leaves + stranded; let the strip settle straight away. If a
    // closing tab is still there a moment later, finish its close.
    gBrowser.tabContainer.addEventListener("TabClose", () => setTimeout(() => {
      const tc = gBrowser.tabContainer;
      try { (tc._unlockTabSizing || tc.unlockTabSizing)?.call(tc, { instant: true }); } catch (e) {}
      setTimeout(() => {
        const stuck = [...doc.querySelectorAll(".tabbrowser-tab")].filter(t =>
          t.closing || t.hasAttribute("closing") || !t.hasAttribute("fadein"));
        for (const t of stuck)
          t.dispatchEvent(new TransitionEvent("transitionend", { propertyName: "max-width", bubbles: true }));
        log("after close: " + describeStrip() + (stuck.length ? " (finished " + stuck.length + " stuck close)" : ""));
      }, 450);
    }, 0));
    // Groups sit at the left of the strip, after any pinned tabs; loose tabs
    // follow them. A loose tab that lands ahead of a group moves to the end,
    // keeping the loose tabs in their order.
    let ordering = false;
    // It never chases its own moves, and if Firefox keeps a tab where it is
    // (the order is the same after a pass), it stops for that order rather
    // than trying again and again.
    let stuck = "", timer = 0, passes = [], paused = false;
    const order = tabs => tabs.map(t => (t.group ? "g" + t.group.id : "t") + ":" + (t.linkedPanel || "")).join(",");
    // Every tab is one size, the open one too, so choosing a tab never moves
    // the row. Only once the others are down to their icons does the open
    // tab keep room for its name (the strip gets ob-crowded).
    const crowdCheck = () => {
      const sel = gBrowser.selectedTab;
      const others = [...gBrowser.tabs].filter(t => t !== sel && !t.pinned && !t.closing && !t.group && !t.hidden);
      const crowded = others.length > 0 && others.some(t => t.getBoundingClientRect().width <= 64);
      // The open tab inside a group takes the same width as a loose tab, so
      // grouped and loose tabs match (the group itself never shrinks).
      if (others.length) {
        const w = Math.round(others[0].getBoundingClientRect().width);
        const now = parseInt(gBrowser.tabContainer.style.getPropertyValue("--ob-tab-w")) || 0;
        if (w > 0 && Math.abs(w - now) > 1) gBrowser.tabContainer.style.setProperty("--ob-tab-w", w + "px");
      } else gBrowser.tabContainer.style.removeProperty("--ob-tab-w");
      if (crowded !== gBrowser.tabContainer.hasAttribute("ob-crowded")) {
        gBrowser.tabContainer.toggleAttribute("ob-crowded", crowded);
        log("tabs: " + (crowded ? "crowded, the open tab keeps its name" : "room for every tab"));
      }
    };
    new ResizeObserver(() => requestAnimationFrame(crowdCheck)).observe(gBrowser.tabContainer);
    for (const ev of ["TabOpen", "TabClose", "TabSelect"])
      gBrowser.tabContainer.addEventListener(ev, () => setTimeout(crowdCheck, 300));
    // + lives at the right end of the strip (Firefox's own new tab button,
    // put back there if it was moved away).
    try {
      if (CustomizableUI.getPlacementOfWidget("new-tab-button")?.area !== "TabsToolbar")
        CustomizableUI.addWidgetToArea("new-tab-button", "TabsToolbar");
    } catch (e) { log("new tab button: " + e); }
    // The mouse wheel and a touchpad scroll a crowded strip sideways.
    gBrowser.tabContainer.addEventListener("wheel", e => {
      const asb = gBrowser.tabContainer.arrowScrollbox;
      if (!asb || !gBrowser.tabContainer.hasAttribute("overflow")) return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!d) return;
      const px = e.deltaMode === 1 ? d * 32 : e.deltaMode === 2 ? d * 400 : d;
      asb.scrollbox.scrollLeft += px;
      e.preventDefault(); e.stopPropagation();
    }, { capture: true, passive: false });
    // Ctrl+Shift+L's layout line names where the strip meets the page's edges.
    window.obDescribeEdges = () => {
      const page = doc.getElementById("tabbrowser-tabbox")?.getBoundingClientRect();
      const first = gBrowser.tabs[0]?.querySelector(".tab-background")?.getBoundingClientRect();
      const plus = doc.querySelector("#new-tab-button .toolbarbutton-icon")?.getBoundingClientRect();
      return page ? "strip edges: first tab " + Math.round((first?.left ?? 0) - page.left) + " px from the page's left, + " +
        Math.round(page.right - (plus?.right ?? 0)) + " px from its right" : "";
    };
    // No hover card or tooltip pops up under a tab: the tab shows its name,
    // and the hover card was a second, larger copy of it.
    window.addEventListener("popupshowing", e => {
      const id = e.target?.id || "";
      if (id === "tabbrowser-tab-tooltip" || id === "tab-preview-panel" || id === "tabgroup-preview-panel" ||
          (e.target?.localName === "tooltip" && e.target.triggerNode?.closest?.(".tabbrowser-tab, tab-group"))) {
        e.preventDefault();
      }
    }, true);
    try { gBrowser.tabContainer.previewPanel?.deactivate?.(); } catch (e) {}
    // No arrows: Firefox's scroll buttons live inside the strip's own shadow
    // tree, where the stylesheet can't reach them, so they are hidden here.
    const hideArrows = () => {
      const root = gBrowser.tabContainer.arrowScrollbox?.shadowRoot;
      if (!root) return;
      for (const el of root.querySelectorAll("#scrollbutton-up, #scrollbutton-down, .scrollbutton-up, .scrollbutton-down, [part~='scrollbutton-up'], [part~='scrollbutton-down'], [part~='overflow-start-indicator'], [part~='overflow-end-indicator']"))
        el.style.setProperty("display", "none", "important");
      // Scrolled, tabs fade out over a short distance at each end instead of
      // being cut straight off where they pass the pinned tabs or the +.
      const sb = gBrowser.tabContainer.arrowScrollbox?.scrollbox;
      if (sb) {
        const over = gBrowser.tabContainer.hasAttribute("overflow");
        const fade = "linear-gradient(to right, transparent 0, #000 14px, #000 calc(100% - 14px), transparent 100%)";
        sb.style.maskImage = over ? fade : "";
      }
    };
    hideArrows();
    new MutationObserver(hideArrows).observe(gBrowser.tabContainer, { attributes: true, attributeFilter: ["overflow"] });
    // Each time the strip opens, its two ends are logged against the page box
    // below, with the widths of the boxes between (tabrow.js sets the ends).
    const alignEdges = () => {
      if (!folded()) return;
      const page = doc.getElementById("tabbrowser-tabbox")?.getBoundingClientRect();
      const firstTab = gBrowser.visibleTabs?.[0] || gBrowser.tabs[0];
      const first = firstTab?.querySelector(".tab-background")?.getBoundingClientRect();
      const over = gBrowser.tabContainer.hasAttribute("overflow");
      const plus = doc.querySelector((over ? "#new-tab-button" : "#tabs-newtab-button") + " .toolbarbutton-icon")?.getBoundingClientRect();
      if (!page || !first || !first.width) return;
      const dl = page.left - first.left, dr = plus?.width ? page.right - plus.right : NaN;
      const tb = doc.getElementById("TabsToolbar");
      const w = sel => { const r = doc.querySelector(sel)?.getBoundingClientRect(); return r ? Math.round(r.left) + "+" + Math.round(r.width) : "none"; };
      log("strip edges: first tab " + Math.round(-dl) + " px from the page's left, + " + (isNaN(dr) ? "missing" : Math.round(dr) + " px") +
          " from its right (page " + w("#tabbrowser-tabbox") + ", toolbar " + w("#TabsToolbar") + ", items " + w("#TabsToolbar > .toolbar-items") +
          ", target " + w("#TabsToolbar-customization-target") + ", tabs " + w("#tabbrowser-tabs") + ", + " + w("#new-tab-button") +
          ", after +: " + [...(doc.getElementById("new-tab-button")?.parentNode?.children || [])].filter(c => c.id !== "new-tab-button" &&
            c.compareDocumentPosition(doc.getElementById("new-tab-button")) & 2 && c.getBoundingClientRect().width).map(c => c.id || c.localName).join(" ") + ")");
    };
    new MutationObserver(() => setTimeout(alignEdges, 350)).observe(toolbox(), { attributes: true, attributeFilter: ["ob-folded"] });
    window.addEventListener("resize", () => setTimeout(alignEdges, 350));
    setTimeout(alignEdges, 1500);
    const groupsFirst = () => {
      timer = 0;
      if (ordering) return;
      const looseAhead = () => {
        const tabs = [...gBrowser.tabs].filter(t => !t.pinned && !t.closing);
        let last = -1;
        tabs.forEach((t, i) => { if (t.group) last = i; });
        return { tabs, ahead: tabs.slice(0, last).filter(t => !t.group) };
      };
      const { tabs, ahead } = looseAhead();
      if (!ahead.length) { stuck = ""; return; }
      const before = order(tabs);
      if (before === stuck || paused) return;
      // Something keeps putting tabs back: after 4 passes in 2 s it stops,
      // until a group is next made, changed or opened.
      const now = Date.now();
      passes = passes.filter(t => now - t < 2000); passes.push(now);
      if (passes.length > 4) { paused = true; log("groups first: tabs keep moving back; paused until the groups change"); return; }
      // Move every loose tab, in order, so the ones already behind the groups
      // keep their place in the line too.
      const loose = tabs.filter(t => !t.group);
      ordering = true;
      try { for (const t of loose) gBrowser.moveTabToEnd(t); }
      catch (e) { log("groups first: " + e); }
      finally { ordering = false; }
      const after = looseAhead();
      if (after.ahead.length) {
        stuck = order(after.tabs);
        log("groups first: Firefox kept " + after.ahead.length + " loose tab(s) ahead of a group; left as it is (" +
            after.ahead.map(t => (t.hidden ? "hidden " : "") + JSON.stringify(t.label)).join(", ") + ")");
      } else log("groups first: moved " + loose.length + " loose tab(s) after the groups");
    };
    const later = () => { if (!ordering && !timer) timer = setTimeout(groupsFirst, 0); };
    for (const ev of ["TabOpen", "TabMove", "TabGrouped", "TabUngrouped", "TabGroupCreate", "TabGroupExpand"])
      gBrowser.tabContainer.addEventListener(ev, e => {
        if (e.type !== "TabOpen" && e.type !== "TabMove") paused = false;
        later();
      });
    setTimeout(groupsFirst, 500);
    // Every window's title is the page's own title, with no "Mozilla
    // Firefox" after it. Firefox's translations write these title patterns
    // after the window opens (and again later), so they're put back each time.
    try {
      const de = doc.documentElement;
      const TITLES = { "data-title-default": "Output Browser", "data-title-private": "Output Browser",
                       "data-content-title-default": "CONTENTTITLE", "data-content-title-private": "CONTENTTITLE" };
      const own = () => {
        let changed = false;
        for (const [k, v] of Object.entries(TITLES))
          if (de.getAttribute(k) !== v) { de.setAttribute(k, v); changed = true; }
        if (changed) { try { gBrowser.updateTitlebar?.(); } catch (e) {} }
      };
      new MutationObserver(own).observe(de, { attributes: true, attributeFilter: Object.keys(TITLES) });
      own();
      // Anything left over ending in the brand is trimmed off the title too.
      const titleEl = doc.querySelector("head > title, title");
      if (titleEl) new MutationObserver(() => {
        const t = doc.title, m = t.match(/^(.*?)\s+[—–-]\s+(Mozilla Firefox|Firefox)( Private Browsing)?$/);
        if (m) doc.title = m[1];
        else if (/^(Mozilla Firefox|Firefox)( Private Browsing)?$/.test(t)) doc.title = "Output Browser";
      }).observe(titleEl, { childList: true, characterData: true, subtree: true });
    } catch (e) { log("title: " + e); }
    // ---- Groups fold to their name, and can show smaller tabs.
    // Tapping a group's name folds or opens it (Firefox's own). Holding it,
    // or right-clicking, opens the group's menu, whose first row is
    // "Smaller tabs": that group's tabs become finger-sized icon squares.
    try { groupSizes(); } catch (e) { log("group sizes: " + e); }
    try {
      markPullOuts();
      updateSingle();
      for (const ev of ["TabOpen", "TabClose"])
        gBrowser.tabContainer.addEventListener(ev, () => setTimeout(updateSingle, 0));
    } catch (e) { log("pull-outs: " + e); }
    // A new window is in the saved session at once, not at Firefox's next
    // timed save, so a window opened just before the browser is stopped
    // still comes back next time.
    setTimeout(() => {
      try {
        // Firefox moved this module; look in both places.
        let SessionSaver = null;
        for (const url of ["moz-src:///browser/components/sessionstore/SessionSaver.sys.mjs",
                           "resource:///modules/sessionstore/SessionSaver.sys.mjs"]) {
          try { ({ SessionSaver } = ChromeUtils.importESModule(url)); break; } catch (e) {}
        }
        if (!SessionSaver) throw new Error("SessionSaver not found");
        SessionSaver.run();
        log("session: saved with this window (" + [...Services.wm.getEnumerator("navigator:browser")].length + " windows open)");
      } catch (e) { log("session save: " + e); }
    }, 1500);
    // Ctrl+Shift+Space also folds the strip down and up.
    window.addEventListener("keydown", e => {
      if (e.ctrlKey && e.shiftKey && e.code === "Space") { setFolded(!folded()); e.preventDefault(); }
    }, true);
    doc.documentElement.setAttribute("output-browser", "true");
    log("ready (" + gBrowser.tabs.length + " tabs, " + [...Services.wm.getEnumerator("navigator:browser")].length + " windows, reduced motion " + window.matchMedia("(prefers-reduced-motion: reduce)").matches + ")");
  });
})();
