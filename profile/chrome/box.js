// Output's own boxes, drawn inside the sheet boxes.js places over the page:
// the file box (open, open several, save, choose a folder), the primary
// password sheet and the close-tabs sheet. The sheet hands this page its
// question as frameElement.obArgs and takes the answer through done().
(function () {
  "use strict";
  const A = window.frameElement?.obArgs || { kind: new URLSearchParams(location.search).get("kind") || "file", done() {}, size() {} };
  const FP = typeof Ci !== "undefined" ? Ci.nsIFilePicker : { modeOpen: 0, modeSave: 1, modeGetFolder: 2, modeOpenMultiple: 3, returnOK: 0, returnCancel: 1, returnReplace: 2 };
  const log = m => console.log("[output-browser] box: " + m);
  const ring = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
  const I = {
    find: ring(11, 11, 7) + "M20 20l-4-4",
    down: "M12 4v11M7 10l5 5 5-5M5 20h14",
    docs: "M6 3h9l4 4v14H6zM14 3v5h5",
    desk: "M3 5h18v12H3zM8 21h8M12 17v4",
    pict: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6",
    music: ring(7, 18, 3) + ring(17, 16, 3) + "M10 18V5l10-2v13",
    video: "M3 6h13v12H3zM16 10l5-3v10l-5-3",
    home: "M3 11l9-7 9 7v9H3z",
    recent: ring(12, 12, 9) + "M12 7v5l3 2",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    drive: "M3 14l2.5-8h13l2.5 8v4H3zM3 14h18M17 16h.01",
    root: "M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01",
    folder: "M3 6h7l2 2h9v11H3z",
    file: "M6 3h9l4 4v14H6zM14 3v5h5",
    doc: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6",
    chev: "M9 6l6 6-6 6",
    tick: "M5 12l5 5 9-10",
    key: ring(8, 15, 4) + "M11 12l9-9M17 6l3 3M15 8l2 2",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 100 6 3 3 0 100-6",
    eyeOff: "M3 3l18 18M10.6 6.1A10 10 0 0112 6c6 0 10 6 10 6a17 17 0 01-3.2 3.8M6.6 7.6A17 17 0 002 12s4 6 10 6a9 9 0 004.4-1.1M10 10a3 3 0 004 4",
  };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(d) {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path"); p.setAttribute("d", d); s.append(p); return s;
  }
  function button(cls, label, fn) { const b = el("button", cls, label); b.addEventListener("click", fn); return b; }
  let answered = false;
  function answer(res) { if (answered) return; answered = true; try { A.done(res); } catch (e) { log("answer: " + e); } }
  const cancel = () => answer(A.kind === "file" ? { code: FP.returnCancel } : { ok: false });
  const sheet = el("div", "sheet");
  sheet.setAttribute("role", "dialog");
  document.body.append(sheet);
  const shown = () => { try { A.size(Math.ceil(sheet.getBoundingClientRect().height)); } catch (e) {} };

  // ---------------------------------------------------------------- file box
  const P = () => Services.prefs;
  const pathJoin = (...a) => (typeof PathUtils !== "undefined" ? PathUtils.join(...a) : a.join("/").replace(/\/+/g, "/"));
  const baseName = p => p.replace(/\/+$/, "").split("/").pop() || "/";
  const parentOf = p => { const q = p.replace(/\/+$/, ""); const i = q.lastIndexOf("/"); return i <= 0 ? "/" : q.slice(0, i); };
  const special = key => { try { return Services.dirsvc.get(key, Ci.nsIFile).path; } catch (e) { return ""; } };
  const exists = async p => { try { return await IOUtils.exists(p); } catch (e) { return false; } };
  const isDir = async p => { try { return (await IOUtils.stat(p)).type === "directory"; } catch (e) { return false; } };
  const glob = pattern => {
    const parts = String(pattern || "*").split(/[;,\s]+/).map(s => s.trim()).filter(Boolean);
    if (!parts.length || parts.includes("*") || parts.includes("*.*")) return null;
    const res = parts.map(g => new RegExp("^" + g.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i"));
    return name => res.some(r => r.test(name));
  };
  const showPattern = pattern => String(pattern || "").split(/[;,\s]+/).map(s => s.trim().replace(/^\*/, "")).filter(Boolean).slice(0, 3).join(", ");
  const when = ms => {
    const d = new Date(ms), now = new Date();
    const t = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) return "Today, " + t;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return "Yesterday, " + t;
    return d.toLocaleDateString(undefined, d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  };
  const bytes = n => n < 1024 ? n + " B" : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : n < 1073741824 ? (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB" : (n / 1073741824).toFixed(1) + " GB";

  // Drives: the system disk and one entry per disk mounted under /run/media,
  // /media or /mnt, named by its label. Folders bound in from elsewhere (Steam's, for one),
  // mounts inside another drive or inside home, and a disk mounted twice are
  // left out, as is a folder there that holds no disk.
  // Free space as KDE writes it: 640.91 GiB.
  const gib = n => { const u = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"]; let i = 0; while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; } return (i ? n.toFixed(2) : n) + " " + u[i]; };
  async function drives(user, home) {
    const unesc = t => t.replace(/\\([0-7]{3})/g, (m, o) => String.fromCharCode(parseInt(o, 8)));
    // /proc and /run/udev files report no size, so each read sets its own limit.
    const readSys = async p => { try { return new TextDecoder().decode(await IOUtils.read(p, { maxBytes: 1 << 20 })); } catch (e) { return ""; } };
    const text = await readSys("/proc/self/mountinfo");
    // The label udev read from the disk, else the name in /dev/disk/by-label.
    const byLabel = new Map();
    try {
      for (const l of await IOUtils.getChildren("/dev/disk/by-label")) {
        try {
          const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(l);
          let t = f.target || "";
          if (t && !t.startsWith("/")) {
            const parts = parentOf(l).split("/");
            for (const bit of t.split("/")) { if (bit === "..") parts.pop(); else if (bit && bit !== ".") parts.push(bit); }
            t = parts.join("/") || "/";
          }
          byLabel.set(baseName(t), baseName(l).replace(/\\x([0-9a-f]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))));
        } catch (e) {}
      }
    } catch (e) {}
    const label = async (devNum, source) => {
      const udev = await readSys("/run/udev/data/b" + devNum);
      const m = /^E:ID_FS_LABEL=(.+)$/m.exec(udev);
      if (m) return m[1].replace(/\\x([0-9a-f]{2})/gi, (x, h) => String.fromCharCode(parseInt(h, 16)));
      return byLabel.get(baseName(source)) || "";
    };
    const found = [];
    for (const line of text.split("\n")) {
      // id parent major:minor root mountpoint options [optional] - type source super
      const f = line.split(" ");
      const dash = f.indexOf("-");
      if (f.length < 7 || dash < 6) continue;
      const devNum = f[2], root = unesc(f[3]), at = unesc(f[4]), source = f[dash + 2] || "";
      if (!source.startsWith("/dev/")) continue;
      // The system disk, and disks mounted for the person; a btrfs volume
      // may be mounted by its subvolume, but a folder bound in is not a disk.
      if (at !== "/" && !/^\/(run\/media|media|mnt)\//.test(at)) continue;
      if (at !== "/" && root !== "/" && !/^\/@[^/]*$/.test(root)) continue;
      if (at !== "/" && (at === home || at.startsWith(home + "/"))) continue;
      found.push({ devNum, at, source });
    }
    const out = [], seen = new Set();
    for (const m of found.sort((a, b) => a.at.length - b.at.length)) {
      if (seen.has(m.devNum) || out.some(o => o.path !== "/" && m.at.startsWith(o.path + "/"))) continue;
      seen.add(m.devNum);
      let free = "";
      try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(m.at); free = gib(f.diskSpaceAvailable) + " free"; } catch (e) {}
      out.push({ path: m.at, label: (await label(m.devNum, m.source)) || (m.at === "/" ? "System disk" : baseName(m.at)), free });
    }
    if (!text) {
      // Without the mount list, a folder with something in it stands in.
      log("drives: the mount list couldn't be read");
      for (const r of ["/run/media/" + user, "/media/" + user, "/mnt"]) {
        let kids = [];
        try { kids = await IOUtils.getChildren(r); } catch (e) { continue; }
        for (const k of kids) { try { if ((await IOUtils.getChildren(k)).length) out.push({ path: k, label: baseName(k) }); } catch (e) {} }
      }
    }
    for (const d of out) log("drive " + d.label + " at " + d.path);
    return out;
  }

  async function fileBox() {
    const mode = A.mode ?? FP.modeOpen;
    const save = mode === FP.modeSave, folderMode = mode === FP.modeGetFolder, many = mode === FP.modeOpenMultiple;
    const group = save ? "save" : folderMode ? "folder" : "open";
    const LAST = "outputbrowser.boxes.last." + group;
    const home = special("Home") || "/";
    const filters = (A.filters || []).map(f => ({ title: f.title, pattern: f.pattern, test: glob(f.pattern) }));
    let filterAt = Math.min(Math.max(0, A.filterIndex || 0), Math.max(0, filters.length - 1));
    let showAll = false;
    const activeTest = () => (showAll || folderMode || save ? null : filters[filterAt]?.test || null);

    // Title and line under it.
    const site = A.site || "";
    const defTitle = folderMode ? (site ? "Choose a folder to upload" : "Choose a folder")
      : save ? "Save a file" : many ? (site ? "Choose files to upload" : "Open files") : (site ? "Choose a file to upload" : "Open a file");
    const title = !A.title || /^file upload$/i.test(A.title) ? defTitle : A.title;
    let subText = A.note || (site ? site + " asks for " + (folderMode ? "a folder." : many ? "files." : "a file.") : "");
    if (!subText && !folderMode && !save && filters[filterAt]?.test) subText = "Pick a " + showPattern(filters[filterAt].pattern) + " file.";
    const okLabel = A.ok || (save ? "Save" : folderMode ? "Use this folder" : site ? "Upload" : "Open");

    const top = el("div", "top");
    const head = el("div");
    const h = el("h3", null, title); h.id = "bt"; sheet.setAttribute("aria-labelledby", "bt");
    head.append(h);
    if (subText) head.append(el("p", "sub", subText));
    const find = el("label", "find");
    const q = el("input"); q.setAttribute("aria-label", "Find a file");
    find.append(svg(I.find), q);
    top.append(head, find);

    const mid = el("div", "mid");
    const nav = el("nav"); nav.setAttribute("aria-label", "Places");
    const well = el("div", "well");
    const crumbs = el("div", "crumbs");
    const rows = el("div", "rows"); rows.setAttribute("role", "listbox");
    const note = el("p", "note");
    well.append(crumbs, rows, note);
    mid.append(nav, well);

    const acts = el("div", "acts");
    sheet.append(top, mid, acts);

    // Places as the desktop lists them in Files and Dolphin: Recent, the
    // folders in KDE's places file in its order (hidden ones left out), then
    // a line and the drives with their free space. Without that file, KDE's
    // standard folders stand in.
    const RECENT = "recent";
    const places = [];
    const add = (label, path, icon, more) => { if (path && !places.some(p => p.path === path)) places.push(Object.assign({ label, path, icon }, more)); };
    if (!save && !folderMode) add("Recent", RECENT, I.recent);
    const trash = pathJoin(home, ".local", "share", "Trash", "files");
    const ICON = { "user-home": I.home, "user-desktop": I.desk, "folder-documents": I.docs, "folder-download": I.down, "folder-downloads": I.down,
      "folder-pictures": I.pict, "folder-image": I.pict, "folder-music": I.music, "folder-videos": I.video, "user-trash": I.trash };
    const named = path => path === home ? "Home" : [["XDGDesk", "Desktop"], ["XDGDocs", "Documents"], ["DfltDwnld", "Downloads"], ["XDGDwnld", "Downloads"],
      ["XDGMusic", "Music"], ["XDGPict", "Pictures"], ["XDGVids", "Videos"]].find(([k]) => special(k) === path)?.[1] || "";
    const fromKde = [];
    try {
      const xml = new DOMParser().parseFromString(await IOUtils.readUTF8(pathJoin(home, ".local", "share", "user-places.xbel")), "application/xml");
      for (const b of xml.documentElement.children) {
        if (b.localName !== "bookmark") continue;
        const meta = n => b.getElementsByTagName(n)[0]?.textContent || "";
        if (meta("IsHidden") === "true" || meta("OnlyInApp") || meta("UDI")) continue;
        const href = b.getAttribute("href") || "";
        let path = "";
        if (href.startsWith("trash:")) path = trash;
        else if (href.startsWith("file://")) { try { path = Services.io.newURI(href).QueryInterface(Ci.nsIFileURL).file.path; } catch (e) {} }
        if (!path) continue;
        const title = b.getElementsByTagName("title")[0]?.textContent || baseName(path);
        const iconName = b.getElementsByTagName("bookmark:icon")[0]?.getAttribute("name") || [...b.getElementsByTagName("*")].find(e => e.localName === "icon")?.getAttribute("name") || "";
        fromKde.push({ path, label: path === trash ? "Trash" : meta("isSystemItem") === "true" ? (named(path) || title) : title, icon: ICON[iconName] || (path === trash ? I.trash : path === home ? I.home : I.folder) });
      }
    } catch (e) {}
    const list = fromKde.length ? fromKde : [[home, I.home], [special("XDGDocs"), I.docs], [special("DfltDwnld") || special("XDGDwnld"), I.down], [special("XDGPict"), I.pict], [trash, I.trash]]
      .map(([path, icon]) => ({ path, icon, label: path === trash ? "Trash" : named(path) || baseName(path || "") }));
    for (const p of list) {
      // Trash holds files to open again, not a place to save into.
      if (!p.path || (p.path === trash && (save || folderMode))) continue;
      if (p.path === home || await isDir(p.path)) add(p.label, p.path, p.icon);
    }
    const user = baseName(home);
    let firstDrive = true;
    for (const d of await drives(user, home)) { add(d.label, d.path, I.drive, { free: d.free, line: firstDrive }); firstDrive = false; }

    let dir = "", items = [], chosen = new Set(), newRow = null, asking = null;
    const startAt = A.dir || (() => { try { return P().getStringPref(LAST, ""); } catch (e) { return ""; } })() || special("DfltDwnld") || special("XDGDwnld") || home;
    const nameField = save ? el("input") : null;
    const chosenText = el("span", "grow");
    const go = el("button", "btn go", okLabel);

    function drawPlaces() {
      nav.textContent = "";
      // The place that holds this folder most closely is marked.
      const here = dir === RECENT ? places.find(p => p.path === RECENT)
        : places.filter(p => p.path !== RECENT && (dir === p.path || dir.startsWith(p.path.replace(/\/$/, "") + "/"))).sort((a, b) => b.path.length - a.path.length)[0];
      for (const p of places) {
        const b = button("pl", null, () => openDir(p.path));
        if (p.line) nav.append(el("hr"));
        const tx = el("span", null, p.label);
        if (p.free) { b.classList.add("drive"); tx.append(el("small", null, p.free)); }
        b.append(svg(p.icon), tx);
        b.title = p.path === RECENT ? "Files you opened lately" : p.path;
        b.toggleAttribute("on", p === here);
        nav.append(b);
      }
    }

    function drawCrumbs() {
      crumbs.textContent = "";
      const path = el("div", "path");
      if (dir === RECENT) path.append(el("b", "here", "Recent"));
      else {
        // The path starts from Trash, Home or the whole computer.
        const inTrash = dir === trash || dir.startsWith(trash + "/");
        const base = inTrash ? trash : dir === home || dir.startsWith(home + "/") ? home : "/";
        const parts = [];
        let cur = dir;
        while (cur && cur !== "/" && cur !== base) { parts.unshift(cur); cur = parentOf(cur); }
        parts.unshift(base);
        parts.forEach((p, i) => {
          if (i) path.append(svg(I.chev));
          const label = i === 0 ? (inTrash ? "Trash" : base === home ? "Home" : "Computer") : baseName(p);
          const b = button(i === parts.length - 1 ? "here" : "", label, () => openDir(p));
          path.append(b);
        });
      }
      crumbs.append(path);
      const end = el("div", "end");
      if (folderMode && A.dir && dir === A.dir) end.append(el("span", "chip", "Now in use"));
      if ((save || folderMode) && dir !== RECENT) end.append(button("small-btn", "New folder", startNewFolder));
      crumbs.append(end);
    }

    async function readDir(path) {
      if (path === RECENT) return readRecent();
      let kids = [];
      try { kids = await IOUtils.getChildren(path); }
      catch (e) { log("can't read " + path + ": " + e); return null; }
      const out = [];
      await Promise.all(kids.map(async k => {
        const name = baseName(k);
        if (name.startsWith(".")) return;
        try { const s = await IOUtils.stat(k); out.push({ path: k, name, dir: s.type === "directory", size: s.size, time: s.lastModified || 0 }); } catch (e) {}
      }));
      return out;
    }

    // Recent: the files the desktop says were opened lately.
    async function readRecent() {
      const out = [];
      try {
        const text = await IOUtils.readUTF8(pathJoin(home, ".local", "share", "recently-used.xbel"));
        const xml = new DOMParser().parseFromString(text, "application/xml");
        const seen = new Set();
        for (const b of xml.querySelectorAll("bookmark")) {
          const href = b.getAttribute("href") || "";
          if (!href.startsWith("file://")) continue;
          let p; try { p = Services.io.newURI(href).QueryInterface(Ci.nsIFileURL).file.path; } catch (e) { continue; }
          if (seen.has(p)) continue; seen.add(p);
          try { const s = await IOUtils.stat(p); if (s.type !== "regular") continue; out.push({ path: p, name: baseName(p), dir: false, size: s.size, time: Date.parse(b.getAttribute("modified") || b.getAttribute("visited") || "") || s.lastModified || 0, where: parentOf(p) }); } catch (e) {}
          if (out.length >= 60) break;
        }
      } catch (e) {}
      return out;
    }

    function chosenPaths() { return [...chosen]; }
    function refreshActs() {
      if (save) { go.disabled = !nameField.value.trim(); return; }
      if (folderMode) { go.disabled = dir === RECENT; chosenText.textContent = dir === RECENT ? "" : dir.replace(home, "~"); return; }
      const n = chosen.size;
      go.disabled = !n;
      chosenText.textContent = n === 1 ? baseName(chosenPaths()[0]) : n ? n + " files" : "";
    }

    function drawRows() {
      rows.textContent = "";
      const term = q.value.trim().toLowerCase();
      const test = activeTest();
      let hidden = 0;
      let list = items.filter(it => {
        if (term && !it.name.toLowerCase().includes(term)) return false;
        if (folderMode && !it.dir) { hidden++; return false; }
        if (!it.dir && test && !test(it.name)) { hidden++; return false; }
        return true;
      });
      if (newRow) rows.append(newRow);
      for (const it of list) {
        const r = button("f" + (save && !it.dir ? " dim" : ""), null, () => tap(it, r));
        r.setAttribute("role", "option");
        r.title = it.path;
        const docLike = !it.dir && (test ? true : filters.some(f => f.test?.(it.name)));
        const ic = svg(it.dir ? I.folder : docLike ? I.doc : I.file); ic.classList.add("ic"); if (docLike) ic.classList.add("doc");
        if (many && !it.dir) { const t = el("i", "tick"); t.append(svg(I.tick)); r.append(t); }
        r.append(ic, el("b", null, it.name));
        if (it.dir) r.append(svg(I.chev));
        else r.append(el("span", null, (dir === RECENT ? it.where.replace(home, "~") + " · " : "") + when(it.time) + " · " + bytes(it.size)));
        r.toggleAttribute("on", chosen.has(it.path));
        r.addEventListener("dblclick", () => { if (!it.dir && !save) { chosen = new Set([it.path]); accept(); } });
        rows.append(r);
      }
      if (!list.length && !newRow) rows.append(el("p", "note", term ? "Nothing here is called that." : dir === RECENT ? "Nothing opened lately." : folderMode && items.length ? "No folders here." : "This folder is empty."));
      note.textContent = "";
      if (folderMode) note.textContent = "Only folders are shown.";
      else if (save) note.textContent = items.some(it => !it.dir) ? "Files show dimmed: only a folder can be opened here." : "";
      else if (hidden && test) {
        note.append("Only " + showPattern(filters[filterAt].pattern) + " files are shown. " + hidden + " other file" + (hidden === 1 ? " is" : "s are") + " hidden.");
        note.append(button("", "Show them", () => { showAll = true; drawRows(); }));
      } else if (showAll && filters[filterAt]?.test) note.append(button("", "Show only " + showPattern(filters[filterAt].pattern) + " files", () => { showAll = false; drawRows(); }));
      refreshActs();
    }

    function tap(it, r) {
      if (it.dir) return openDir(it.path);
      if (save) { nameField.value = it.name; nameField.focus(); refreshActs(); return; }
      if (many) { chosen.has(it.path) ? chosen.delete(it.path) : chosen.add(it.path); r.toggleAttribute("on", chosen.has(it.path)); refreshActs(); return; }
      // A second tap on the chosen file opens it.
      if (chosen.has(it.path)) return accept();
      chosen = new Set([it.path]);
      for (const o of rows.querySelectorAll(".f[on]")) o.removeAttribute("on");
      r.setAttribute("on", "");
      refreshActs();
    }

    async function openDir(path) {
      const got = await readDir(path);
      if (!got) { if (!dir) return openDir(home); return; }
      dir = path; newRow = null; q.value = "";
      if (!many) chosen.clear();
      items = got.sort((a, b) => dir === RECENT ? b.time - a.time : (b.dir - a.dir) || (b.time - a.time));
      q.placeholder = "Find in " + (dir === RECENT ? "Recent" : dir === home ? "Home" : dir === trash ? "Trash" : dir === "/" ? "Computer" : baseName(dir));
      drawPlaces(); drawCrumbs(); drawRows();
      rows.scrollTop = 0;
    }

    function startNewFolder() {
      if (newRow) { newRow.querySelector("input").focus(); return; }
      newRow = el("div", "f newf");
      const ic = svg(I.folder); ic.classList.add("ic");
      const inp = el("input"); inp.placeholder = "Name the new folder"; inp.setAttribute("aria-label", "New folder name");
      const make = async () => {
        const n = inp.value.trim().replace(/\//g, "-");
        if (!n) { newRow = null; drawRows(); return; }
        const p = pathJoin(dir, n);
        try { await IOUtils.makeDirectory(p, { ignoreExisting: true }); log("made folder " + p); await openDir(p); }
        catch (e) { inp.value = ""; inp.placeholder = "Couldn't make that folder here"; log("new folder: " + e); }
      };
      inp.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); make(); } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); newRow = null; drawRows(); } });
      newRow.append(ic, inp, button("small-btn", "Make", make));
      drawRows();
      inp.focus();
    }

    function remember() { try { if (dir && dir !== RECENT) P().setStringPref(LAST, dir); } catch (e) {} }
    async function accept() {
      if (folderMode) { if (dir === RECENT) return; remember(); return answer({ code: FP.returnOK, paths: [dir] }); }
      if (save) {
        let n = nameField.value.trim().replace(/\//g, "-");
        if (!n || dir === RECENT) return;
        if (A.ext && !/\.[^.]+$/.test(n)) n += "." + A.ext.replace(/^\./, "");
        const target = pathJoin(dir, n);
        if (await isDir(target)) return openDir(target);
        if (await exists(target) && !asking) return askReplace(n, target);
        remember();
        return answer({ code: asking ? FP.returnReplace : FP.returnOK, paths: [target], filterIndex: filterAt });
      }
      if (!chosen.size) return;
      const paths = chosenPaths();
      if (dir !== RECENT) remember(); else try { P().setStringPref(LAST, parentOf(paths[0])); } catch (e) {}
      answer({ code: FP.returnOK, paths, filterIndex: showAll ? -1 : filterAt });
    }

    // Saving over a file asks first, in the bottom row.
    function askReplace(n, target) {
      asking = target;
      acts.textContent = "";
      acts.append(el("span", "ask", "Replace " + n + "? The file there now is lost."),
        button("btn", "Cancel", () => { asking = null; drawActs(); nameField.focus(); }),
        button("btn red", "Replace", () => accept()));
      acts.lastChild.focus();
    }

    function drawActs() {
      acts.textContent = "";
      if (save) {
        const lab = el("label", "name");
        lab.append(el("span", null, "Name"), nameField);
        acts.append(lab);
      } else acts.append(chosenText);
      acts.append(button("btn", "Cancel", cancel), go);
    }
    if (save) {
      nameField.setAttribute("aria-label", "File name");
      nameField.value = A.name || "";
      nameField.addEventListener("input", () => { asking = null; refreshActs(); });
    }
    go.addEventListener("click", accept);
    drawActs();
    q.addEventListener("input", drawRows);

    document.addEventListener("keydown", e => {
      const inField = e.target.localName === "input";
      if (e.key === "Escape") { e.preventDefault(); if (q.value && e.target === q) { q.value = ""; drawRows(); } else cancel(); }
      else if (e.key === "Enter" && !e.defaultPrevented && !(e.target.localName === "button" && e.target !== go)) {
        e.preventDefault();
        if (e.target === q) { const first = items.find(it => it.name.toLowerCase().includes(q.value.trim().toLowerCase())); if (first?.dir) openDir(first.path); else if (first && !save && !folderMode) { chosen = new Set([first.path]); accept(); } return; }
        accept();
      } else if (e.key === "Backspace" && !inField && dir !== RECENT && dir !== "/") { e.preventDefault(); openDir(parentOf(dir)); }
    });

    let first = startAt;
    if (first !== RECENT && !(await isDir(first))) first = places[0]?.path || home;
    await openDir(first);
    if (save) {
      nameField.focus();
      // Select the name without its extension, ready to type over.
      const dot = nameField.value.lastIndexOf(".");
      nameField.setSelectionRange(0, dot > 0 ? dot : nameField.value.length);
    }
    shown();
    // Keys work from the start without marking any row.
    if (!save) { sheet.tabIndex = -1; sheet.focus(); }
  }

  // --------------------------------------------------------- primary password
  function passwordSheet() {
    document.documentElement.classList.add("small");
    const badge = el("div", "badge"); badge.append(svg(I.key));
    const head = el("div");
    const h = el("h3", null, "Unlock saved passwords"); h.id = "bt"; sheet.setAttribute("aria-labelledby", "bt");
    head.append(h, el("p", "sub", "Type your primary password. Output asks once each time it starts, before it fills in or shows a password."));
    const lab = el("label", "pw");
    const inp = el("input"); inp.type = "password"; inp.setAttribute("aria-label", "Primary password");
    const eye = button("", null, () => { const on = inp.type === "password"; inp.type = on ? "text" : "password"; eye.textContent = ""; eye.append(svg(on ? I.eyeOff : I.eye)); eye.setAttribute("aria-label", on ? "Hide password" : "Show password"); inp.focus(); });
    eye.append(svg(I.eye)); eye.setAttribute("aria-label", "Show password");
    lab.append(inp, eye);
    sheet.append(badge, head, lab);
    if (A.retry) sheet.append(el("p", "err", "That isn't right. Try again."));
    const unlock = button("btn go", "Unlock", () => { if (inp.value) answer({ ok: true, pass: inp.value }); else inp.focus(); });
    const acts = el("div", "acts");
    acts.append(button("btn", "Not now", cancel), unlock);
    sheet.append(acts);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
      else if (e.key === "Enter" && e.target === inp) { e.preventDefault(); unlock.click(); }
    });
    shown();
    inp.focus();
  }

  // ---------------------------------------------------------- close tabs
  function closeSheet() {
    document.documentElement.classList.add("small");
    const n = A.count || 2;
    const head = el("div");
    const h = el("h3", null, "Close " + n + " tabs?"); h.id = "bt"; sheet.setAttribute("aria-labelledby", "bt");
    head.append(h);
    const names = (A.names || []).slice(0, n);
    let line = "";
    if (names.length) {
      const shownNames = names.slice(0, 2);
      const rest = n - shownNames.length;
      line = shownNames.length === 1 ? shownNames[0] : rest > 1 ? shownNames.join(", ") + " and " + rest + " more" : rest === 1 ? shownNames.join(", ") + " and " + names[2] : shownNames.join(" and ");
      line += ". ";
    }
    head.append(el("p", "sub", line + "Reopen them from History if you change your mind."));
    sheet.append(head);
    let keepAsking = true;
    if (A.all) {
      const sw = el("i", "sw"); sw.setAttribute("on", "");
      const opt = button("opt", null, () => { keepAsking = !keepAsking; sw.toggleAttribute("on", keepAsking); opt.setAttribute("aria-checked", keepAsking); });
      opt.setAttribute("role", "switch"); opt.setAttribute("aria-checked", "true");
      const tx = el("div"); tx.append(el("div", null, "Ask before closing more than one tab"), el("small", null, "Also in Settings, under Tabs"));
      opt.append(tx, sw);
      sheet.append(opt);
    }
    const close = button("btn go", "Close tabs", () => answer({ ok: true, stopAsking: !keepAsking }));
    const acts = el("div", "acts");
    acts.append(button("btn", "Cancel", cancel), close);
    sheet.append(acts);
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") { e.preventDefault(); cancel(); }
      else if (e.key === "Enter" && e.target.localName !== "button") { e.preventDefault(); close.click(); }
    });
    shown();
    close.focus();
  }

  try {
    if (A.kind === "password") passwordSheet();
    else if (A.kind === "close") closeSheet();
    else fileBox().catch(e => { log("file box: " + e); cancel(); });
  } catch (e) { log(A.kind + ": " + e); cancel(); }
})();
