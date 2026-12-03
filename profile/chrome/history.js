// Output's History page: every site visited, by day, with search, filters,
// recently closed tabs and windows, and tabs from other devices.
"use strict";
(() => {
  const { el, button, icon, favicon, menu, host, day, time, win, log, imp } = OB;
  const { PlacesUtils } = imp("resource://gre/modules/PlacesUtils.sys.mjs");
  const out = document.getElementById("out"), q = document.getElementById("q");
  const FILTERS = [["all", "All"], ["today", "Today"], ["yesterday", "Yesterday"], ["week", "Last 7 days"],
    ["older", "Older"], ["site", "By site"], ["closed", "Recently closed"], ["devices", "Other devices"]];
  let filter = "all";
  const seg = document.getElementById("seg");
  for (const [k, label] of FILTERS) {
    const b = button("", label, () => { filter = k; draw(); });
    b.dataset.k = k;
    seg.append(b);
  }
  document.getElementById("search").prepend(icon("search"));
  document.getElementById("clear").prepend(icon("trash"));
  document.getElementById("clear").addEventListener("click", () => win().obSheet?.open("clear"));
  let soon;
  q.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(draw, 150); });

  const midnight = (n = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d.getTime(); };
  function span() {
    switch (filter) {
      case "today": return [midnight(0), Infinity];
      case "yesterday": return [midnight(1), midnight(0)];
      case "week": return [midnight(6), Infinity];
      case "older": return [0, midnight(6)];
      default: return [0, Infinity];
    }
  }
  async function visits(limit) {
    const [from, to] = span();
    const text = q.value.trim().replace(/[\\%_]/g, "\\$&");
    const db = await PlacesUtils.promiseDBConnection();
    const rows = await db.execute(
      `SELECT p.url, p.title, MAX(v.visit_date) AS t, COUNT(*) AS n FROM moz_historyvisits v
       JOIN moz_places p ON p.id = v.place_id
       WHERE p.url LIKE 'http%' AND v.visit_date >= :f AND v.visit_date < :t
         AND (:q = '' OR p.title LIKE '%' || :q || '%' ESCAPE '\\' OR p.url LIKE '%' || :q || '%' ESCAPE '\\')
       GROUP BY p.id ORDER BY t DESC LIMIT :l`,
      { f: from * 1000, t: to === Infinity ? Number.MAX_SAFE_INTEGER : to * 1000, q: text, l: limit });
    return rows.map(r => ({ url: r.getResultByName("url"), title: r.getResultByName("title"),
      t: r.getResultByName("t") / 1000, n: r.getResultByName("n") }));
  }
  function rowMenu(ev, v) {
    ev.preventDefault();
    const w = win();
    menu(ev.clientX, ev.clientY, [
      ["tab", "Open in new tab", () => w.openTrustedLinkIn(v.url, "tab")],
      ["priv", "Open in private window", () => w.openTrustedLinkIn(v.url, "window", { private: true })],
      ["link", "Copy link", () => OB.copy(v.url)],
      ["star", "Add to favorites", () => w.obBookmarks?.addFavorite(v.url, v.title || host(v.url))],
      "-",
      ["x", "Remove from history", () => PlacesUtils.history.remove(v.url)],
      ["trash", "Forget this site", () => forget(v.url), "Tap again: forget " + host(v.url)],
    ]);
  }
  async function forget(url) {
    try {
      const { ForgetAboutSite } = imp("resource://gre/modules/ForgetAboutSite.sys.mjs");
      const h = new URL(url).host;
      let base = h;
      try { base = Services.eTLD.getBaseDomainFromHost(h); } catch (e) {}
      await ForgetAboutSite.removeDataFromBaseDomain(base);
      log("forgot " + base);
    } catch (e) { log("forget: " + e); }
  }
  function row(v, sub, right, onTap) {
    const r = el("div", "row");
    const tx = el("div", "tx");
    tx.append(el("b", null, v.title || host(v.url) || v.url), el("span", null, sub));
    r.append(favicon(v.url), tx);
    if (right) r.append(el("div", "tm", right));
    r.addEventListener("click", onTap || (() => win().openTrustedLinkIn(v.url, "current")));
    return r;
  }
  function section(title, rows) {
    out.append(el("h2", null, title));
    const l = el("div", "list");
    l.append(...rows);
    out.append(l);
  }
  const empty = t => out.append(el("div", "empty", t));

  let drawing = 0;
  async function draw() {
    const me = ++drawing;
    for (const b of seg.children) b.toggleAttribute("on", b.dataset.k === filter);
    let parts = [];
    try {
      if (filter === "closed") parts = closed();
      else if (filter === "devices") parts = await devices();
      else if (filter === "site") parts = bySite(await visits(3000));
      else parts = byDay(await visits(600));
    } catch (e) { log("history: " + e); parts = [["", null, "History couldn't be read."]]; }
    if (me !== drawing) return;
    out.textContent = "";
    if (!parts.length) empty(q.value ? "Nothing matches." : "Nothing here yet.");
    for (const [title, rows, msg, extra] of parts) {
      if (rows) section(title, rows);
      if (msg) empty(msg);
      if (extra) out.append(extra);
    }
  }
  function byDay(vs) {
    const groups = new Map();
    for (const v of vs) {
      const d = day(v.t);
      if (!groups.has(d)) groups.set(d, []);
      const r = row(v, host(v.url) + (v.n > 1 ? " · " + v.n + " visits" : ""), OB.time(v.t));
      const x = button("x hov", icon("x"), () => PlacesUtils.history.remove(v.url));
      x.title = "Remove from history";
      r.append(x);
      r.addEventListener("contextmenu", ev => rowMenu(ev, v));
      groups.get(d).push(r);
    }
    return [...groups].map(([d, rows]) => [d, rows]);
  }
  function bySite(vs) {
    const sites = new Map();
    for (const v of vs) {
      const h = host(v.url);
      const s = sites.get(h) || { url: v.url, title: h, n: 0, t: 0 };
      s.n += v.n; s.t = Math.max(s.t, v.t);
      sites.set(h, s);
    }
    const rows = [...sites.values()].sort((a, b) => b.t - a.t).map(s =>
      row(s, s.n + (s.n === 1 ? " visit" : " visits") + " · last " + day(s.t).toLowerCase(), null,
        () => { q.value = s.title; filter = "all"; draw(); }));
    return rows.length ? [["Sites", rows]] : [];
  }
  function closed() {
    const w = win();
    const { SessionStore } = imp("resource:///modules/sessionstore/SessionStore.sys.mjs");
    const parts = [];
    if (SessionStore.canRestoreLastSession) {
      const b = button("pill", "Restore previous session", () => { SessionStore.restoreLastSession(); draw(); });
      b.style.marginTop = "12px";
      parts.push(["", null, null, b]);
    }
    const tabs = (SessionStore.getClosedTabDataForWindow || SessionStore.getClosedTabData).call(SessionStore, w) || [];
    const trows = tabs.slice(0, 25).map((t, i) => {
      const e = t.state?.entries?.[(t.state.index || 1) - 1] || {};
      return row({ url: e.url || "", title: t.title || e.title }, host(e.url || ""),
        t.closedAt ? OB.time(t.closedAt) : "", () => { SessionStore.undoCloseTab(w, i); draw(); });
    });
    if (trows.length) parts.push(["Closed tabs", trows]);
    const wins = SessionStore.getClosedWindowData() || [];
    const wrows = wins.slice(0, 10).map((cw, i) => {
      const n = cw.tabs?.length || 0;
      return row({ url: "", title: cw.title || "Window" }, n + (n === 1 ? " tab" : " tabs"),
        cw.closedAt ? OB.time(cw.closedAt) : "", () => { SessionStore.undoCloseWindow(i); draw(); });
    });
    if (wrows.length) parts.push(["Closed windows", wrows]);
    return parts.length ? parts : [["", null, "Nothing closed recently."]];
  }
  async function devices() {
    let SyncedTabs;
    try { ({ SyncedTabs } = imp("resource://services-sync/SyncedTabs.sys.mjs")); } catch (e) {}
    if (!SyncedTabs?.isConfiguredToSyncTabs) {
      const b = button("pill", "Turn on Sync", () => win().openPreferences("paneSync"));
      return [["", null, "Sign in to Sync to see the tabs open on your other devices.", b]];
    }
    const clients = await SyncedTabs.getTabClients();
    const parts = clients.filter(c => c.tabs?.length).map(c =>
      [c.name, c.tabs.slice(0, 30).map(t => row({ url: t.url, title: t.title }, host(t.url),
        t.lastUsed ? day(t.lastUsed * 1000) : ""))]);
    return parts.length ? parts : [["", null, "No tabs open on your other devices."]];
  }

  // History changes anywhere (a visit, a removal, Clear data) show at once.
  const KINDS = ["page-visited", "page-removed", "history-cleared"];
  let later;
  const changed = () => { if (filter === "closed" || filter === "devices") return; clearTimeout(later); later = setTimeout(draw, 300); };
  PlacesUtils.observers.addListener(KINDS, changed);
  addEventListener("unload", () => PlacesUtils.observers.removeListener(KINDS, changed));
  draw();
})();
