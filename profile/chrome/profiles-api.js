// Output's profiles, for its own pages (the new tab's profile menu and the
// Profiles page). Each profile is a folder of its own: the first is the
// install's "profile", the others sit in "profiles" beside it, and
// profiles.json beside them keeps each one's name, colour and picture. A
// profile opens through the launcher, which gives it the browser's files.
"use strict";
const OBP = (() => {
  const Cc = Components.classes, Ci = Components.interfaces;
  const prof = Services.dirsvc.get("ProfD", Ci.nsIFile).path;
  const up = PathUtils.parent(prof);
  const kit = PathUtils.filename(up) === "profiles" ? PathUtils.parent(up) : up;
  const main = PathUtils.join(kit, "profile"), others = PathUtils.join(kit, "profiles");
  const reg = PathUtils.join(kit, "profiles.json");
  const COLOURS = ["#6fa8c9", "#c98f6f", "#8fbf7a", "#c97a9e", "#c9b86f", "#9a8fc9", "#9a9a9a"];
  const log = m => console.log("[output-browser] profiles: " + m);

  async function readReg() {
    try { const r = JSON.parse(await IOUtils.readUTF8(reg)); return Array.isArray(r.profiles) ? r.profiles : []; } catch (e) { return []; }
  }
  async function running(dir) {
    if (dir === prof) return true;
    try {
      const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
      f.initWithPath(PathUtils.join(dir, "lock"));
      if (!f.isSymlink()) return false;
      const pid = (f.target || "").split("+").pop();
      return !!pid && await IOUtils.exists("/proc/" + pid);
    } catch (e) { return false; }
  }
  async function list() {
    let ps = (await readReg()).filter(p => p && p.dir && (p.dir === main || PathUtils.parent(p.dir) === others));
    if (!ps.some(p => p.dir === main)) ps.unshift({ id: "main", dir: main, name: "Personal", colour: COLOURS[0] });
    try {
      for (const c of await IOUtils.getChildren(others)) {
        if (ps.some(p => p.dir === c)) continue;
        if ((await IOUtils.stat(c)).type === "directory") ps.push({ id: PathUtils.filename(c), dir: c, name: PathUtils.filename(c), colour: COLOURS[ps.length % COLOURS.length] });
      }
    } catch (e) {}
    for (const p of ps) { p.current = p.dir === prof; p.main = p.dir === main; p.running = await running(p.dir); }
    return ps;
  }
  async function save(ps) {
    await IOUtils.writeUTF8(reg, JSON.stringify({ v: 1, profiles: ps.map(({ id, dir, name, colour, picture }) => ({ id, dir, name, colour, picture })) }), { tmpPath: reg + ".tmp" });
  }
  async function current() { return (await list()).find(p => p.current); }
  async function update(id, change) {
    const ps = await list(), p = ps.find(x => x.id === id);
    if (!p) return null;
    Object.assign(p, change);
    await save(ps);
    log("changed " + Object.keys(change).join(", "));
    return p;
  }
  async function create() {
    const ps = await list();
    const id = "p" + Date.now().toString(36);
    const dir = PathUtils.join(others, id);
    await IOUtils.makeDirectory(dir, { createAncestors: true });
    const p = { id, dir, name: "New profile", colour: COLOURS[ps.length % COLOURS.length] };
    ps.push(p);
    await save(ps);
    log("new profile made");
    return p;
  }
  // Opens a profile in a window of its own; one already open opens another window.
  function launch(p) {
    try {
      const env = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
      env.initWithPath("/usr/bin/env");
      const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
      proc.init(env);
      const args = ["OB_PROFILE=" + p.dir, PathUtils.join(kit, "run.sh")];
      proc.runAsync(args, args.length);
      log("opened a profile" + (p.main ? " (the first)" : ""));
      return true;
    } catch (e) { log("open: " + e); return false; }
  }
  async function remove(p) {
    if (p.main || p.current) throw new Error("This profile can't be deleted here");
    if (await running(p.dir)) throw new Error("Close this profile's windows first");
    await IOUtils.remove(p.dir, { recursive: true, ignoreAbsent: true });
    await save((await list()).filter(x => x.id !== p.id));
    log("deleted a profile");
  }
  // The Spaces a profile has.
  async function spaces(p) {
    let raw = null;
    if (p.current) raw = Services.prefs.getStringPref("outputbrowser.spaces.list", "");
    else {
      try {
        const t = await IOUtils.readUTF8(PathUtils.join(p.dir, "prefs.js"));
        const m = t.match(/user_pref\("outputbrowser\.spaces\.list",\s*("(?:[^"\\]|\\.)*")\);/);
        if (m) raw = JSON.parse(m[1]);
      } catch (e) {}
    }
    try { const l = JSON.parse(raw || "[]"); if (Array.isArray(l) && l.length) return l.map(s => s.t).filter(Boolean); } catch (e) {}
    return ["Everyday"];
  }
  // A profile's Mozilla account: { signedIn, who, line }.
  async function account(p) {
    if (p.current) {
      try {
        const UI = ChromeUtils.importESModule("resource://services-sync/UIState.sys.mjs").UIState, st = UI.get();
        if (st.status === UI.STATUS_SIGNED_IN) {
          const t = st.lastSync?.getTime?.();
          const ago = t ? Math.round((Date.now() - t) / 60000) : null;
          return { signedIn: true, who: st.email || st.displayName, syncing: !!st.syncing,
            line: st.syncing ? "Syncing…" : ago === null ? "Not synced yet" : ago < 1 ? "Synced just now" : ago < 60 ? `Synced ${ago} min ago` : "Synced " + OB.day(t).toLowerCase() };
        }
        if (st.status === UI.STATUS_LOGIN_FAILED) return { signedIn: false, line: "Sign in again to keep syncing" };
        if (st.status === UI.STATUS_NOT_VERIFIED) return { signedIn: false, line: "Check your email to finish signing in" };
      } catch (e) {}
      return { signedIn: false, line: "Not signed in to a Mozilla account" };
    }
    try {
      const u = JSON.parse(await IOUtils.readUTF8(PathUtils.join(p.dir, "signedInUser.json")));
      const who = u?.accountData?.email;
      if (who) return { signedIn: true, who, line: "Signed in as " + who };
    } catch (e) {}
    return { signedIn: false, line: "Not signed in to a Mozilla account" };
  }
  // The round picture: the profile's own, or its first letter on its colour.
  function avatar(p, size = 36) {
    const a = document.createElement("div");
    a.className = "pav";
    a.style.cssText = `width:${size}px;height:${size}px;border-radius:${size / 2}px;background:${p.colour || COLOURS[0]};font-size:${Math.round(size * 0.42)}px`;
    if (p.picture) { const i = document.createElement("img"); i.src = p.picture; a.append(i); }
    else a.textContent = ((p.name || "?").trim()[0] || "?").toUpperCase();
    return a;
  }
  // The window's Mozilla account actions (this profile only).
  function sync(fn, ...args) {
    const w = window.browsingContext.topChromeWindow;
    try { if (w.gSync?.[fn]) return w.gSync[fn](...args); } catch (e) { log("account: " + e); }
    w.switchToTabHavingURI("about:preferences#sync", true, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
  }
  return { COLOURS, list, current, update, create, launch, remove, spaces, account, avatar, sync };
})();
