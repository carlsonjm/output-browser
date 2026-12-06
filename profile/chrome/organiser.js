// Output Browser: the browser's side of the bookmark organiser (start.html).
// Loaded into each browser window by output.uc.js.
//
// No code of ours runs beside the page. The page and the browser talk
// through two plain things:
//   page to browser: the page puts a request in its own address, after
//     "#ob=", and takes it out again at once. Each window watches its tabs'
//     addresses and acts on requests from our start page only.
//   browser to page: the browser writes everything the page shows to
//     ob-data.js next to start.html, with the answers to recent requests.
//     The page reads that file again when it is waiting for one.
//
// Where things live, all in Firefox's own bookmarks so they sync:
//   a Space            its own Favorites and its own shelves. The first Space
//                      uses the bookmarks toolbar as its Favorites and the
//                      "Spaces" folder in Other Bookmarks for its shelves, so
//                      nothing already saved moves. Each later Space is a
//                      folder in "Output Spaces" (Other Bookmarks) holding a
//                      "Favorites" folder; its other folders are its shelves.
//                      The list of Spaces, their colours and which one shows
//                      are settings kept by this browser.
//   a shelf            a folder among a Space's shelves; its order is the
//                      folders' order there
//   a stack            a folder that opens as a whole; which folders are
//                      stacks is a setting kept by this browser
//   Not sorted yet     everything in the bookmarks menu, Other Bookmarks and
//                      Mobile bookmarks that isn't in a Space; every Space
//                      shows it
(function () {
  "use strict";
  if (window.__obOrganiser) return;
  window.__obOrganiser = true;
  const START = window.obStartURL;
  // Saved sites: every saved site in full (saved.html, next to start.html).
  const SAVED = START.replace(/start\.html$/, "saved.html");
  const log = m => console.log("[output-browser] organiser: " + m);
  const PU = window.PlacesUtils;
  const B = () => PU.bookmarks;
  const SPACES_PREF = "outputbrowser.spaces.folder";
  const COLOURS_PREF = "outputbrowser.spaces.colours";
  // Bookmarks shown on the bar as their icon only. Their names stay in the
  // bookmarks, so finding them by name still works.
  const ICON_PREF = "outputbrowser.bar.iconOnly";
  const LIST_PREF = "outputbrowser.spaces.list";
  const CURRENT_PREF = "outputbrowser.spaces.current";
  const STACKS_PREF = "outputbrowser.stacks";
  const ROOT_PREF = "outputbrowser.spaces.root";
  // Open stacks: which tab group is which saved stack, by the group's id.
  const OPEN_PREF = "outputbrowser.stacks.open";
  const jsonPref = (k, d) => { try { const v = JSON.parse(Services.prefs.getStringPref(k, "")); return v ?? d; } catch (e) { return d; } };
  const stacks = () => { const v = jsonPref(STACKS_PREF, []); return Array.isArray(v) ? v : []; };
  const iconOnly = () => { try { const v = JSON.parse(Services.prefs.getStringPref(ICON_PREF, "[]")); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const PALETTE = ["#6fa8c9", "#7fc8a9", "#9b86c9", "#d9a35b", "#c98a9b", "#8fb86f", "#c9b86f", "#6fc9c2"];
  const FOLDER = "text/x-moz-place-container";
  const SITE = "text/x-moz-place";
  const dataFile = PathUtils.join(Services.dirsvc.get("UChrm", Ci.nsIFile).path, "ob-data.js");

  // This window's own record. (Nothing is shared between windows: what a
  // window made goes away with it.) The file's version is the time it was
  // written, so writes from any window order themselves.
  const shared = { answers: [], icons: new Map(), seen: new Set(), writing: null, again: false, undo: new Map() };

  function colours() {
    try { return JSON.parse(Services.prefs.getStringPref(COLOURS_PREF, "{}")) || {}; } catch (e) { return {}; }
  }
  function setColour(guid, c) {
    const all = colours();
    all[guid] = c;
    Services.prefs.setStringPref(COLOURS_PREF, JSON.stringify(all));
  }

  // The Spaces folder: found by the guid kept here, or by name (it may arrive
  // through sync from another device), or made the first time it's needed.
  async function spacesFolder(make) {
    const kept = Services.prefs.getStringPref(SPACES_PREF, "");
    if (kept) {
      const f = await B().fetch(kept);
      if (f && f.type === B().TYPE_FOLDER) return f.guid;
    }
    const tree = await PU.promiseBookmarksTree(B().unfiledGuid);
    const found = (tree.children || []).find(n => n.type === FOLDER && n.title === "Spaces");
    if (found) { Services.prefs.setStringPref(SPACES_PREF, found.guid); return found.guid; }
    if (!make) return null;
    const f = await B().insert({ parentGuid: B().unfiledGuid, type: B().TYPE_FOLDER, title: "Spaces", index: 0 });
    Services.prefs.setStringPref(SPACES_PREF, f.guid);
    log("made the Spaces folder in Other Bookmarks");
    return f.guid;
  }

  // The Spaces: [{id, t, c, fav, shelves}], fav and shelves being folder
  // guids ("toolbar" for the bookmarks toolbar). The first is made from what
  // is already there.
  async function spaceList() {
    let list = jsonPref(LIST_PREF, []);
    if (!Array.isArray(list)) list = [];
    const ok = [];
    for (const sp of list) {
      if (!sp || !sp.id) continue;
      if (sp.fav !== "toolbar") { const f = await B().fetch(sp.fav); if (!f) continue; }
      if (sp.shelves) { const f = await B().fetch(sp.shelves); if (!f) sp.shelves = null; }
      ok.push(sp);
    }
    if (!ok.length) ok.push({ id: "s0", t: "Everyday", c: PALETTE[0], fav: "toolbar", shelves: null });
    if (ok[0].fav === "toolbar" && !ok[0].shelves) ok[0].shelves = await spacesFolder(false);
    if (JSON.stringify(ok) !== JSON.stringify(list)) Services.prefs.setStringPref(LIST_PREF, JSON.stringify(ok));
    return ok;
  }
  async function current() {
    const list = await spaceList();
    const id = Services.prefs.getStringPref(CURRENT_PREF, "");
    return list.find(x => x.id === id) || list[0];
  }
  const favGuid = sp => sp.fav === "toolbar" ? B().toolbarGuid : sp.fav;
  async function shelvesGuid(sp, make) {
    if (sp.shelves) return sp.shelves;
    if (!make) return null;
    const g = sp.fav === "toolbar" ? await spacesFolder(true) : (await B().fetch(sp.fav)).parentGuid;
    const list = await spaceList();
    const me = list.find(x => x.id === sp.id); if (me) me.shelves = g;
    Services.prefs.setStringPref(LIST_PREF, JSON.stringify(list));
    sp.shelves = g;
    return g;
  }
  // "Output Spaces" in Other Bookmarks, holding every Space after the first.
  async function spacesRoot() {
    const kept = Services.prefs.getStringPref(ROOT_PREF, "");
    if (kept) { const f = await B().fetch(kept); if (f && f.type === B().TYPE_FOLDER) return f.guid; }
    const tree = await PU.promiseBookmarksTree(B().unfiledGuid);
    const found = (tree.children || []).find(n => n.type === FOLDER && n.title === "Output Spaces");
    const g = found ? found.guid : (await B().insert({ parentGuid: B().unfiledGuid, type: B().TYPE_FOLDER, title: "Output Spaces", index: 0 })).guid;
    Services.prefs.setStringPref(ROOT_PREF, g);
    return g;
  }

  const node = n => n.type === FOLDER
    ? { g: n.guid, i: n.index, t: n.title || "Folder", k: (n.children || []).map(node).filter(Boolean) }
    : n.type === SITE ? { g: n.guid, i: n.index, t: n.title || "", u: n.uri } : null;
  async function tree(guid) {
    const t = await PU.promiseBookmarksTree(guid);
    return t ? (t.children || []).map(node).filter(Boolean) : [];
  }
  // ---- Space follows Workspace. The desktop's Workspaces and the current
  // one come from workspace.json, which workspace-helper.py keeps beside the
  // profile. Which Space goes with which Workspace is kept in the person's
  // outputbrowserrc, where Shuffle Settings reads and changes it too:
  //   [Spaces] Order=id,id   [Space id] Name=, Colour=   [Workspaces] workspace-id=space-id
  // A Workspace has at most one Space and a Space at most one Workspace.
  const wsFile = (() => {
    const p = Services.dirsvc.get("ProfD", Ci.nsIFile).path, up = PathUtils.parent(p);
    return PathUtils.join(PathUtils.filename(up) === "profiles" ? PathUtils.parent(up) : up, "workspace.json");
  })();
  const rcFile = (() => {
    const env = Cc["@mozilla.org/process/environment;1"].getService(Ci.nsIEnvironment);
    const base = env.get("XDG_CONFIG_HOME") || PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".config");
    return PathUtils.join(base, "outputbrowserrc");
  })();
  const follow = { desks: null, current: null, links: {}, wsStamp: 0, rcStamp: 0 };
  const rcUnesc = v => v.replace(/\\(.)/g, (m, c) => ({ n: "\n", t: "\t", s: " ", r: "\r", "\\": "\\" })[c] ?? c);
  const rcEsc = v => String(v).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(/^ /, "\\s").replace(/ $/, "\\s");
  function parseRc(text) {
    const groups = new Map(); let g = null;
    for (const raw of String(text || "").split("\n")) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const head = /^\[(.*)\]$/.exec(line);
      if (head) { g = head[1]; if (!groups.has(g)) groups.set(g, new Map()); continue; }
      const eq = line.indexOf("=");
      if (g === null || eq < 0) continue;
      groups.get(g).set(line.slice(0, eq).trim().replace(/\[\$[a-z]+\]$/i, ""), rcUnesc(line.slice(eq + 1).trim()));
    }
    return groups;
  }
  const printRc = groups => [...groups].filter(([, m]) => m.size)
    .map(([g, m]) => "[" + g + "]\n" + [...m].map(([k, v]) => k + "=" + rcEsc(v)).join("\n")).join("\n\n") + "\n";
  async function readRc() {
    try { return await IOUtils.readUTF8(rcFile); } catch (e) { return ""; }
  }
  async function linksNow() {
    const m = parseRc(await readRc()).get("Workspaces") || new Map();
    return Object.fromEntries(m);
  }
  // The Spaces as they are, for Settings; the links are kept as they stand,
  // less any to a Space that is gone.
  async function saveRc(change) {
    const text = await readRc();
    const groups = parseRc(text);
    const list = await spaceList();
    for (const k of [...groups.keys()]) if (k === "Spaces" || k.startsWith("Space ")) groups.delete(k);
    groups.set("Spaces", new Map([["Order", list.map(x => x.id).join(",")]]));
    for (const x of list) groups.set("Space " + x.id, new Map([["Name", x.t], ["Colour", x.c]]));
    const ws = groups.get("Workspaces") || new Map();
    if (change) change(ws);
    const ids = new Set(list.map(x => x.id));
    for (const [k, v] of [...ws]) if (!ids.has(v)) ws.delete(k);
    groups.delete("Workspaces"); groups.set("Workspaces", ws);
    const out = printRc(groups);
    follow.links = Object.fromEntries(ws);
    if (out === text) return;
    await IOUtils.makeDirectory(PathUtils.parent(rcFile), { ignoreExisting: true });
    await IOUtils.writeUTF8(rcFile, out, { tmpPath: rcFile + ".tmp" });
  }
  async function linkSpace(sid, wid) {
    await saveRc(ws => {
      for (const [k, v] of [...ws]) if (v === sid) ws.delete(k);
      if (wid) ws.set(wid, sid);
    });
    log(wid ? "a Space now goes with a Workspace" : "a Space no longer goes with a Workspace");
  }
  // Looked at every second: the Workspace you're on, and the links (Settings
  // may have changed them). Only a change of Workspace moves the browser to
  // that Workspace's Space, so a Space chosen by hand stays until then.
  async function lookAtWorkspace() {
    let changed = false;
    try {
      const st = await IOUtils.stat(wsFile);
      if (st.lastModified !== follow.wsStamp) {
        follow.wsStamp = st.lastModified;
        const doc = JSON.parse(await IOUtils.readUTF8(wsFile));
        const was = follow.current;
        follow.desks = Array.isArray(doc.desktops) ? doc.desktops : null;
        follow.current = doc.current || null;
        changed = true;
        if (follow.current && follow.current !== was && Services.prefs.getBoolPref("outputbrowser.spaces.followWorkspace", true)) {
          follow.links = await linksNow();
          const sid = follow.links[follow.current];
          const list = await spaceList();
          if (sid && list.some(x => x.id === sid) && Services.prefs.getStringPref(CURRENT_PREF, "") !== sid) {
            Services.prefs.setStringPref(CURRENT_PREF, sid);
            log("Workspace changed: showing its Space");
          }
        }
      }
    } catch (e) { /* no helper running: the browser works as before */ }
    try {
      const st = await IOUtils.stat(rcFile);
      if (st.lastModified !== follow.rcStamp) { follow.rcStamp = st.lastModified; follow.links = await linksNow(); changed = true; }
    } catch (e) {}
    return changed;
  }
  const deskName = d => d ? (d.name || "Workspace " + d.n) : "";
  function workspacesFor(list) {
    const desks = follow.desks || [];
    const byId = new Map(desks.map(d => [d.id, d]));
    const of = {};
    for (const [w, sid] of Object.entries(follow.links || {})) if (byId.has(w)) of[sid] = { id: w, t: deskName(byId.get(w)) };
    return { workspaces: desks.map(d => ({ id: d.id, t: deskName(d), space: (follow.links || {})[d.id] || null })),
             spaceWorkspace: of, onWorkspace: follow.current };
  }

  // What the page and the address bar show: the Space showing now, its
  // Favorites ("bar") and its shelves ("spaces", the name the page has always
  // read them by), Not sorted yet, and every Space for the switcher.
  async function snapshot() {
    const list = await spaceList(), sp = await current();
    const fav = favGuid(sp), sg = sp.shelves;
    const bar = await tree(fav);
    const c = colours();
    let spaces = [];
    if (sg) {
      const t = await PU.promiseBookmarksTree(sg);
      spaces = (t.children || []).filter(n => n.type === FOLDER && n.guid !== fav).map((n, i) => ({
        g: n.guid, t: n.title || "Shelf", c: c[n.guid] || PALETTE[i % PALETTE.length],
        k: (n.children || []).map(node).filter(Boolean),
      }));
    }
    const skip = new Set([await spacesFolder(false), Services.prefs.getStringPref(ROOT_PREF, "")]);
    for (const x of list) { if (x.shelves) skip.add(x.shelves); if (x.fav !== "toolbar") skip.add(x.fav); }
    const unsorted = [];
    for (const root of [B().menuGuid, B().unfiledGuid, B().mobileGuid])
      for (const n of await tree(root)) if (!skip.has(n.g)) { n.rp = root; unsorted.push(n); }
    const marks = [];
    for (const g of stacks()) { const f = await B().fetch(g); if (f && f.type === B().TYPE_FOLDER) marks.push(g); }
    if (marks.length !== stacks().length) Services.prefs.setStringPref(STACKS_PREF, JSON.stringify(marks));
    // Links to stacks that no longer exist are dropped.
    { const m = openMap(); let gone = 0;
      for (const k of Object.keys(m)) if (!(await B().fetch(m[k]))) { delete m[k]; gone++; }
      if (gone) setOpen(m); }
    const live = liveGroups(), open = Object.entries(openMap()).filter(([id]) => live.has(id)).map(([, g]) => g);
    return { bar, spaces, unsorted, palette: PALETTE, iconOnly: iconOnly(), stacks: marks, open,
             space: { id: sp.id, t: sp.t, c: sp.c }, spaceList: list.map(x => ({ id: x.id, t: x.t, c: x.c })),
             ...workspacesFor(list) };
  }

  // ---- Stacks that are open. A saved stack and its tab group stay linked
  // while the group is open: a tab opened in the group, closed out of it, or
  // moved to another site changes the stack too. Closing the whole group puts
  // the stack back to sleep with everything it had.
  const openMap = () => { const v = jsonPref(OPEN_PREF, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
  const setOpen = m => Services.prefs.setStringPref(OPEN_PREF, JSON.stringify(m));
  function liveGroups() {
    const ids = new Map();
    for (const w of Services.wm.getEnumerator("navigator:browser"))
      for (const g of (w.gBrowser?.tabGroups || [])) { g._obWin = w; ids.set(g.id, g); }
    return ids;
  }
  const keep = u => /^(https?|ftp|file):/.test(u || "");
  const tabUrl = t => { try { return t.linkedBrowser.currentURI.spec; } catch (e) { return ""; } };
  function link(gid, guid) {
    for (const g of liveGroups().values()) { if (g.id === gid) g.setAttribute("ob-stack", guid); else if (g.getAttribute("ob-stack") === guid) g.removeAttribute("ob-stack"); }
    const m = openMap(); for (const k in m) if (m[k] === guid) delete m[k]; m[gid] = guid; setOpen(m); }
  function unlink(gid) { const m = openMap(); if (gid in m) { delete m[gid]; setOpen(m); } }
  async function saveStack(group, shelfGuid) {
    const urls = group.tabs.map(tabUrl).filter(keep);
    const t = group.label || "Group";
    const [made] = await B().insertTree({ guid: shelfGuid, children: [{ type: B().TYPE_FOLDER, title: t,
      children: urls.map(u => ({ url: u, title: (group.tabs.find(x => tabUrl(x) === u)?.label || "").slice(0, 200) })) }] });
    const list = stacks().filter(g => g !== made.guid); list.push(made.guid);
    Services.prefs.setStringPref(STACKS_PREF, JSON.stringify(list));
    link(group.id, made.guid);
    if (!group.label) { try { group.label = t; } catch (e) {} }
    log("saved a stack of " + urls.length + " tabs to a shelf");
    write("stack saved");
    return made.guid;
  }
  // Make the saved stack hold what its group holds now, in the same order.
  const pending = new Map();
  // Sites whose tabs were closed while their group was open. Closing a tab is
  // tidying up, not editing the group: the saved group keeps those sites.
  // Taking a tab out of the group (dragging it out, Remove) still takes its
  // site out, and a tab that goes to another site still changes it.
  const closedSites = new Map();
  let closingWindow = false;
  window.addEventListener("close", () => { closingWindow = true; });
  window.addEventListener("unload", () => { closingWindow = true; });
  function syncSoon(group, why) {
    if (!group || !openMap()[group.id]) return;
    clearTimeout(pending.get(group.id));
    pending.set(group.id, setTimeout(() => { pending.delete(group.id); syncGroup(group, why); }, 500));
  }
  async function syncGroup(group, why) {
    if (closingWindow || window.closed || !group.isConnected || !group.tabs?.length) return;
    const guid = openMap()[group.id];
    if (!guid) return;
    if (!(await B().fetch(guid))) { unlink(group.id); return; }
    // A tab still on its way (blank, loading or not loaded yet) says nothing
    // about where it is going: wait for it rather than take its site out.
    const urls = group.tabs.map(tabUrl);
    if (group.tabs.some((x, i) => x.hasAttribute("pending") || x.hasAttribute("busy") || !urls[i] || urls[i] === "about:blank")) {
      log("open stack waits for its tabs to load (" + why + ")");
      return;
    }
    const want = urls.filter(keep);
    if (!want.length) return;
    const t = await PU.promiseBookmarksTree(guid);
    const have = (t.children || []).filter(n => n.type === SITE);
    const left = [...want];
    let removed = 0, added = 0, kept = 0;
    for (const n of have) {
      const i = left.indexOf(n.uri);
      if (i >= 0) left.splice(i, 1);
      else if (closedSites.get(group.id)?.has(n.uri)) kept++;
      else { await B().remove(n.guid); removed++; }
    }
    for (const u of left) {
      const tab = group.tabs.find(x => tabUrl(x) === u);
      await B().insert({ parentGuid: guid, url: u, title: (tab?.label || "").slice(0, 200) });
      added++;
    }
    // Same order as the tabs. Sites kept from closed tabs stay where they
    // were; the open tabs' sites take the other places, in tab order.
    const now = ((await PU.promiseBookmarksTree(guid)).children || []).filter(n => n.type === SITE);
    const used = new Set(), ordered = [];
    for (const u of want) {
      const n = now.find(x => x.uri === u && !used.has(x.guid));
      if (n) { used.add(n.guid); ordered.push(n); }
    }
    const desired = now.map(n => used.has(n.guid) ? ordered.shift() : n);
    let at = 0;
    for (const n of desired) {
      if (n.index !== at) await B().update({ guid: n.guid, parentGuid: guid, index: at });
      at++;
    }
    if (added || removed) log("open stack kept in step (" + why + "): " + added + " added, " + removed + " taken out" +
                              (kept ? ", " + kept + " closed tabs kept" : ""));
    else if (kept) log("open stack: " + kept + " closed tabs kept in the saved group (" + why + ")");
  }
  const groupOf = t => t?.group || null;
  for (const ev of ["TabGrouped", "TabUngrouped"])
    window.addEventListener(ev, e => {
      const g = e.target?.localName === "tab-group" ? e.target : groupOf(e.detail) || groupOf(e.target);
      syncSoon(g, ev === "TabGrouped" ? "a tab joined" : "a tab left");
      // A tab leaving: its old group is the event's own target or detail.
      if (ev === "TabUngrouped" && e.detail?.localName === "tab-group") syncSoon(e.detail, "a tab left");
    }, true);
  gBrowser.tabContainer.addEventListener("TabClose", e => {
    const g = groupOf(e.target), u = tabUrl(e.target);
    if (g && openMap()[g.id] && u) {
      if (!closedSites.has(g.id)) closedSites.set(g.id, new Set());
      closedSites.get(g.id).add(u);
    }
    syncSoon(g, "a tab closed");
  });
  gBrowser.tabContainer.addEventListener("TabMove", e => syncSoon(groupOf(e.target), "tabs moved"));
  window.addEventListener("TabGroupRemoved", e => {
    const g = e.target;
    if (closingWindow || !g?.id) return;
    clearTimeout(pending.get(g.id)); pending.delete(g.id); closedSites.delete(g.id);
    if (openMap()[g.id]) { unlink(g.id); log("an open stack was closed; it keeps what it had"); write("stack closed"); }
  }, true);
  gBrowser.addTabsProgressListener({
    onLocationChange(browser, webProgress) {
      if (!webProgress?.isTopLevel) return;
      const tab = gBrowser.getTabForBrowser(browser);
      syncSoon(groupOf(tab), "a tab went to another site");
    },
  });

  async function icon(url) {
    if (shared.icons.has(url)) return shared.icons.get(url);
    let d = null;
    try {
      const uri = Services.io.newURI(url);
      const f = PU.favicons;
      if (typeof f.getFaviconForPage === "function") {
        const r = await f.getFaviconForPage(uri, 32);
        d = r?.dataURI?.spec || null;
      } else if (typeof f.getFaviconDataForPage === "function") {
        d = await new Promise(res => f.getFaviconDataForPage(uri, (iu, len, data, mime) => {
          if (!len || !mime) { res(null); return; }
          let s = "";
          for (const b of data) s += String.fromCharCode(b);
          res("data:" + mime + ";base64," + btoa(s));
        }, 32));
      }
    } catch (e) {}
    if (d && !/^data:image\//.test(d)) d = null;
    shared.icons.set(url, d);
    return d;
  }

  // Write what the page shows. Writes never overlap; a request made during a
  // write gets one more write after it.
  async function write(why) {
    if (shared.writing) { shared.again = true; return shared.writing; }
    shared.writing = (async () => {
      do {
        shared.again = false;
        try {
          try { await saveRc(); } catch (e) { log("outputbrowserrc: " + e); }
          const data = await snapshot();
          const icons = {}, urls = new Set();
          const walk = l => { for (const n of l) { if (n.k) walk(n.k); else if (n.u) urls.add(n.u); } };
          walk(data.bar); walk(data.unsorted); data.spaces.forEach(s => walk(s.k));
          for (const u of urls) { const d = await icon(u); if (d) icons[u] = d; }
          const body = { v: Date.now(), data, icons, answers: shared.answers };
          await IOUtils.writeUTF8(dataFile, "obData(" + JSON.stringify(body) + ");\n", { tmpPath: dataFile + ".tmp" });
          try { await writeSaved(data, icons); } catch (e) { log("saved-sites.json: " + e); }
          log("wrote the page's bookmarks (" + why + "): Space " + data.space.t + " of " + data.spaceList.length + ", favorites " + data.bar.length + ", " + data.spaces.length +
              " shelves, " + data.stacks.length + " stacks marked, not sorted " + data.unsorted.length + ", " + Object.keys(icons).length + " icons");
        } catch (e) { log("write: " + e); }
      } while (shared.again);
      shared.writing = null;
    })();
    return shared.writing;
  }

  // For Search: the current Space's favorites and shelves as plain JSON, in
  // the kit's folder (saved-sites.json), each site's icon a PNG beside it.
  // Search draws every icon at one size, so each site gets the largest icon
  // there is: the biggest Firefox has stored for the page, or else the
  // site's own home-screen icon (apple-touch-icon, or its web app manifest),
  // fetched once in the background and kept in site-icons/. "i" is the PNG,
  // at most 192 px; "s" is its width in pixels; "o" marks a site shown on
  // the bar as its icon alone.
  // Another of Output's profiles lives in profiles/ inside the kit's folder;
  // only the first profile's saved sites go to Search.
  const profPath = PathUtils.profileDir || Services.dirsvc.get("ProfD", Ci.nsIFile).path;
  const innerProfile = PathUtils.filename(PathUtils.parent(profPath)) === "profiles";
  const kitDir = innerProfile ? PathUtils.parent(PathUtils.parent(profPath)) : PathUtils.parent(profPath);
  const savedFile = PathUtils.join(kitDir, "saved-sites.json"), iconDir = PathUtils.join(kitDir, "site-icons");
  const homeIndex = PathUtils.join(iconDir, "home-icons.json");
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
  const BIG = 64, MAX = 192, RETRY_DAYS = 7, HOME_V = 3;
  const big = { stored: new Map(), storedAt: 0, home: null, queue: [], busy: false, found: 0 };

  // The largest icon Firefox has stored for the page, as a PNG data URI and
  // its width. Firefox keeps a site's home-screen icon too once a page of it
  // has been opened.
  async function storedIcon(url) {
    if (Date.now() - big.storedAt > 600000) { big.stored.clear(); big.storedAt = Date.now(); }
    if (big.stored.has(url)) return big.stored.get(url);
    let r = null;
    try {
      const f = PU.favicons;
      if (typeof f.getFaviconForPage === "function") {
        const x = await f.getFaviconForPage(Services.io.newURI(url), MAX);
        if (x?.dataURI?.spec) r = await toPng(x.dataURI.spec);
      }
    } catch (e) {}
    big.stored.set(url, r);
    return r;
  }
  // Any image Firefox can draw (PNG, ICO, SVG, WebP...) as a square PNG of at
  // most 192 px, with its width. Nothing is ever drawn larger than it is.
  async function toPng(src, squareOnly) {
    try {
      const img = new window.Image();
      img.decoding = "sync";
      await new Promise((ok, bad) => { img.onload = ok; img.onerror = bad; img.src = src; });
      let w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) { w = h = MAX; }   // an SVG with no size of its own
      if (squareOnly && Math.max(w, h) > 1.2 * Math.min(w, h)) return null;
      const side = Math.min(MAX, Math.max(w, h));
      const c = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
      c.width = c.height = side;
      const k = side / Math.max(w, h), dw = Math.round(w * k), dh = Math.round(h * k);
      const cx = c.getContext("2d");
      cx.imageSmoothingQuality = "high";
      cx.drawImage(img, Math.round((side - dw) / 2), Math.round((side - dh) / 2), dw, dh);
      return { d: c.toDataURL("image/png"), s: side };
    } catch (e) { return null; }
  }
  async function loadHome() {
    if (big.home) return big.home;
    try { big.home = JSON.parse(await IOUtils.readUTF8(homeIndex)); } catch (e) { big.home = {}; }
    return big.home;
  }
  const originOf = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.origin : null; } catch (e) { return null; } };
  async function get(url, kind, signedIn) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 8000);
    try {
      const r = await fetch(url, { credentials: signedIn ? "include" : "omit", signal: ac.signal, redirect: "follow" });
      if (!r.ok) return null;
      if (kind === "text") return { text: (await r.text()).slice(0, 400000), url: r.url };
      if (kind === "json") return { json: await r.json(), url: r.url };
      const b = await r.blob();
      return b.size && b.size < 2000000 ? b : null;
    } catch (e) { return null; } finally { clearTimeout(t); }
  }
  const sizeOf = v => Math.max(0, ...String(v || "").split(/\s+/).map(x => x.toLowerCase() === "any" ? 512 : parseInt(x, 10) || 0));
  // A site's home-screen icon: the largest one its home page or its manifest
  // offers, then /apple-touch-icon.png, then the largest picture inside
  // /favicon.ico (many hold 48, 64 or 256 px ones). The home page first; if
  // it has nothing of 64 px or more, the saved page itself. The best one
  // found is kept even when smaller than 64, if it beats what's stored.
  async function iconLinks(pageUrl, cands, notes) {
    let page = await get(pageUrl, "text"), signedIn = false;
    // Sent off to another site (a sign-in page, as Drive does): ask once more
    // as you, with the site's own sign-in, so the page you actually see is
    // read. Only that site gets asked.
    if (page && new URL(page.url).host !== new URL(pageUrl).host) {
      const again = await get(pageUrl, "text", true);
      if (again && new URL(again.url).host === new URL(pageUrl).host) { page = again; signedIn = true; notes.push("signed in"); }
    }
    if (!page) { notes.push(new URL(pageUrl).pathname + " unreachable"); return; }
    const doc = new DOMParser().parseFromString(page.text, "text/html");
    const base = doc.querySelector("base[href]")?.getAttribute("href");
    const abs = h => { try { return new URL(h, new URL(base || page.url, page.url)).href; } catch (e) { return null; } };
    let n0 = cands.length;
    for (const l of doc.querySelectorAll("link[rel][href]")) {
      const rel = l.getAttribute("rel").toLowerCase().split(/\s+/);
      const u = abs(l.getAttribute("href"));
      if (!u) continue;
      if (rel.includes("apple-touch-icon") || rel.includes("apple-touch-icon-precomposed")) cands.push({ u, n: sizeOf(l.getAttribute("sizes")) || 180 });
      else if (rel.includes("icon")) cands.push({ u, n: sizeOf(l.getAttribute("sizes")) || (/\.svg(\?|#|$)/i.test(u) ? 512 : 1) });
      else if (rel.includes("manifest")) {
        const m = await get(u, "json", signedIn && new URL(u).host === new URL(pageUrl).host);
        for (const i of (Array.isArray(m?.json?.icons) ? m.json.icons : [])) {
          if (!i?.src || /maskable/.test(i.purpose || "") && !/any/.test(i.purpose || "")) continue;
          try { cands.push({ u: new URL(i.src, m.url).href, n: sizeOf(i.sizes) || 1 }); } catch (e) {}
        }
      }
    }
    // A site's own logo picture, which some (Google's home page) give
    // instead of a large icon. Only square ones are used.
    const logo = doc.querySelector('meta[itemprop="image"][content]')?.getAttribute("content");
    if (logo && abs(logo)) cands.push({ u: abs(logo), n: 2, square: true });
    notes.push(new URL(page.url).host + new URL(page.url).pathname + " " + (cands.length - n0) + " offered");
  }
  async function tryIcons(cands, seen) {
    // Nearest to 192 first, larger before smaller; unsized ones last.
    cands.sort((a, b) => (Math.abs(a.n - MAX) + (a.n < MAX ? 1000 : 0)) - (Math.abs(b.n - MAX) + (b.n < MAX ? 1000 : 0)));
    let best = null;
    for (const c of cands) {
      if (seen.has(c.u)) continue; seen.add(c.u);
      const b = await get(c.u, "blob");
      if (!b) continue;
      const src = URL.createObjectURL(b);
      // For an .ico, ask for the largest picture inside it.
      const p = await toPng(src + "#-moz-resolution=256,256", c.square);
      URL.revokeObjectURL(src);
      if (p && (!best || p.s > best.s)) best = p;
      if (best && best.s >= BIG) break;
    }
    return best;
  }
  async function fetchHome(origin, sample) {
    const notes = [], seen = new Set();
    let cands = [];
    await iconLinks(origin + "/", cands, notes);
    cands.push({ u: origin + "/apple-touch-icon.png", n: 180 }, { u: origin + "/favicon.ico", n: 1 });
    let best = await tryIcons(cands, seen);
    if ((!best || best.s < BIG) && sample && originOf(sample) === origin && sample.replace(/#.*/, "") !== origin + "/") {
      cands = [];
      await iconLinks(sample, cands, notes);
      const more = await tryIcons(cands, seen);
      if (more && (!best || more.s > best.s)) best = more;
    }
    log("home-screen icon: " + origin + ": " + notes.join(", ") + "; " + (best ? best.s + " px" : "none"));
    return best;
  }
  // One site at a time, in the background; a site with no icon to find is
  // asked again after a week.
  function wantHome(origin, sample) {
    if (!origin || big.queue.some(q => q.origin === origin)) return;
    big.queue.push({ origin, sample });
    if (!big.busy) runHome();
  }
  async function runHome() {
    big.busy = true;
    const home = await loadHome();
    let changed = 0, tried = 0;
    while (big.queue.length && !window.closed) {
      const { origin, sample } = big.queue.shift();
      const was = home[origin];
      // A find of 64 px or more is kept for good; anything less is looked
      // for again after a week, or at once after this search got wider.
      if (was && (was.s >= BIG || was.v === HOME_V && Date.now() - (was.at || 0) < RETRY_DAYS * 864e5)) continue;
      tried++;
      const p = await fetchHome(origin, sample);
      if (p && (!was?.f || p.s > (was.s || 0))) {
        const f = PathUtils.join(iconDir, "home-" + hash(origin) + ".png");
        try {
          await IOUtils.makeDirectory(iconDir, { ignoreExisting: true });
          await IOUtils.write(f, Uint8Array.from(atob(p.d.split(",")[1]), c => c.charCodeAt(0)));
          home[origin] = { f, s: p.s, at: Date.now(), v: HOME_V }; changed++;
        } catch (e) { home[origin] = { ...(was || {}), at: Date.now(), v: HOME_V }; }
      } else home[origin] = { ...(was || {}), at: Date.now(), v: HOME_V };
    }
    try { await IOUtils.makeDirectory(iconDir, { ignoreExisting: true });
      await IOUtils.writeUTF8(homeIndex, JSON.stringify(home), { tmpPath: homeIndex + ".tmp" }); } catch (e) {}
    big.busy = false;
    if (tried) log("home-screen icons: looked for " + tried + " sites, found " + changed);
    if (changed) write("home-screen icons found");
  }
  // The icon for one saved site: whichever is larger of the stored one and
  // the home-screen one; a small stored one sends for the home-screen icon.
  async function iconFor(u, small) {
    const home = (await loadHome())[originOf(u)];
    const st = await storedIcon(u);
    if (home?.f && (!st || home.s >= st.s)) { if (home.s < BIG) wantHome(originOf(u), u); return { i: home.f, s: home.s }; }
    if (!st || st.s < BIG) wantHome(originOf(u), u);
    const p = st || (small ? await toPng(small) : null);
    if (!p) return null;
    const f = PathUtils.join(iconDir, hash(u) + "-" + p.s + ".png");
    try {
      if (!(await IOUtils.exists(f))) { await IOUtils.makeDirectory(iconDir, { ignoreExisting: true });
        await IOUtils.write(f, Uint8Array.from(atob(p.d.split(",")[1]), c => c.charCodeAt(0))); }
      return { i: f, s: p.s };
    } catch (e) { return null; }
  }
  // A site's name for Search: its bookmark title, unless that is only its
  // address; then the page's title from history; then its host.
  async function siteName(n) {
    const t = (n.t || "").trim();
    const bare = x => x.replace(/^https?:\/\//, "").replace(/\/$/, "");
    if (t && bare(t) !== bare(n.u) && !/^https?:\/\//.test(t)) return t;
    try { const h = await PU.history.fetch(n.u); if (h?.title && !/^https?:\/\//.test(h.title)) return h.title; } catch (e) {}
    try { return new URL(n.u).hostname.replace(/^www\./, ""); } catch (e) { return n.u; }
  }
  async function writeSaved(data, icons) {
    if (innerProfile) return;
    // Off in Settings: Search gets nothing to show.
    if (!Services.prefs.getBoolPref("outputbrowser.search.savedSites", true)) {
      await IOUtils.remove(savedFile, { ignoreAbsent: true });
      return;
    }
    // "o": shown on the bar as its icon alone, and so in Search too.
    const shown = data.iconOnly || [];
    const plain = async l => { const out = [];
      for (const n of l) {
        if (n.k) out.push({ t: n.t || "", k: await plain(n.k) });
        else if (n.u) { const o = { t: await siteName(n), u: n.u }; const ic = await iconFor(n.u, icons[n.u]); if (ic) { o.i = ic.i; o.s = ic.s; } if (shown.includes(n.g)) o.o = true; out.push(o); }
      } return out; };
    const body = { v: 1, space: data.space.t, all: SAVED, favorites: await plain(data.bar),
                   shelves: await Promise.all(data.spaces.map(async s => ({ t: s.t, k: await plain(s.k) }))) };
    await IOUtils.writeUTF8(savedFile, JSON.stringify(body), { tmpPath: savedFile + ".tmp" });
  }

  function answer(id, ok, r) {
    shared.answers.push({ id, ok, r: r === undefined ? null : r });
    if (shared.answers.length > 30) shared.answers.splice(0, shared.answers.length - 30);
  }

  async function parentFor(to) {
    if (to === "bar") return favGuid(await current());
    if (to === "unsorted") return B().unfiledGuid;
    return to;
  }
  async function copyTo(guid, parentGuid, index) {
    const t = await PU.promiseBookmarksTree(guid);
    const strip = n => n.type === FOLDER
      ? { type: B().TYPE_FOLDER, title: n.title || "", children: (n.children || []).map(strip).filter(Boolean) }
      : n.type === SITE ? { url: n.uri, title: n.title || "" } : null;
    const item = strip(t);
    if (!item) return;
    const [made] = await B().insertTree({ guid: parentGuid, children: [item] });
    if (made && index >= 0) await B().update({ guid: made.guid, parentGuid, index });
  }
  const goodUrl = s => { try { const u = new URL(s); return /^(https?|ftp|file):$/.test(u.protocol) ? u.href : null; } catch (e) { return null; } };

  async function act(d) {
    switch (d.c) {
      case "openStack": {
        // From outside (Search): these sites as one stack. The request came
        // in a tab of its own; when the browser gave it a window of its own,
        // the stack goes to the window that was already there.
        const last = Services.prefs.getStringPref("outputbrowser.stack.last", "");
        if (last === d.id) { log("open a stack from outside: already done"); return 0; }
        Services.prefs.setStringPref("outputbrowser.stack.last", d.id);
        const urls = (Array.isArray(d.urls) ? d.urls : []).filter(u => typeof u === "string" && /^https?:/.test(u)).slice(0, 40);
        if (!urls.length) return 0;
        const reqTab = d._browser ? gBrowser.getTabForBrowser(d._browser) : null;
        const wins = [...Services.wm.getEnumerator("navigator:browser")].filter(w => !w.closed && w.gBrowser);
        const alone = reqTab && gBrowser.tabs.length === 1;
        const w = alone ? (wins.find(x => x !== window) || window) : window;
        // The request's own tab goes first, once it has finished loading, and
        // the stack is made after, outside the load that brought the request.
        if (reqTab) {
          for (let k = 0; k < 30 && reqTab.hasAttribute("busy"); k++) await new Promise(r => setTimeout(r, 100));
          if (alone && w !== window) window.close();
          else if (gBrowser.tabs.length > 1) gBrowser.removeTab(reqTab, { animate: false });
          await new Promise(r => setTimeout(r, 50));
        }
        const before = w.gBrowser.tabs.length;
        const tabs = urls.map(u => w.gBrowser.addTrustedTab(u, { inBackground: true, skipAnimation: true }));
        let g = null;
        try { g = w.gBrowser.addTabGroup(tabs, { label: String(d.t || "").slice(0, 80), isUserTriggered: true }); } catch (e) { log("tab group: " + e); }
        w.gBrowser.selectedTab = tabs[0];
        try { w.focus(); } catch (e) {}
        log("open a stack from outside: " + wins.length + " windows, request " + (alone ? "alone in its window" : "in a window of " + gBrowser.tabs.length + " tabs") +
            ", stack into " + (w === window ? "this window" : "the other window") + " (" + before + " -> " + w.gBrowser.tabs.length + " tabs; made " +
            tabs.filter(t => t && t.isConnected).length + " connected), group " + (g ? "made" : "NOT made"));
        setTimeout(() => log("open a stack from outside, 2 s later: " + tabs.filter(t => t.isConnected && !t.closing).length + " of " + tabs.length +
          " tabs still open, group " + (g && g.isConnected ? "still there" : "gone")), 2000);
        return tabs.length;
      }
      case "load": return true;
      case "move": {
        const parentGuid = await parentFor(d.to);
        const index = Number.isInteger(d.index) ? d.index : -1;
        const item = await B().fetch(d.g);
        if (!item || parentGuid === d.g) return false;
        // Onto the Favorites from anywhere else, a copy: it stays on its shelf too.
        if (d.to === "bar" && item.parentGuid !== parentGuid) {
          await copyTo(d.g, parentGuid, index);
          log("copied to the bar");
        } else {
          await B().update({ guid: d.g, parentGuid, index: index < 0 ? B().DEFAULT_INDEX : index });
          log("moved an item");
        }
        return true;
      }
      case "newShelf": {
        const sg = await shelvesGuid(await current(), true);
        const f = await B().insert({ parentGuid: sg, type: B().TYPE_FOLDER, title: String(d.t || "New shelf").slice(0, 80) });
        log("new shelf");
        return f.guid;
      }
      case "moveShelf": {
        // A shelf goes in front of another shelf, or to the end.
        const sg = await shelvesGuid(await current(), true);
        const item = await B().fetch(d.g);
        if (!item || item.parentGuid !== sg) return false;
        let index = B().DEFAULT_INDEX;
        if (d.before) {
          const t = await B().fetch(d.before);
          if (!t || t.parentGuid !== sg || t.guid === d.g) return false;
          index = t.index > item.index ? t.index - 1 : t.index;
        }
        await B().update({ guid: d.g, parentGuid: sg, index });
        log("moved a shelf");
        return true;
      }
      case "makeShelf": {
        const sg = await shelvesGuid(await current(), true);
        await B().update({ guid: d.g, parentGuid: sg, index: B().DEFAULT_INDEX });
        log("made a shelf from a folder");
        return true;
      }
      case "unmakeShelf":
        // The shelf and everything on it go back to Not sorted yet. Nothing is deleted.
        await B().update({ guid: d.g, parentGuid: B().unfiledGuid, index: B().DEFAULT_INDEX });
        log("a shelf went back to Not sorted yet");
        return true;
      case "newSpace": {
        const root = await spacesRoot();
        const list = await spaceList();
        const t = String(d.t || "New space").slice(0, 80);
        const f = await B().insert({ parentGuid: root, type: B().TYPE_FOLDER, title: t });
        const fav = await B().insert({ parentGuid: f.guid, type: B().TYPE_FOLDER, title: "Favorites", index: 0 });
        const id = "s" + Date.now().toString(36);
        list.push({ id, t, c: PALETTE[list.length % PALETTE.length], fav: fav.guid, shelves: f.guid });
        Services.prefs.setStringPref(LIST_PREF, JSON.stringify(list));
        Services.prefs.setStringPref(CURRENT_PREF, id);
        log("new Space, now showing");
        return id;
      }
      case "linkSpace": {
        const list = await spaceList();
        if (!list.some(x => x.id === d.sid)) return false;
        await linkSpace(d.sid, d.wid ? String(d.wid) : null);
        write("a Space's Workspace changed");
        return true;
      }
      case "switchSpace": {
        const list = await spaceList();
        if (!list.some(x => x.id === d.sid)) return false;
        Services.prefs.setStringPref(CURRENT_PREF, d.sid);
        log("showing another Space");
        return true;
      }
      case "renameSpace": {
        const list = await spaceList(), sp = list.find(x => x.id === d.sid);
        if (!sp) return false;
        sp.t = String(d.t || sp.t).slice(0, 80);
        Services.prefs.setStringPref(LIST_PREF, JSON.stringify(list));
        if (sp.fav !== "toolbar" && sp.shelves) await B().update({ guid: sp.shelves, title: sp.t });
        return true;
      }
      case "removeSpace": {
        // The Space's folder, with its favorites and shelves, goes back to Not
        // sorted yet. Nothing is deleted. The first Space always stays.
        const list = await spaceList(), i = list.findIndex(x => x.id === d.sid);
        if (i <= 0) return false;
        const [sp] = list.splice(i, 1);
        if (sp.shelves) await B().update({ guid: sp.shelves, parentGuid: B().unfiledGuid, index: B().DEFAULT_INDEX });
        Services.prefs.setStringPref(LIST_PREF, JSON.stringify(list));
        if (Services.prefs.getStringPref(CURRENT_PREF, "") === sp.id) Services.prefs.setStringPref(CURRENT_PREF, list[0].id);
        const root = Services.prefs.getStringPref(ROOT_PREF, "");
        if (root) { const t = await PU.promiseBookmarksTree(root); if (t && !(t.children || []).length) { await B().remove(root); Services.prefs.clearUserPref(ROOT_PREF); } }
        log("a Space went back to Not sorted yet");
        return true;
      }
      case "stack": {
        const list = stacks().filter(g => g !== d.g);
        if (d.on) list.push(d.g);
        Services.prefs.setStringPref(STACKS_PREF, JSON.stringify(list));
        log(d.on ? "a folder became a stack" : "a stack became a folder");
        return true;
      }
      case "rename":
        await B().update({ guid: d.g, title: String(d.t || "").slice(0, 200) });
        return true;
      case "colour":
        if (/^#[0-9a-f]{6}$/i.test(d.colour)) setColour(d.g, d.colour);
        return true;
      case "add": {
        const parentGuid = await parentFor(d.to);
        let made;
        if (d.url) {
          const u = goodUrl(d.url);
          if (!u) return false;
          made = await B().insert({ parentGuid, url: u, title: String(d.t || new URL(u).host.replace(/^www\./, "")).slice(0, 200) });
        } else {
          made = await B().insert({ parentGuid, type: B().TYPE_FOLDER, title: String(d.t || "New folder").slice(0, 200) });
        }
        log("added an item");
        return made.guid;
      }
      case "remove": {
        // Kept for Undo while this window is open: the whole item, and where it was.
        const item = await B().fetch(d.g);
        if (!item) return false;
        const tree = await PU.promiseBookmarksTree(d.g);
        const id = "u" + Date.now().toString(36);
        shared.undo.set(id, { parentGuid: item.parentGuid, index: item.index, tree });
        await B().remove(d.g);
        log("deleted " + (item.type === B().TYPE_FOLDER ? "a folder" : "a bookmark"));
        return id;
      }
      case "restore": {
        const u = shared.undo.get(d.u);
        if (!u) return false;
        shared.undo.delete(d.u);
        const strip = n => n.type === FOLDER
          ? { type: B().TYPE_FOLDER, title: n.title || "", children: (n.children || []).map(strip).filter(Boolean) }
          : n.type === SITE ? { url: n.uri, title: n.title || "" } : null;
        const [made] = await B().insertTree({ guid: u.parentGuid, children: [strip(u.tree)] });
        if (made) await B().update({ guid: made.guid, parentGuid: u.parentGuid, index: u.index });
        log("put back what was deleted");
        return made ? made.guid : true;
      }
      case "setUrl": {
        const u = goodUrl(d.url);
        if (!u) return false;
        await B().update({ guid: d.g, url: u });
        return true;
      }
      case "iconOnly": {
        const list = iconOnly().filter(g => g !== d.g);
        if (d.on) list.push(d.g);
        Services.prefs.setStringPref(ICON_PREF, JSON.stringify(list));
        return true;
      }
      case "copy": {
        const u = goodUrl(d.url);
        if (!u) return false;
        Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(u);
        return true;
      }
      case "import": {
        const MU = window.MigrationUtils || ChromeUtils.importESModule("resource:///modules/MigrationUtils.sys.mjs").MigrationUtils;
        // Over the page itself (a dialog on its tab), not over Firefox's settings.
        MU.showMigrationWizard(window, { tabModal: true, entrypoint: MU.MIGRATION_ENTRYPOINTS?.BOOKMARKS_MANAGER || MU.MIGRATION_ENTRYPOINTS?.UNKNOWN });
        return true;
      }
      case "openPrivate": {
        const u = goodUrl(d.url);
        if (!u) return false;
        openTrustedLinkIn(u, "window", { private: true });
        return true;
      }
      case "open": {
        const u = goodUrl(d.url);
        if (!u) return false;
        openTrustedLinkIn(u, "tab", { inBackground: !!d.background });
        return true;
      }
      case "openAll": {
        // An open stack is shown, not opened twice.
        const live = liveGroups();
        const m = openMap();
        log("open all: " + (stacks().includes(d.g) ? "a stack" : "a folder") + ", " + Object.keys(m).length + " open stacks, " + live.size + " groups; " +
            "links " + Object.entries(m).map(([k, v]) => k.slice(-6) + (live.has(k) ? "+" : "-") + (v === d.g ? "=" : "")).join(" ") +
            "; marked " + [...live.values()].filter(x => x.getAttribute("ob-stack") === d.g).length);
        // By the mark on the group, or by the group's id kept in the settings.
        const found = [...live.values()].find(x => x.getAttribute("ob-stack") === d.g) ||
                      live.get(Object.keys(m).find(k => m[k] === d.g && live.has(k)));
        if (found) {
          // The group's own browser window, not the page's.
          const g = found, w = g._obWin || g.ownerDocument?.defaultView;
          try {
            if (g.collapsed) g.collapsed = false;
            w.gBrowser.selectedTab = g.tabs[0];
            w.focus();
            log("showed an open stack");
          } catch (e) { log("open all: showing the open stack: " + e); }
          return g.tabs.length;
        }
        const t = await PU.promiseBookmarksTree(d.g);
        const urls = [];
        const walk = n => { if (n.type === SITE && /^https?:/.test(n.uri)) urls.push(n.uri); (n.children || []).forEach(walk); };
        walk(t);
        if (!urls.length) { log("open all: nothing to open"); return 0; }
        const tabs = urls.slice(0, 40).map(u => gBrowser.addTrustedTab(u, { inBackground: true, skipAnimation: true }));
        try {
          const g = gBrowser.addTabGroup(tabs, { label: t.title || "", isUserTriggered: true });
          if (g && stacks().includes(d.g)) { link(g.id, d.g); log("an open stack is linked to its saved one"); }
        } catch (e) { log("tab group: " + e); }
        gBrowser.selectedTab = tabs[0];
        log("opened " + tabs.length + " sites in a tab group");
        return tabs.length;
      }
    }
    return null;
  }

  async function handle(d) {
    if (!d || typeof d.c !== "string" || typeof d.id !== "string") return;
    if (shared.seen.has(d.id)) return;
    shared.seen.add(d.id);
    if (shared.seen.size > 500) shared.seen = new Set([...shared.seen].slice(-200));
    try { answer(d.id, true, await act(d)); }
    catch (e) { log(d.c + ": " + e); answer(d.id, false, String(e)); }
    await write(d.c);
  }

  // Requests arrive in the start page's own address.
  gBrowser.addTabsProgressListener({
    onLocationChange(browser, webProgress, request, location) {
      if (!webProgress?.isTopLevel || !location) return;
      let spec;
      try { spec = location.spec; } catch (e) { return; }
      if (!spec.startsWith(START + "#ob=") && !spec.startsWith(SAVED + "#ob=")) return;
      let d;
      try { d = JSON.parse(decodeURIComponent(location.ref.slice(3))); } catch (e) { log("unreadable request"); return; }
      if (d.c === "openStack") d._browser = browser;
      handle(d);
    },
  });

  // Changes made anywhere (the Library, another device through sync) reach
  // the page on its next look.
  let soon = null;
  const onChange = () => { clearTimeout(soon); soon = setTimeout(() => write("bookmarks changed"), 300); };
  const KINDS = ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed"];
  PU.observers.addListener(KINDS, onChange);
  const prefWatch = { observe: () => onChange() };
  for (const k of [CURRENT_PREF, STACKS_PREF, LIST_PREF, OPEN_PREF, "outputbrowser.search.savedSites"]) Services.prefs.addObserver(k, prefWatch);
  window.addEventListener("unload", () => {
    PU.observers.removeListener(KINDS, onChange);
    for (const k of [CURRENT_PREF, STACKS_PREF, LIST_PREF, OPEN_PREF, "outputbrowser.search.savedSites"]) Services.prefs.removeObserver(k, prefWatch);
  }, { once: true });
  // The address bar's bookmarks surface (surface.js) reads the same places.
  // Favorites of the Space you're in, for the menus: is a page one, add it,
  // take it out. Only the favorites row itself counts, not folders in it.
  async function favoriteOf(url) {
    const t = await PU.promiseBookmarksTree(favGuid(await current()));
    return (t.children || []).find(n => n.type === SITE && n.uri === url)?.guid || null;
  }
  async function addFavorite(url, title) {
    if (!/^(https?|file):/.test(url || "") || await favoriteOf(url)) return false;
    await B().insert({ parentGuid: favGuid(await current()), url, title: String(title || "").slice(0, 200) });
    log("added a favorite from a menu");
    return true;
  }
  async function removeFavorite(url) {
    const g = await favoriteOf(url);
    if (!g) return false;
    await B().remove(g);
    log("took a favorite out from a menu");
    return true;
  }
  window.obBookmarks = { act: async d => { const r = await act(d); write(d.c); return r; }, snapshot, iconOnly, saveStack, openMap, favoriteOf, addFavorite, removeFavorite,
    spaceName: async () => (await current()).t, newShelf: async t => {
    const sg = await shelvesGuid(await current(), true);
    return (await B().insert({ parentGuid: sg, type: B().TYPE_FOLDER, title: String(t || "New shelf").slice(0, 80) })).guid;
  } };
  write("window opened");
  // A look a second at the Workspace and the links. Each window looks for
  // itself; they agree, as the Space showing is one setting for all of them.
  const look = setInterval(() => { lookAtWorkspace().then(ch => { if (ch) write("Workspace or links changed"); }); }, 1000);
  window.addEventListener("unload", () => clearInterval(look), { once: true });
  log("ready in this window");
})();
