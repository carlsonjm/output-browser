// Output Browser: the organiser's helper on the browser's side. The start page
// asks for the bookmarks and asks for changes; this answers from Firefox's own
// bookmarks, so everything the page shows and changes syncs with the account.
//
// Where things live:
//   the bar            Firefox's bookmarks toolbar folder
//   each Space         a folder inside one "Spaces" folder in Other Bookmarks;
//                      its order is the folders' order there
//   a Space's colour   a small setting kept by this browser, by folder
//   Not sorted yet     everything in the bookmarks menu, Other Bookmarks and
//                      Mobile bookmarks that isn't in a Space
import { PlacesUtils } from "resource://gre/modules/PlacesUtils.sys.mjs";

const log = m => console.log("[output-browser] organiser: " + m);
const B = () => PlacesUtils.bookmarks;
const SPACES_PREF = "outputbrowser.spaces.folder";
const COLOURS_PREF = "outputbrowser.spaces.colours";
const PALETTE = ["#6fa8c9", "#7fc8a9", "#9b86c9", "#d9a35b", "#c98a9b", "#8fb86f", "#c9b86f", "#6fc9c2"];
const FOLDER = "text/x-moz-place-container";
const SITE = "text/x-moz-place";

const icons = new Map();
const live = new Set();
let observing = false, pending = null;

function colours() {
  try { return JSON.parse(Services.prefs.getStringPref(COLOURS_PREF, "{}")) || {}; } catch (e) { return {}; }
}
function setColour(guid, c) {
  const all = colours();
  all[guid] = c;
  Services.prefs.setStringPref(COLOURS_PREF, JSON.stringify(all));
}

// The Spaces folder: found by the guid kept here, or by name (it may arrive
// through sync from another device), or made the first time.
async function spacesFolder(make) {
  const kept = Services.prefs.getStringPref(SPACES_PREF, "");
  if (kept) {
    const f = await B().fetch(kept);
    if (f && f.type === B().TYPE_FOLDER) return f.guid;
  }
  const tree = await PlacesUtils.promiseBookmarksTree(B().unfiledGuid);
  const found = (tree.children || []).find(n => n.type === FOLDER && n.title === "Spaces");
  if (found) { Services.prefs.setStringPref(SPACES_PREF, found.guid); return found.guid; }
  if (!make) return null;
  const f = await B().insert({ parentGuid: B().unfiledGuid, type: B().TYPE_FOLDER, title: "Spaces", index: 0 });
  Services.prefs.setStringPref(SPACES_PREF, f.guid);
  log("made the Spaces folder in Other Bookmarks");
  return f.guid;
}

// A bookmark or folder, as the page draws it.
function node(n) {
  if (n.type === FOLDER) return { g: n.guid, i: n.index, t: n.title || "Folder", k: (n.children || []).map(node).filter(Boolean) };
  if (n.type === SITE) return { g: n.guid, i: n.index, t: n.title || "", u: n.uri };
  return null;
}
async function tree(guid) {
  const t = await PlacesUtils.promiseBookmarksTree(guid);
  return t ? (t.children || []).map(node).filter(Boolean) : [];
}

async function load() {
  const sg = await spacesFolder(false);
  const bar = await tree(B().toolbarGuid);
  const c = colours();
  let spaces = [];
  if (sg) {
    const t = await PlacesUtils.promiseBookmarksTree(sg);
    spaces = (t.children || []).filter(n => n.type === FOLDER).map((n, i) => ({
      g: n.guid, t: n.title || "Space", c: c[n.guid] || PALETTE[i % PALETTE.length],
      k: (n.children || []).map(node).filter(Boolean),
    }));
  }
  const unsorted = [];
  for (const root of [B().menuGuid, B().unfiledGuid, B().mobileGuid]) {
    for (const n of await tree(root)) if (n.g !== sg) { n.rp = root; unsorted.push(n); }
  }
  return { bar, spaces, unsorted, palette: PALETTE };
}

