// Output Browser: the tab row's ends and the tab list.
// The row is indented at both ends to line up with the tab button above it:
// the ⌄ (tab list) sits right under the tab button, and the + at the far end
// stops the same distance in from the other side. The ⌄ opens a tall sheet
// with a search at the top and every open tab below. With "Hide the tab row
// while scrolling" on, the row slides away as you read down a page and comes
// back when you scroll up. Loaded into each window by output.uc.js.
(function () {
  "use strict";
  if (window.__obTabRow) return;
  window.__obTabRow = true;
  const doc = document, P = Services.prefs;
  const log = m => console.log("[output-browser] tab row: " + m);
  const HTML = "http://www.w3.org/1999/xhtml";
  const el = (tag, cls, text) => { const e = doc.createElementNS(HTML, tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const svg = s => doc.importNode(new DOMParser().parseFromString(s, "image/svg+xml").documentElement, true);
  const CHEV = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m4 6 4 4 4-4"/></svg>';
  const FIND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 11a7 7 0 1014 0 7 7 0 10-14 0M20 20l-4-4"/></svg>';
  const X = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
  const SPEAKER = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor"><path d="M2 6h3l4-3v10L5 10H2z"/><path d="M11 5.5a3.5 3.5 0 010 5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  const toolbox = doc.getElementById("navigator-toolbox");
  const strip = doc.getElementById("TabsToolbar");
  const items = strip?.querySelector(".toolbar-items");
  if (!toolbox || !strip || !items) { log("no tab row"); return; }
  const shown = () => toolbox.hasAttribute("ob-folded"); // the strip is out

  // ---- The ⌄ at the row's start.
  const chev = doc.createXULElement("toolbarbutton");
  chev.id = "ob-tablist";
  chev.setAttribute("tooltiptext", "All tabs");
  chev.append(svg(CHEV));
  strip.insertBefore(chev, items);
  const listOn = () => P.getBoolPref("outputbrowser.tabs.listButton", true);
  const showChev = () => { chev.hidden = !listOn(); measure("tab list button " + (listOn() ? "on" : "off")); };
  P.addObserver("outputbrowser.tabs.listButton", showChev);
  chev.hidden = !listOn();

  // ---- Both ends line up with the tab button: the ⌄ (or the first tab,
  // with the ⌄ off) starts where the tab button starts, and the + ends that
  // same distance in from the page box's other side.
  function measure(why) {
    if (!shown()) return;
    requestAnimationFrame(() => {
      try {
        const tc = doc.getElementById("ob-tabs")?.getBoundingClientRect();
        const tb = strip.getBoundingClientRect();
        const page = doc.getElementById("tabbrowser-tabbox")?.getBoundingClientRect();
        if (!tc?.width || !tb.width || !page?.width) return;
        const inset = tc.left - page.left;
        const left = Math.max(0, Math.round(tc.left - tb.left));
        const right = Math.max(0, Math.round(tb.right - (page.right - inset)));
        strip.style.setProperty("--ob-in-l", left + "px");
        strip.style.setProperty("--ob-in-r", right + "px");
        requestAnimationFrame(() => {
          const c = chev.getBoundingClientRect();
          const over = gBrowser.tabContainer.hasAttribute("overflow");
          const plus = doc.querySelector((over ? "#new-tab-button" : "#tabs-newtab-button") + " .toolbarbutton-icon")?.getBoundingClientRect();
          log(`ends (${why}): tab button at ${Math.round(tc.left)}, ⌄ at ${chev.hidden ? "off" : Math.round(c.left) + "+" + Math.round(c.width)}, ` +
              `page ${Math.round(page.left)}-${Math.round(page.right)}, + ends ${plus?.width ? Math.round(page.right - plus.right) + " px in" : "not shown"}` +
              (over ? "" : " (follows the last tab)") + `, wanted ${Math.round(inset)} px`);
        });
      } catch (e) { log("measure: " + e); }
    });
  }
  new MutationObserver(() => setTimeout(() => measure("strip shown"), 50)).observe(toolbox, { attributes: true, attributeFilter: ["ob-folded"] });
  new MutationObserver(() => measure("row filled")).observe(gBrowser.tabContainer, { attributes: true, attributeFilter: ["overflow"] });
  window.addEventListener("resize", () => setTimeout(() => measure("resized"), 120));
  window.addEventListener("sizemodechange", () => setTimeout(() => measure("window size"), 200));
  setTimeout(() => measure("window opened"), 1200);

  // ---- The tab list: search at the top, every open tab below.
  const sheet = el("div");
  sheet.id = "ob-tabsheet";
  sheet.setAttribute("popover", "auto");
  const find = el("label", "ob-find");
  const q = el("input");
  q.placeholder = "Search tabs";
  find.append(svg(FIND), q);
  const list = el("div", "ob-tl");
  sheet.append(find, list);
  toolbox.appendChild(sheet);
  let pick = 0;
  const host = u => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return ""; } };
  function row(tab) {
    const r = el("div", "ob-tr");
    r.obTab = tab;
    r.toggleAttribute("ob-on", tab.selected);
    const f = el("span", "ob-fi");
    const src = tab.image || (tab.getAttribute("image") || "");
    if (src) { const i = el("img"); i.src = src; i.addEventListener("error", () => { i.remove(); f.textContent = (tab.label || "•")[0].toUpperCase(); }); f.append(i); }
    else f.textContent = (host(tab.linkedBrowser.currentURI?.spec) || tab.label || "•")[0].toUpperCase();
    const tx = el("span", "ob-tx");
    tx.append(el("b", null, tab.label || "New tab"), el("i", null, host(tab.linkedBrowser.currentURI?.spec)));
    r.append(f, tx);
    if (tab.soundPlaying || tab.muted) { const s = el("span", "ob-snd"); s.append(svg(SPEAKER)); s.toggleAttribute("ob-muted", tab.muted); r.append(s); }
    const x = el("span", "ob-x");
    x.append(svg(X));
    x.title = "Close tab";
    x.addEventListener("click", e => {
      e.stopPropagation();
      gBrowser.removeTab(tab, { animate: false });
      log("list: closed a tab");
      setTimeout(draw, 0);
    });
    r.append(x);
    r.addEventListener("click", () => {
      gBrowser.selectedTab = tab;
      try { sheet.hidePopover(); } catch (e) {}
      log("list: chose a tab");
    });
    return r;
  }
  function draw() {
    const text = q.value.trim().toLowerCase();
    list.textContent = "";
    const tabs = gBrowser.visibleTabs.filter(t => !t.closing && (!text ||
      (t.label || "").toLowerCase().includes(text) || (t.linkedBrowser.currentURI?.spec || "").toLowerCase().includes(text)));
    let group = undefined, n = 0;
    for (const t of tabs) {
      const g = t.group || null;
      if (g !== group) {
        group = g;
        if (g) {
          const h = el("div", "ob-th");
          const dot = el("span", "ob-dot");
          dot.style.background = `var(--tab-group-color-${g.color || "gray"}, #8a8a8a)`;
          h.append(dot, el("b", null, g.label || "Group"));
          list.append(h);
        } else if (n) list.append(el("div", "ob-tsep"));
      }
      list.append(row(t));
      n++;
    }
    if (!n) list.append(el("div", "ob-none", text ? "No open tab matches" : "No tabs"));
    pick = Math.max(0, [...list.querySelectorAll(".ob-tr")].findIndex(r => r.obTab.selected));
    if (text) pick = 0;
    mark();
  }
  function mark() {
    const rows = [...list.querySelectorAll(".ob-tr")];
    rows.forEach((r, i) => r.toggleAttribute("ob-pick", i === pick && !!q.value.trim()));
    rows[pick]?.scrollIntoView({ block: "nearest" });
  }
  q.addEventListener("input", draw);
  q.addEventListener("keydown", e => {
    const rows = [...list.querySelectorAll(".ob-tr")];
    if (e.key === "ArrowDown") { pick = Math.min(rows.length - 1, pick + 1); q.value.trim() || rows.forEach(r => r.removeAttribute("ob-pick")); rows[pick]?.setAttribute("ob-pick", ""); rows[pick]?.scrollIntoView({ block: "nearest" }); e.preventDefault(); }
    else if (e.key === "ArrowUp") { pick = Math.max(0, pick - 1); rows.forEach((r, i) => r.toggleAttribute("ob-pick", i === pick)); rows[pick]?.scrollIntoView({ block: "nearest" }); e.preventDefault(); }
    else if (e.key === "Enter") { rows[pick]?.click(); e.preventDefault(); }
  });
  function place() {
    const c = (chev.hidden ? doc.getElementById("ob-tabs") : chev).getBoundingClientRect();
    // The sheet's left edge meets the page's left edge exactly: no strip of
    // frame between them, and nothing of the page's corner showing past it.
    const page = doc.getElementById("tabbrowser-tabbox")?.getBoundingClientRect();
    sheet.style.left = Math.round(page?.width ? page.left : c.left) + "px";
    sheet.style.top = Math.round(c.bottom + 6) + "px";
    sheet.style.maxHeight = Math.max(200, Math.round(window.innerHeight - c.bottom - 22)) + "px";
  }
  function openList(why) {
    q.value = "";
    draw();
    place();
    try { sheet.showPopover(); } catch (e) { log("list: " + e); return; }
    chev.setAttribute("open", "true");
    q.focus();
    log("list opened (" + why + "): " + gBrowser.visibleTabs.length + " tabs");
  }
  sheet.addEventListener("toggle", e => { if (e.newState === "closed") { chev.removeAttribute("open"); doc.getElementById("tabbrowser-tabbox")?.removeAttribute("ob-under-list"); } });
  // A press that lands on the ⌄ while the list is open closes it (the light
  // dismiss already did): don't open it again on the same press.
  let closedAt = 0;
  sheet.addEventListener("beforetoggle", e => {
    if (e.newState === "closed") closedAt = Date.now();
    else doc.getElementById("tabbrowser-tabbox")?.setAttribute("ob-under-list", "");
  });
  chev.addEventListener("command", () => {
    if (Date.now() - closedAt < 250) return;
    openList("⌄ tapped");
  });
  for (const ev of ["TabOpen", "TabClose", "TabAttrModified", "TabSelect"])
    gBrowser.tabContainer.addEventListener(ev, () => { if (sheet.matches(":popover-open")) setTimeout(draw, 0); });

  // ---- Hide the tab row while scrolling. The page tells us (the scroll
  // watcher, obscroll-child.sys.mjs) when you read down or come back up.
  const hideOn = () => P.getBoolPref("outputbrowser.tabs.hideOnScroll", false);
  function away(on, why) {
    on = !!on && hideOn() && shown();
    if (toolbox.hasAttribute("ob-scrolled-away") === on) return;
    toolbox.toggleAttribute("ob-scrolled-away", on);
    log((on ? "slid away" : "back") + " (" + why + ")");
  }
  window.obTabRow = {
    scrolled(browser, dir) { if (browser === gBrowser.selectedBrowser) away(dir === "down", "page scrolled " + dir); },
    measure, openList,
  };
  gBrowser.tabContainer.addEventListener("TabSelect", () => away(false, "another tab"));
  P.addObserver("outputbrowser.tabs.hideOnScroll", () => { if (!hideOn()) away(false, "turned off"); log("hide while scrolling: " + (hideOn() ? "on" : "off")); });
  gBrowser.addTabsProgressListener({
    onLocationChange(browser, wp, req, loc, flags) {
      if (wp?.isTopLevel && browser === gBrowser.selectedBrowser && !(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)) away(false, "new page");
    },
  });
  // Pointing at the top of the window brings it back too.
  toolbox.addEventListener("mouseenter", () => away(false, "pointer at the top"));
  try {
    ChromeUtils.registerWindowActor("OBScroll", {
      parent: { esModuleURI: "resource://outputbrowser/obscroll-parent.sys.mjs" },
      child: { esModuleURI: "resource://outputbrowser/obscroll-child.sys.mjs", events: { scroll: { mozSystemGroup: true } } },
      allFrames: false, messageManagerGroups: ["browsers"],
    });
    log("scroll watcher ready");
  } catch (e) { if (!/already/i.test(String(e))) log("scroll watcher: " + e); }
  log("ready: tab list button " + (listOn() ? "on" : "off") + ", hide while scrolling " + (hideOn() ? "on" : "off"));
})();
