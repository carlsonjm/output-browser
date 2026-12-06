// Output Browser: the address bar's bookmarks surface.
// Tap into the address bar and the bookmarks bar drops down from the field,
// joined to it, with your Spaces under it; folders and Spaces open in place.
// Type a letter and Firefox's own results take over the whole surface; empty
// the field and the bar comes back. Loaded into each window by output.uc.js.
(function () {
  "use strict";
  if (window.__obSurface) return;
  window.__obSurface = true;
  const doc = document;
  const log = m => console.log("[output-browser] surface: " + m);
  const HTML = "http://www.w3.org/1999/xhtml";
  const el = (tag, cls, text) => { const e = doc.createElementNS(HTML, tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const urlbar = doc.getElementById("urlbar");
  const input = gURLBar?.inputField || doc.getElementById("urlbar-input");
  if (!urlbar || !input) { log("no address bar"); return; }

  const FOLDER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>';
  const DOWN_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m2 3.5 3 3 3-3"/></svg>';
  const NEXT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m2 1.5 4.5 4.5L2 10.5"/></svg>';
  const svg = s => { const d = new DOMParser().parseFromString(s, "image/svg+xml").documentElement; return doc.importNode(d, true); };

  const sheet = el("div", "ob-surface");
  sheet.id = "ob-surface";
  sheet.hidden = true;
  // In the top layer (a popover) so no toolbar clips it and it sits over the
  // page; placed under the field each time it shows.
  const top = "showPopover" in sheet;
  if (top) sheet.setAttribute("popover", "manual");
  (doc.getElementById("navigator-toolbox") || urlbar).appendChild(sheet);
  const place = () => {
    const f = (doc.getElementById("urlbar-container") || urlbar).getBoundingClientRect();
    sheet.style.left = Math.round(f.left) + "px";
    sheet.style.top = Math.round(f.bottom) + "px";
    sheet.style.width = Math.round(f.width) + "px";
  };
  window.addEventListener("resize", () => { if (!sheet.hidden) place(); });
  // Clicks inside keep the caret in the field.
  sheet.addEventListener("mousedown", e => e.preventDefault());
  sheet.addEventListener("click", e => log("tap on " + (e.target.className || e.target.localName)), true);

  let data = null, path = null, shown = false;
  const isF = n => Array.isArray(n.k);
  const host = u => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return u || ""; } };

  function face(n) {
    const f = el("span", "ob-fi");
    if (isF(n)) { f.appendChild(svg(FOLDER_SVG)); return f; }
    const img = el("img");
    img.src = "page-icon:" + n.u;
    img.addEventListener("error", () => { img.remove(); f.textContent = (n.t || host(n.u)).trim().charAt(0).toUpperCase(); f.classList.add("ob-letter"); });
    f.appendChild(img);
    return f;
  }
  function open(n, e) {
    const where = e && (e.button === 1 || e.ctrlKey || e.metaKey) ? "tab" : "current";
    close("opened a bookmark");
    try { openTrustedLinkIn(n.u, where, where === "tab" ? { inBackground: true } : {}); } catch (err) { log("open: " + err); }
    log("opened a bookmark" + (where === "tab" ? " in a new tab behind this one" : ""));
  }
  function openAll(node) {
    const sites = node.k.filter(n => !isF(n) && n.u);
    if (!sites.length) return;
    close("opened all");
    const tabs = sites.map((n, i) => gBrowser.addTrustedTab(n.u, { inBackground: i > 0 }));
    gBrowser.selectedTab = tabs[0];
    try { if (gBrowser.addTabGroup) gBrowser.addTabGroup(tabs, { label: node.t, insertBefore: tabs[0] }); } catch (err) { log("stack: " + err); }
    log("opened " + tabs.length + " sites from " + JSON.stringify(node.t) + " as a stack");
  }

  function header(text, link) {
    const h = el("div", "ob-hd");
    h.appendChild(el("b", null, text));
    if (link) {
      const a = el("span", "ob-all", "All saved sites ");
      a.appendChild(svg(NEXT_SVG));
      a.addEventListener("click", () => { close("all bookmarks"); window.obOpenOrganiser?.(); });
      h.appendChild(a);
    }
    return h;
  }
  function chip(n, key, iconOnly) {
    const c = el("span", "ob-chip" + (path && path[0] === key ? " ob-on" : "") + (iconOnly ? " ob-icononly" : ""));
    c.appendChild(face(n));
    if (!iconOnly) c.appendChild(el("span", "ob-t", n.t || host(n.u)));
    if (isF(n)) c.appendChild(svg(DOWN_SVG));
    c.title = n.t || "";
    c.addEventListener("click", e => {
      if (isF(n)) { path = path && path[0] === key ? null : [key]; draw(); }
      else open(n, e);
    });
    c.addEventListener("auxclick", e => { if (e.button === 1 && !isF(n)) open(n, e); });
    return c;
  }
  // A folder from the bar, or a Space, opened in place with a trail back.
  function opened(kind) {
    if (!path || path[0][0] !== kind) return null;
    const i = +path[0].slice(1);
    let node = kind === "b" ? data.bar[i] : data.spaces[i];
    if (!node) { path = null; return null; }
    const trail = [node];
    for (const j of path.slice(1)) { node = node.k[j]; if (!node) break; trail.push(node); }
    node = trail[trail.length - 1];
    const box = el("div", "ob-sub");
    const crumb = el("div", "ob-crumb");
    trail.forEach((n, d) => {
      if (d) crumb.appendChild(el("em", null, "›"));
      const s = el("span", null, n.t);
      s.addEventListener("click", () => { path = path.slice(0, d + 1); draw(); });
      crumb.appendChild(s);
    });
    if (node.k.some(n => !isF(n))) {
      const all = el("span", "ob-openall", "Open all as a group");
      all.addEventListener("click", () => openAll(node));
      crumb.appendChild(all);
    }
    box.appendChild(crumb);
    const grid = el("div", "ob-grid");
    if (!node.k.length) grid.appendChild(el("div", "ob-it ob-empty", "Empty"));
    node.k.forEach((n, j) => {
      const it = el("div", "ob-it");
      it.appendChild(face(n));
      it.appendChild(el("span", "ob-t", n.t || host(n.u)));
      it.appendChild(el("small", null, isF(n) ? n.k.length + " inside" : host(n.u)));
      it.addEventListener("click", e => { if (isF(n)) { path = [...path, j]; draw(); } else open(n, e); });
      it.addEventListener("auxclick", e => { if (e.button === 1 && !isF(n)) open(n, e); });
      grid.appendChild(it);
    });
    box.appendChild(grid);
    return box;
  }
  function draw() {
    sheet.replaceChildren();
    if (!data) return;
    sheet.appendChild(el("div", "ob-rule"));
    // On the All saved sites page the Favorites are already on screen.
    const onStart = !!window.obStartURL && (gBrowser.currentURI?.spec || "").startsWith(window.obStartURL);
    if (!onStart) {
      sheet.appendChild(header("Favorites", true));
      const chips = el("div", "ob-chips");
      const icons = new Set(data.iconOnly || []);
      data.bar.forEach((n, i) => chips.appendChild(chip(n, "b" + i, icons.has(n.g))));
      if (!data.bar.length) chips.appendChild(el("span", "ob-none", "Nothing on the bar yet. Add bookmarks to it in All bookmarks."));
      sheet.appendChild(chips);
      const b = opened("b"); if (b) sheet.appendChild(b);
    }
    if (data.spaces.length) {
      sheet.appendChild(header("Shelves"));
      const sp = el("div", "ob-chips");
      data.spaces.forEach((s, i) => {
        const c = el("span", "ob-space" + (path && path[0] === "s" + i ? " ob-on" : ""));
        const dot = el("i"); dot.style.background = s.c; c.appendChild(dot);
        c.appendChild(el("span", null, s.t));
        c.addEventListener("click", () => { path = path && path[0] === "s" + i ? null : ["s" + i]; draw(); });
        sp.appendChild(c);
      });
      sheet.appendChild(sp);
      const s = opened("s"); if (s) sheet.appendChild(s);
    }
  }

  // Shown while the field has focus and nothing has been typed.
  const typed = () => {
    const v = input.value || "";
    if (!v) return false;
    const page = gBrowser.currentURI?.spec || "";
    return !(gURLBar.getAttribute("pageproxystate") === "valid" || v === page || (gURLBar.untrimmedValue && gURLBar.untrimmedValue === page));
  };
  async function show(why) {
    if (typed()) { close("typing"); return; }
    if (!Services.prefs.getBoolPref("outputbrowser.address.favorites", true)) return;
    try { data = await window.obBookmarks?.snapshot(); } catch (e) { log("read: " + e); }
    if (!data) { log("no bookmarks to show"); return; }
    if (doc.activeElement !== input && !input.matches(":focus")) return;
    if (typed()) return;
    try { if (gURLBar.view?.isOpen) gURLBar.view.close(); } catch (e) {}
    draw();
    if (sheet.childElementCount < 2) { log("not shown: nothing to add on the All saved sites page"); return; }
    if (!sheet.querySelector(".ob-all")) log("Favorites left out: the All saved sites page shows them");
    place();
    sheet.hidden = false;
    if (top) { try { sheet.showPopover(); } catch (e) {} }
    urlbar.setAttribute("ob-surface", "true");
    doc.getElementById("navigator-toolbox")?.setAttribute("ob-surface", "true");
    requestAnimationFrame(align);
    if (!shown) {
      shown = true;
      requestAnimationFrame(() => {
        const r = sheet.getBoundingClientRect(), f = urlbar.getBoundingClientRect();
        log("shown (" + why + "): bar " + data.bar.length + ", " + data.spaces.length + " Spaces; at " +
            Math.round(r.left) + "," + Math.round(r.top) + " " + Math.round(r.width) + "x" + Math.round(r.height) +
            ", field " + Math.round(f.left) + "," + Math.round(f.top) + " " + Math.round(f.width) + "x" + Math.round(f.height));
      });
    }
  }
  // The field's words line up with the surface's labels: measure once the
  // surface is drawn and keep the inset, so the text never moves on open.
  function align() {
    const hd = sheet.querySelector(".ob-hd > *");
    if (!hd || sheet.hidden) return;
    const want = hd.getBoundingClientRect().left;
    const have = input.getBoundingClientRect().left;
    const now = parseFloat(getComputedStyle(input).marginInlineStart) || 0;
    const next = Math.max(0, Math.round(now + want - have));
    if (Math.abs(want - have) < 1) return;
    urlbar.style.setProperty("--ob-field-in", next + "px");
    log("field text lined up with the labels: inset " + Math.round(now) + " -> " + next + " px");
  }
  function close(why) {
    if (sheet.hidden) return;
    if (top) { try { sheet.hidePopover(); } catch (e) {} }
    sheet.hidden = true; path = null; shown = false;
    urlbar.removeAttribute("ob-surface");
    doc.getElementById("navigator-toolbox")?.removeAttribute("ob-surface");
    log("closed (" + why + ")");
  }
  // The window coming back (after a file picker or another app) hands the
  // caret back to the field; that isn't a tap, so the surface stays shut.
  let back = 0;
  window.addEventListener("activate", () => { back = Date.now(); });
  // Shown for a tap or a key, not when the browser puts the caret there by
  // itself (a new tab, or the tab left after a group closes).
  let pressed = 0, keyed = 0;
  urlbar.addEventListener("pointerdown", () => { pressed = Date.now(); }, true);
  window.addEventListener("keydown", e => { if ((e.ctrlKey && /^[lk]$/i.test(e.key)) || (e.altKey && /^d$/i.test(e.key)) || e.key === "F6") keyed = Date.now(); }, true);
  input.addEventListener("focus", () => {
    if (Date.now() - back < 400) { log("not shown: the window came back to the field"); return; }
    if (Date.now() - pressed > 800 && Date.now() - keyed > 800) { log("not shown: the caret came to the field by itself"); return; }
    setTimeout(() => show("address tapped"), 0);
  });
  input.addEventListener("blur", () => close("left the address"));
  input.addEventListener("input", () => { if (typed() || input.value) close("typing"); else show("field emptied"); });
  input.addEventListener("keydown", e => { if (e.key === "Escape" && !sheet.hidden) { close("Esc"); e.preventDefault(); e.stopPropagation(); } }, true);
  // Firefox's own list opening on an empty field (top sites) gives way to the surface.
  const view = doc.querySelector(".urlbarView");
  if (view) new MutationObserver(() => {
    if (!sheet.hidden && urlbar.hasAttribute("open") && !input.value) { try { gURLBar.view.close(); } catch (e) {} }
    if (urlbar.hasAttribute("open") && input.value && !sheet.hidden) close("results took over");
  }).observe(urlbar, { attributes: true, attributeFilter: ["open"] });
  // A tap in a field that already has the caret (after Esc) brings it back.
  input.addEventListener("click", () => { if (sheet.hidden && !typed()) show("address tapped again"); });
  // Once per run, when typed results first open: what paints each part, so a
  // stray colour or outline can be traced to the part that draws it.
  let traced = false;
  new MutationObserver(() => {
    if (traced || !urlbar.hasAttribute("open") || !input.value) return;
    traced = true;
    setTimeout(() => {
      const parts = [urlbar, ...urlbar.querySelectorAll(":scope > *, .urlbarView, .urlbarView-body-outer, .urlbarView-body-inner, .urlbarView-results")];
      for (const n of new Set(parts)) {
        const c = getComputedStyle(n), r = n.getBoundingClientRect();
        if (!r.width) continue;
        log("results part " + n.localName + (n.id ? "#" + n.id : "") + (n.className && typeof n.className == "string" ? "." + n.className.trim().split(/\s+/).join(".") : "") +
            (n.hasAttribute("popover") ? " [popover]" : "") + ": bg " + c.backgroundColor + ", border " + c.borderTopWidth + " " + c.borderTopColor +
            ", outline " + c.outlineStyle + " " + c.outlineColor + ", shadow " + c.boxShadow + ", " + Math.round(r.width) + "x" + Math.round(r.height));
      }
      // What actually sits on each spot of the list, top to bottom, with
      // every way it could paint: its own colour or image, its ::before and
      // ::after, opacity, filters, blending and native drawing.
      const v = urlbar.querySelector(".urlbarView");
      if (v) {
        const r = v.getBoundingClientRect();
        for (const fy of [0.25, 0.6, 0.92]) {
          const x = Math.round(r.left + r.width * 0.3), y = Math.round(r.top + r.height * fy);
          const stack = doc.elementsFromPoint(x, y).slice(0, 8);
          log("results spot " + x + "," + y + ": " + stack.length + " layers");
          for (const n of stack) {
            const c = getComputedStyle(n), b = getComputedStyle(n, "::before"), a = getComputedStyle(n, "::after");
            const bits = ["bg " + c.backgroundColor];
            if (c.backgroundImage !== "none") bits.push("image " + c.backgroundImage.slice(0, 80));
            if (c.opacity !== "1") bits.push("opacity " + c.opacity);
            if (c.filter !== "none") bits.push("filter " + c.filter);
            if (c.backdropFilter && c.backdropFilter !== "none") bits.push("backdrop " + c.backdropFilter);
            if (c.mixBlendMode !== "normal") bits.push("blend " + c.mixBlendMode);
            const app = c.MozAppearance || c.appearance; if (app && app !== "none" && app !== "auto") bits.push("appearance " + app);
            if (c.colorScheme && c.colorScheme !== "normal") bits.push("scheme " + c.colorScheme);
            if (b.content !== "none" && b.content !== "normal") bits.push("::before bg " + b.backgroundColor + " " + b.backgroundImage.slice(0, 40));
            if (a.content !== "none" && a.content !== "normal") bits.push("::after bg " + a.backgroundColor + " " + a.backgroundImage.slice(0, 40));
            log("results layer " + n.localName + (n.id ? "#" + n.id : "") + (typeof n.className == "string" && n.className ? "." + n.className.trim().split(/\s+/).slice(0, 3).join(".") : "") + ": " + bits.join(", "));
          }
        }
        let p = v.parentElement, chain = [];
        while (p && chain.length < 6) { const c = getComputedStyle(p); chain.push(p.localName + (p.id ? "#" + p.id : "") + " bg " + c.backgroundColor + (c.opacity !== "1" ? " op " + c.opacity : "")); p = p.parentElement; }
        log("results list sits in: " + chain.join(" < "));
      }
      const sel = getComputedStyle(input, "::selection");
      log("results part field selection: bg " + sel.backgroundColor + ", text " + sel.color);
    }, 600);
  }).observe(urlbar, { attributes: true, attributeFilter: ["open"] });
  gBrowser.tabContainer.addEventListener("TabSelect", () => close("tab changed"));
  log("ready");
})();