async function icon(url) {
  if (icons.has(url)) return icons.get(url);
  let d = null;
  try {
    const uri = Services.io.newURI(url);
    const f = PlacesUtils.favicons;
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
  icons.set(url, d);
  return d;
}

// Where a drop lands: the bar, Not sorted yet, a Space or a folder.
async function parentFor(to) {
  if (to === "bar") return B().toolbarGuid;
  if (to === "unsorted") return B().unfiledGuid;
  return to;
}
async function copyTo(guid, parentGuid, index) {
  const t = await PlacesUtils.promiseBookmarksTree(guid);
  const strip = n => n.type === FOLDER
    ? { type: B().TYPE_FOLDER, title: n.title || "", children: (n.children || []).map(strip).filter(Boolean) }
    : n.type === SITE ? { url: n.uri, title: n.title || "" } : null;
  const item = strip(t);
  if (!item) return;
  if (index >= 0) {
    // insertTree has no index of its own: put it at the end, then move it.
    const [made] = await B().insertTree({ guid: parentGuid, children: [item] });
    if (made) await B().update({ guid: made.guid, parentGuid, index });
  } else {
    await B().insertTree({ guid: parentGuid, children: [item] });
  }
}

function changed() {
  clearTimeout(pending);
  pending = setTimeout(() => {
    for (const a of live) { try { a.sendAsyncMessage("changed"); } catch (e) { live.delete(a); } }
  }, 150);
}
function observe() {
  if (observing) return;
  observing = true;
  PlacesUtils.observers.addListener(
    ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed"],
    changed);
}

export class OBStartParent extends JSWindowActorParent {
  didDestroy() { live.delete(this); }

  async receiveMessage({ name, data }) {
    if (name !== "req" || !data || typeof data.c !== "string") return null;
    live.add(this);
    observe();
    const win = this.browsingContext.topChromeWindow;
    const d = data;
    switch (d.c) {
      case "load": {
        const r = await load();
        log("page loaded: bar " + r.bar.length + ", " + r.spaces.length + " Spaces, not sorted " + r.unsorted.length);
        return r;
      }
      case "icons": {
        const out = {};
        for (const u of (d.urls || []).slice(0, 600)) if (typeof u === "string") out[u] = await icon(u);
        return out;
      }
      case "move": {
        // From a Space to a Space (or a folder) the item moves. Onto the bar it
        // is copied, so it stays in its Space too.
        const parentGuid = await parentFor(d.to);
        const index = Number.isInteger(d.index) ? d.index : -1;
        const item = await B().fetch(d.g);
        if (!item) return false;
        if (parentGuid === d.g) return false;
        if (parentGuid === B().toolbarGuid && item.parentGuid !== B().toolbarGuid) {
          await copyTo(d.g, parentGuid, index);
          log("copied to the bar");
        } else {
          await B().update({ guid: d.g, parentGuid, index: index < 0 ? B().DEFAULT_INDEX : index });
          log("moved an item");
        }
        return true;
      }
      case "newSpace": {
        const sg = await spacesFolder(true);
        const f = await B().insert({ parentGuid: sg, type: B().TYPE_FOLDER, title: String(d.t || "New space").slice(0, 80) });
        const n = (await PlacesUtils.promiseBookmarksTree(sg)).children.filter(x => x.type === FOLDER).length;
        setColour(f.guid, d.colour || PALETTE[(n - 1) % PALETTE.length]);
        log("new Space");
        return f.guid;
      }
      case "makeSpace": {
        // A folder becomes a Space: it moves into the Spaces folder, contents and all.
        const sg = await spacesFolder(true);
        await B().update({ guid: d.g, parentGuid: sg, index: B().DEFAULT_INDEX });
        const n = (await PlacesUtils.promiseBookmarksTree(sg)).children.filter(x => x.type === FOLDER).length;
        if (!colours()[d.g]) setColour(d.g, PALETTE[(n - 1) % PALETTE.length]);
        log("made a Space from a folder");
        return true;
      }
      case "moveSpace": {
        const sg = await spacesFolder(true);
        await B().update({ guid: d.g, parentGuid: sg, index: Math.max(0, d.index | 0) });
        return true;
      }
      case "unmakeSpace": {
        // A Space stops being one: the folder and everything in it go back to
        // Not sorted yet. Nothing is deleted.
        await B().update({ guid: d.g, parentGuid: B().unfiledGuid, index: B().DEFAULT_INDEX });
        log("a Space went back to Not sorted yet");
        return true;
      }
      case "rename":
        await B().update({ guid: d.g, title: String(d.t || "").slice(0, 200) });
        return true;
      case "colour":
        if (/^#[0-9a-f]{6}$/i.test(d.colour)) setColour(d.g, d.colour);
        changed();
        return true;
      case "add": {
        const parentGuid = await parentFor(d.to);
        if (d.url) {
          let u;
          try { u = new URL(d.url); } catch (e) { return false; }
          if (!/^(https?|ftp|file):$/.test(u.protocol)) return false;
          await B().insert({ parentGuid, url: u.href, title: String(d.t || u.host.replace(/^www\./, "")).slice(0, 200) });
        } else {
          await B().insert({ parentGuid, type: B().TYPE_FOLDER, title: String(d.t || "New folder").slice(0, 200) });
        }
        log("added to " + (d.to === "bar" ? "the bar" : "a Space"));
        return true;
      }
      case "open": {
        let u;
        try { u = new URL(d.url); } catch (e) { return false; }
        if (!/^(https?|ftp|file):$/.test(u.protocol)) return false;
        win.openTrustedLinkIn(u.href, d.where === "tab" ? "tab" : "current",
          { inBackground: !!d.background, triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        return true;
      }
      case "openAll": {
        // Every site in a folder, in a new tab group named after it.
        const t = await PlacesUtils.promiseBookmarksTree(d.g);
        const urls = [];
        const walk = n => { if (n.type === SITE && /^https?:/.test(n.uri)) urls.push(n.uri); (n.children || []).forEach(walk); };
        walk(t);
        if (!urls.length) return 0;
        const gb = win.gBrowser;
        const tabs = urls.slice(0, 40).map(u => gb.addTrustedTab(u, { inBackground: true, skipAnimation: true }));
        try {
          gb.addTabGroup(tabs, { label: t.title || "", color: "blue", isUserTriggered: true });
        } catch (e) { log("tab group: " + e); }
        gb.selectedTab = tabs[0];
        log("opened " + tabs.length + " sites in a tab group");
        return tabs.length;
      }
    }
    return null;
  }
}
