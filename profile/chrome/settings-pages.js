// Output's Settings: the pages of their own. Each is a list Firefox keeps in
// a box or a page of its own (passwords, site permissions, certificates and
// the rest), read and changed here directly, in Output's look.
"use strict";
(() => {
  const { el, button, win, log, imp, size, favicon, copy } = OB;
  const CPS = () => Cc["@mozilla.org/content-pref/service;1"].getService(Ci.nsIContentPrefService2);
  const Ci = Components.interfaces, Cc = Components.classes;
  const prefs = Services.prefs;
  const P = window.OBS = window.OBS || {};
  P.pages = P.pages || {};
  const S = () => window.OBS;
  const svg = d => S().svg(d);
  const I = {
    star: "M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13", copy: "M8 8h12v12H8zM4 16V4h12",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 100 6 3 3 0 100-6",
    up: "M6 15l6-6 6 6", down: "M6 9l6 6 6-6", plus: "M12 5v14M5 12h14", chev: "M9 6l6 6-6 6",
    folder: "M4 4h6l2 3h8v12H4z", out: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  };

  // ---- Small pieces.
  const list = () => el("div", "list");
  const h3 = t => el("h3", null, t);
  function row(t, s, ...ctl) {
    const r = el("div", "row");
    const tx = el("div", "tx");
    tx.append(el("b", null, t), el("span", null, s || ""));
    if (!s) tx.lastChild.hidden = true;
    r.append(tx);
    const c = el("div", "ctl");
    for (const x of ctl.flat()) if (x) c.append(x);
    r.append(c);
    return r;
  }
  const pill = (label, fn, cls) => button("btn" + (cls ? " " + cls : ""), label, fn);
  const iconBtn = (d, label, fn) => { const b = button("x", [svg(d)], fn); b.setAttribute("aria-label", label); b.title = label; return b; };
  // A step that can't be undone asks first: the button gives way to a
  // question with Cancel beside the step itself.
  function sure(label, again, fn, cls) {
    const box = el("div", "ask");
    const b = pill(label, () => {
      const no = pill("Cancel", () => { box.replaceChildren(b); });
      const yes = pill(again, async () => {
        yes.disabled = no.disabled = true;
        try { await fn(); box.replaceChildren(b); } catch (e) { log("settings: " + e); yes.textContent = e.message || String(e); no.disabled = false; }
      }, "red");
      box.replaceChildren(el("span", "q", "Can't be undone."), no, yes);
    }, cls);
    box.append(b);
    return box;
  }
  function field(placeholder, value, opts = {}) {
    const i = el("input", "field" + (opts.wide ? " wide" : ""));
    i.placeholder = placeholder || "";
    i.value = value || "";
    if (opts.type) i.type = opts.type;
    return i;
  }
  function find(placeholder, onInput) {
    const l = el("label", "search pgfind");
    const i = el("input");
    i.placeholder = placeholder;
    l.append(OB.icon("search"), i);
    i.addEventListener("input", () => onInput(i.value.trim().toLowerCase()));
    return [l, i];
  }
  const segOf = (opts, now, fn) => {
    const s = el("div", "seg");
    for (const [label, val] of opts) {
      const b = button("", label, () => fn(val));
      b.toggleAttribute("on", now === val);
      s.append(b);
    }
    return s;
  };
  const cols = (...c) => { const g = el("div", "cols"); for (const x of c) { const d = el("div"); d.append(...[].concat(x)); g.append(d); } return g; };
  const empty = t => el("div", "none", t);
  const sysP = () => Services.scriptSecurityManager.getSystemPrincipal();
  // A folder the file box starts in: the first of these keys this system has.
  function startDir(...keys) {
    for (const k of keys) { try { const d = Services.dirsvc.get(k, Ci.nsIFile); if (d.exists()) return d; } catch (e) {} }
    return null;
  }
  P.startDir = startDir;
  function pickFile(title, mode, filters, done, start, note) {
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window.browsingContext, title, mode);
    // Output's file box shows a line under the title.
    try { if (note && fp.wrappedJSObject) fp.wrappedJSObject.note = note; } catch (e) {}
    if (start) fp.displayDirectory = start;
    for (const [name, ext] of filters || []) fp.appendFilter(name, ext);
    if (mode === Ci.nsIFilePicker.modeSave && filters?.[0]) fp.defaultString = filters[0][2] || "";
    fp.open(r => { if ((r === Ci.nsIFilePicker.returnOK || r === Ci.nsIFilePicker.returnReplace) && fp.file) done(fp.file); });
  }

  // ---- Highlight colours and the colour picker.
  P.ACCENTS = [["Ghost", "#f8f8ff"], ["Grey", "#a9adb7"], ["Blue", "#7ba7e8"], ["Green", "#7fc8a9"], ["Orange", "#e8a46f"], ["Pink", "#e89ac1"]];
  const hex2rgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => "#" + [r, g, b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
  function rgb2hsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
  }
  function hsv2rgb(h, s, v) {
    const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5) * 255, f(3) * 255, f(1) * 255];
  }
  // Opens under a row: a shade square, a hue strip and the colour by its code.
  P.picker = (afterRow, now, use) => {
    document.querySelector(".picker")?.remove();
    const rgb = hex2rgb(now) || [248, 248, 255];
    let [h, s, v] = rgb2hsv(...rgb);
    const box = el("div", "picker");
    const sq = el("div", "sq"), knob = el("i"), hue = el("div", "hue"), hk = el("i");
    sq.append(knob); hue.append(hk);
    const sw = el("div", "swatch"), code = field("#RRGGBB", "", { wide: true });
    const ok = pill("Use", () => { const x = hex2rgb(code.value.trim()); if (x) { box.remove(); use(rgb2hex(...x)); } }, "w");
    const cancel = pill("Cancel", () => box.remove());
    const foot = el("div", "pfoot");
    foot.append(sw, code, cancel, ok);
    box.append(sq, hue, foot);
    const paint = (fromCode) => {
      const c = rgb2hex(...hsv2rgb(h, s, v));
      sq.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${h} 100% 50%))`;
      knob.style.left = (s * 100) + "%"; knob.style.top = ((1 - v) * 100) + "%";
      hk.style.left = (h / 360 * 100) + "%";
      sw.style.background = c;
      if (!fromCode) code.value = c.toUpperCase();
    };
    const drag = (elx, fn) => elx.addEventListener("pointerdown", e => {
      elx.setPointerCapture(e.pointerId);
      const move = ev => { const r = elx.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height))); paint(); };
      move(e);
      const up = () => { elx.removeEventListener("pointermove", move); elx.removeEventListener("pointerup", up); };
      elx.addEventListener("pointermove", move); elx.addEventListener("pointerup", up);
    });
    drag(sq, (x, y) => { s = x; v = 1 - y; });
    drag(hue, x => { h = x * 359.9; });
    code.addEventListener("input", () => { const x = hex2rgb(code.value.trim()); if (x) { [h, s, v] = rgb2hsv(...x); paint(true); } });
    code.addEventListener("keydown", e => { if (e.key === "Enter") ok.click(); if (e.key === "Escape") box.remove(); });
    paint();
    afterRow.after(box);
    box.scrollIntoView({ block: "nearest" });
  };

  // ---- Site permissions: for all sites, and each site's own choices.
  const PERMS = [
    ["geo", "Location", "prompt"], ["camera", "Camera", "prompt"], ["microphone", "Microphone", "prompt"],
    ["screen", "Screen sharing", "prompt"], ["desktop-notification", "Notifications", "prompt"],
    ["autoplay-media", "Autoplay", "autoplay"], ["popup", "Pop-up windows", "allowblock"],
    ["xr", "Virtual reality", "prompt"], ["persistent-storage", "Keep data on this device", "prompt"],
    ["install", "Install add-ons", "allowblock"], ["midi", "MIDI devices", "prompt"],
    ["cookie", "Cookies", "cookie"], ["trackingprotection", "Tracking protection", "tp"],
  ];
  const A = () => ({ allow: Ci.nsIPermissionManager.ALLOW_ACTION, deny: Ci.nsIPermissionManager.DENY_ACTION, prompt: Ci.nsIPermissionManager.PROMPT_ACTION });
  const OPTS = {
    prompt: [["Ask", 0], ["Allow", 1], ["Block", 2]],
    allowblock: [["Default", 0], ["Allow", 1], ["Block", 2]],
    autoplay: [["Default", 0], ["Allow", 1], ["Block sound", 2], ["Block all", 5]],
    cookie: [["Default", 0], ["Allow", 1], ["Until closed", 8], ["Block", 2]],
    tp: [["On", 0], ["Off", 1]],
  };
  const principalOf = origin => Services.scriptSecurityManager.createContentPrincipalFromOrigin(origin);
  function sitesWithChoices() {
    const types = new Set(PERMS.map(p => p[0]).concat(["translations"]));
    const m = new Map();
    for (const p of Services.perms.all) {
      if (!types.has(p.type) || p.principal.isSystemPrincipal) continue;
      let o; try { o = p.principal.origin; } catch (e) { continue; }
      if (!/^https?:/.test(o) || p.principal.privateBrowsingId) continue;
      if (!m.has(o)) m.set(o, []);
      m.get(o).push(p);
    }
    return m;
  }
  const label = t => PERMS.find(p => p[0] === t)?.[1] || t;
  function summary(ps) {
    return ps.filter(p => p.type !== "translations").map(p => {
      const kind = PERMS.find(x => x[0] === p.type)?.[2];
      const o = (OPTS[kind] || OPTS.prompt).find(x => x[1] === p.capability);
      if (p.type === "trackingprotection") return "Tracking protection off";
      return label(p.type) + " " + (o ? o[0].toLowerCase() : "set");
    }).join(" · ");
  }
  let chosenSite = "";
  P.pages.permissions = { sec: "perm", reset: () => { chosenSite = ""; }, draw: async (body, ctx) => {
    const { seg, sw, rowEl, get, set } = S();
    const all = [
      seg("Location", "", "permissions.default.geo", 0, [["Ask", 0], ["Block", 2]]),
      seg("Camera", "", "permissions.default.camera", 0, [["Ask", 0], ["Block", 2]]),
      seg("Microphone", "", "permissions.default.microphone", 0, [["Ask", 0], ["Block", 2]]),
      seg("Notifications", "", "permissions.default.desktop-notification", 0, [["Ask", 0], ["Block", 2]]),
      seg("Virtual reality", "", "permissions.default.xr", 0, [["Ask", 0], ["Block", 2]]),
      seg("Autoplay", "", "media.autoplay.default", 1, [["Allow", 0], ["Block sound", 1], ["Block all", 5]]),
      sw("Block pop-up windows", "", "dom.disable_open_during_load", true),
      sw("Warn when websites try to install add-ons", "", "xpinstall.whitelist.required", true),
    ];
    const L = el("div"), R = el("div");
    L.append(S().groupEl("For all sites", all));
    const sites = sitesWithChoices();
    L.append(h3("Sites with their own choices"));
    const [findL, findI] = find("Find or add a site", t => fill(t));
    L.append(findL);
    const lst = list();
    L.append(lst);
    function fill(t) {
      lst.textContent = "";
      const keys = [...sites.keys()].sort((a, b) => OB.host(a).localeCompare(OB.host(b)));
      const hits = keys.filter(o => !t || o.toLowerCase().includes(t));
      for (const o of hits) {
        const r = row(OB.host(o) || o, summary(sites.get(o)));
        r.prepend(favicon(o));
        r.classList.add("link");
        r.toggleAttribute("on", o === chosenSite);
        r.addEventListener("click", () => { chosenSite = o; ctx.redraw(); });
        lst.append(r);
      }
      if (t && /^[\w.-]+\.[a-z]{2,}$/i.test(t) && !keys.some(o => OB.host(o) === t.replace(/^www\./, ""))) {
        const r = row("Add " + t, "Set its own choices");
        r.classList.add("link");
        r.addEventListener("click", () => { chosenSite = "https://" + t; ctx.redraw(); });
        lst.append(r);
      }
      if (!lst.childElementCount) lst.append(empty(t ? "No site matches." : "No site has choices of its own yet."));
    }
    fill("");
    if (chosenSite) {
      try { R.append(await siteCard(chosenSite, ctx)); }
      catch (e) {
        log("settings: site card " + chosenSite + ": " + e);
        const f = el("div", "none", "This site's details couldn't load.");
        f.append(button("btn", ["Back to all sites"], () => { chosenSite = ""; ctx.redraw(); }));
        R.append(f);
      }
    }
    else R.append(h3("A site's choices"), empty("Pick a site on the left, or type an address to add one."));
    body.append(cols(L, R));
  } };
  async function siteCard(origin, ctx) {
    const f = el("div");
    f.append(h3(OB.host(origin) || origin));
    const pr = principalOf(origin);
    const l = list();
    for (const [type, name, kind] of PERMS) {
      const now = Services.perms.testExactPermissionFromPrincipal(pr, type);
      const opts = OPTS[kind];
      const cur = kind === "tp" ? (now === A().allow ? 1 : 0) : (kind === "prompt" && now === A().prompt ? 0 : now);
      l.append(row(name, "", segOf(opts, cur, v => {
        if (!v) Services.perms.removeFromPrincipal(pr, type);
        else Services.perms.addFromPrincipal(pr, type, kind === "tp" ? A().allow : v);
        log("settings: " + OB.host(origin) + " " + type + " = " + v);
        ctx.redraw();
      })));
    }
    // This site's zoom and stored data.
    const zr = row("Zoom", "");
    const zv = el("div", "val info", "100%");
    zr.lastChild.append(zv);
    try {
      CPS().getByDomainAndName(new URL(origin).host || origin, "browser.content.full-zoom", null, {
        handleResult: r => { zv.textContent = Math.round(r.value * 100) + "%"; }, handleCompletion() {}, handleError() {} });
    } catch (e) { log("settings: site zoom: " + e); }
    l.append(zr);
    const dr = row("Cookies and site data", "Stored on this device");
    const dv = el("div", "val info", "…");
    dr.lastChild.append(dv);
    l.append(dr);
    try {
      const { SiteDataManager } = imp("resource:///modules/SiteDataManager.sys.mjs");
      await SiteDataManager.updateSites();
      const site = await SiteDataManager.getSite(new URL(origin).host);
      dv.textContent = site ? size(site.usage || 0) + (site.cookies?.length ? " · " + site.cookies.length + " cookies" : "") : "None";
    } catch (e) { dv.textContent = "—"; }
    f.append(l);
    const acts = el("div", "acts");
    acts.append(pill("Reset to defaults", () => {
      for (const [type] of PERMS) Services.perms.removeFromPrincipal(pr, type);
      ctx.redraw();
    }), sure("Forget this site…", "Forget it", async () => {
      const host = new URL(origin).host;
      let base = host; try { base = Services.eTLD.getBaseDomainFromHost(host); } catch (e) {}
      const FAS = imp("resource://gre/modules/ForgetAboutSite.sys.mjs").ForgetAboutSite;
      await FAS.removeDataFromBaseDomain(base);
      chosenSite = ""; ctx.redraw();
    }));
    f.append(acts);
    return f;
  }

  // ---- Tracking protection exceptions.
  P.pages.exceptions = { sec: "lock", t: "Exceptions", s: "Sites where tracking protection is off.", draw: async (body, ctx) => {
    const l = list();
    const ps = Services.perms.all.filter(p => p.type === "trackingprotection" || p.type === "trackingprotection-pb");
    for (const p of ps) {
      let o; try { o = p.principal.origin; } catch (e) { continue; }
      const r = row(OB.host(o) || o, p.type.endsWith("-pb") ? "In private windows" : "", iconBtn(I.trash, "Turn protection back on", () => {
        Services.perms.removePermission(p); ctx.redraw();
      }));
      r.prepend(favicon(o));
      l.append(r);
    }
    if (!ps.length) l.append(empty("Protection is on for every site."));
    const add = field("Add a site, like example.com", "", { wide: true });
    const addB = pill("Turn protection off for it", () => {
      const h = add.value.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (!h) return;
      Services.perms.addFromPrincipal(principalOf("https://" + h), "trackingprotection", Ci.nsIPermissionManager.ALLOW_ACTION);
      ctx.redraw();
    });
    const a = el("div", "acts"); a.append(add, addB);
    body.append(l, a);
  } };

  // ---- Cookies and site data, site by site.
  P.pages.data = { sec: "lock", t: "Cookies and site data", s: "What each site keeps on this device.", draw: async (body, ctx) => {
    const { SiteDataManager } = imp("resource:///modules/SiteDataManager.sys.mjs");
    await SiteDataManager.updateSites();
    const sites = (await SiteDataManager.getSites()).sort((a, b) => (b.usage || 0) - (a.usage || 0));
    const total = await SiteDataManager.getTotalUsage();
    const [fl] = find("Find a site", t => fill(t));
    const top = el("div", "acts");
    top.append(fl, sure("Remove all…", "Remove all and sign out", async () => { await SiteDataManager.removeAll(); ctx.redraw(); }));
    body.append(el("p", "sub", size(total) + " in all, across " + sites.length + " sites"), top);
    const l = list();
    body.append(l);
    function fill(t) {
      l.textContent = "";
      for (const s of sites.filter(x => !t || x.baseDomain.includes(t)).slice(0, 400)) {
        const r = row(s.baseDomain, size(s.usage || 0) + (s.cookies?.length ? " · " + s.cookies.length + " cookies" : "") +
          (s.lastAccessed ? " · last used " + OB.day(s.lastAccessed.getTime()) : ""),
          iconBtn(I.trash, "Remove", async () => { await SiteDataManager.remove([s.baseDomain]); ctx.redraw(); }));
        r.prepend(favicon("https://" + s.baseDomain));
        l.append(r);
      }
      if (!l.childElementCount) l.append(empty(t ? "No site matches." : "No site keeps data on this device."));
    }
    fill("");
  } };

  // ---- Each site's zoom.
  P.pages.zoom = { sec: "look", t: "Each site's zoom", s: "Sites you've zoomed in or out on. Others use the default zoom.", draw: (body, ctx) => new Promise(res => {
    const l = list(), seen = [];
    body.append(l);
    CPS().getByName("browser.content.full-zoom", null, {
      handleResult: p => seen.push(p),
      handleCompletion: () => {
        for (const p of seen.sort((a, b) => a.domain.localeCompare(b.domain))) {
          const r = row(p.domain, Math.round(p.value * 100) + "%", iconBtn(I.trash, "Back to the default zoom", () => {
            CPS().removeByDomainAndName(p.domain, "browser.content.full-zoom", null, { handleCompletion: () => ctx.redraw() });
          }));
          r.prepend(favicon("https://" + p.domain));
          l.append(r);
        }
        if (!seen.length) l.append(empty("Every site uses the default zoom."));
        else {
          const a = el("div", "acts");
          a.append(sure("Reset every site…", "Reset every site", () => new Promise(done =>
            CPS().removeByName("browser.content.full-zoom", null, { handleCompletion: () => { done(); ctx.redraw(); } }))));
          body.append(a);
        }
        res();
      },
      handleError: () => res(),
    });
  }) };

  // ---- Search engines.
  P.pages.engines = { sec: "srch", t: "Search engines", s: "Which engines the address bar offers, and the keyword that picks each one.", draw: async (body, ctx) => {
    const SS = OB.search();
    const engines = await SS.getEngines();
    const def = await SS.getDefault();
    const l = list();
    for (const e of engines) {
      const r = row(e.name, def && e.name === def.name ? "Default" : "");
      const ic = el("div", "fv");
      try { const u = await e.getIconURL(32); if (u) { const im = el("img"); im.src = u; ic.append(im); ic.style.background = "transparent"; } else ic.textContent = e.name[0]; } catch (x) { ic.textContent = e.name[0]; }
      r.prepend(ic);
      const kw = field("Keyword", e.alias || "");
      kw.title = "Type this and a space in the address bar to search with " + e.name;
      kw.addEventListener("change", () => { try { e.alias = kw.value.trim(); log("settings: keyword " + e.name + " = " + e.alias); } catch (x) { log("settings: " + x); } });
      kw.addEventListener("keydown", ev => { if (ev.key === "Enter") kw.blur(); });
      const shown = button("sw", [], () => { e.hidden = !e.hidden; ctx.redraw(); });
      shown.toggleAttribute("on", !e.hidden);
      shown.title = "Offer in the address bar";
      r.lastChild.append(kw, shown);
      // The default engine can't be removed: a star sits in the bin's place,
      // so every row's keyword and switch line up.
      if (!def || e.name !== def.name) r.lastChild.append(iconBtn(I.trash, "Remove", async () => { await SS.removeEngine(e, SS.CHANGE_REASON?.USER || "user"); ctx.redraw(); }));
      else { const st = el("div", "x star"); st.append(svg(I.star)); st.title = "The default engine"; st.setAttribute("aria-label", "Default engine"); r.lastChild.append(st); }
      l.append(r);
    }
    body.append(l);
    body.append(h3("Add an engine"));
    const name = field("Name"), url = field("Address with %s where the search goes", "", { wide: true }), alias = field("Keyword");
    const add = el("div", "acts");
    add.append(name, url, alias, pill("Add", async () => {
      const n = name.value.trim(), u = url.value.trim();
      if (!n || !/%s/.test(u)) { url.focus(); return; }
      await SS.addUserEngine({ name: n, url: u.replace("%s", "{searchTerms}"), alias: alias.value.trim() || undefined });
      ctx.redraw();
    }, "w"));
    body.append(add);
    const a2 = el("div", "acts");
    a2.append(pill("Restore Firefox's engines", async () => { try { await SS.restoreDefaultEngines(); } catch (e) { log("settings: " + e); } ctx.redraw(); }));
    body.append(a2);
  } };

  // ---- Certificates.
  P.pages.certs = { sec: "lock", t: "Certificates", s: "Certificates that identify you, the authorities sites are checked against, and exceptions you've made.", draw: async (body, ctx) => {
    const db = Cc["@mozilla.org/security/x509certdb;1"].getService(Ci.nsIX509CertDB);
    // Firefox hands the list back as a list, a promise of one, or an older
    // XPCOM array, depending on its version.
    let certs = await Promise.resolve(db.getCerts());
    if (certs && !Array.isArray(certs)) {
      if (typeof certs.length === "number" && certs.queryElementAt) {
        const a = []; for (let i = 0; i < certs.length; i++) a.push(certs.queryElementAt(i, Ci.nsIX509Cert)); certs = a;
      } else if (certs[Symbol.iterator]) certs = [...certs];
      else certs = [];
    }
    certs = certs || [];
    const C = Ci.nsIX509Cert;
    const name = c => c.commonName || c.organization || c.displayName || c.subjectName;
    const when = t => new Date(t / 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
    let tab = P.certTab || "ca";
    const tabs = segOf([["Authorities", "ca"], ["Yours", "user"], ["Servers", "server"], ["Exceptions", "exc"]], tab, v => { P.certTab = v; ctx.redraw(); });
    const [fl] = find("Find a certificate", t => fill(t));
    const top = el("div", "acts"); top.append(tabs, fl);
    body.append(top);
    const l = list();
    body.append(l);
    const detail = c => {
      const d = el("div", "detail");
      const add = (k, v) => { if (v) { const p = el("p"); p.append(el("b", null, k + " "), v); d.append(p); } };
      add("Issued to", c.subjectName); add("Issued by", c.issuerName);
      add("Valid", when(c.validity.notBefore) + " to " + when(c.validity.notAfter));
      add("SHA-256", c.sha256Fingerprint);
      return d;
    };
    function fill(t) {
      l.textContent = "";
      if (tab === "exc") {
        const svc = Cc["@mozilla.org/security/certoverride;1"].getService(Ci.nsICertOverrideService);
        const ov = svc.getOverrides ? svc.getOverrides() : [];
        for (const o of ov.filter(o => !t || o.asciiHost.includes(t))) {
          l.append(row(o.asciiHost + (o.port > 0 && o.port !== 443 ? ":" + o.port : ""), "You chose to trust this site's certificate",
            iconBtn(I.trash, "Stop trusting", () => { svc.clearValidityOverride(o.asciiHost, o.port, o.originAttributes || {}); ctx.redraw(); })));
        }
        if (!l.childElementCount) l.append(empty("No exceptions."));
        return;
      }
      const type = tab === "ca" ? C.CA_CERT : tab === "user" ? C.USER_CERT : C.SERVER_CERT;
      const mine = certs.filter(c => c.certType === type && (!t || (name(c) + " " + (c.organization || "")).toLowerCase().includes(t)))
        .sort((a, b) => (a.organization || name(a)).localeCompare(b.organization || name(b)));
      for (const c of mine.slice(0, 500)) {
        const r = row(name(c), [c.organization, c.isBuiltInRoot ? "Built into Firefox" : "Added", "until " + when(c.validity.notAfter)].filter(Boolean).join(" · "));
        r.classList.add("link");
        if (!c.isBuiltInRoot) r.lastChild.append(sure("Delete", "Delete", () => { db.deleteCertificate(c); ctx.redraw(); }));
        r.addEventListener("click", () => { const n = r.nextElementSibling; if (n?.classList.contains("detail")) n.remove(); else r.after(detail(c)); });
        l.append(r);
      }
      if (!l.childElementCount) l.append(empty("None."));
    }
    fill("");
    const a = el("div", "acts");
    if (tab === "ca") a.append(pill("Add an authority…", () => pickFile("Add a certificate authority", Ci.nsIFilePicker.modeOpen, [["Certificates", "*.pem; *.crt; *.cer; *.der"]], async f => {
      try {
        const bytes = await IOUtils.read(f.path);
        let b64 = new TextDecoder().decode(bytes);
        if (/BEGIN CERTIFICATE/.test(b64)) b64 = b64.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
        else b64 = btoa(String.fromCharCode(...bytes));
        db.addCertFromBase64(b64, "C,,");
        log("settings: certificate authority added");
      } catch (e) { log("settings: certificate " + e); }
      ctx.redraw();
    })));
    if (tab === "user") a.append(pill("Import…", () => pickFile("Import your certificate", Ci.nsIFilePicker.modeOpen, [["PKCS12", "*.p12; *.pfx"]], f => {
      const pw = el("div", "acts"), i = field("The file's password", "", { type: "password" });
      pw.append(i, pill("Import", () => { try { db.importPKCS12File(f, i.value); } catch (e) { log("settings: " + e); } ctx.redraw(); }, "w"));
      a.after(pw); i.focus();
    })));
    a.append(pill("Security devices…", () => win().openDialog("chrome://pippki/content/device_manager.xhtml", "mozilla:devicemanager", "centerscreen,resizable")));
    body.append(a);
  } };

  // ---- Saved passwords.
  let shownUntil = 0;
  async function allowed() {
    if (Date.now() < shownUntil) return true;
    try {
      const LH = imp("resource://gre/modules/LoginHelper.sys.mjs").LoginHelper;
      const w = win();
      const { isAuthorized } = await LH.requestReauth({ documentGlobal: w, ownerGlobal: w, ownerDocument: w.document }, null,
        "Output wants to show your saved passwords", "Output", "reveal");
      if (isAuthorized) shownUntil = Date.now() + 5 * 60000;
      return isAuthorized;
    } catch (e) { log("settings: sign-in check " + e); return false; }
  }
  let openLogin = "";
  P.pages.logins = { sec: "key", t: "Saved passwords", s: "Sign-ins Output fills in for you.", draw: async (body, ctx) => {
    const logins = (await Services.logins.getAllLogins()).sort((a, b) => OB.host(a.origin).localeCompare(OB.host(b.origin)));
    const [fl, fi] = find("Find a sign-in", t => fill(t));
    const top = el("div", "acts");
    top.append(fl, pill("Add a password", () => addForm()), pill("Import…", () => pickFile("Import passwords", Ci.nsIFilePicker.modeOpen, [["CSV", "*.csv"]], async f => {
      try { const r = await imp("resource://gre/modules/LoginCSVImport.sys.mjs").LoginCSVImport.importFromCSV(f.path); log("settings: imported " + (r?.length || 0)); }
      catch (e) { log("settings: import " + e); }
      ctx.redraw();
    }, startDir("DfltDwnld", "Home"), "Pick the .csv file another browser or password app saved.")), pill("Export…", async () => {
      if (!(await allowed())) return;
      const name = "Output passwords " + new Date().toISOString().slice(0, 10) + ".csv";
      pickFile("Export passwords", Ci.nsIFilePicker.modeSave, [["CSV", "*.csv", name]], async f => {
        await imp("resource://gre/modules/LoginExport.sys.mjs").LoginExport.exportAsCSV(f.path);
        log("settings: passwords exported");
      }, startDir("XDGDocs", "Docs", "Home"), "Anyone who opens this file can read every password in it. Keep it somewhere safe, and delete it once you've used it.");
    }));
    body.append(top);
    const l = list();
    body.append(l);
    function card(lg) {
      const d = el("div", "detail");
      const user = field("Username", lg.username), pass = field("Password", "", { type: "password" });
      pass.value = "••••••••"; pass.readOnly = true;
      const reveal = iconBtn(I.eye, "Show", async () => {
        if (!(await allowed())) return;
        pass.value = lg.password; pass.type = "text"; pass.readOnly = false;
      });
      const cp = iconBtn(I.copy, "Copy the password", async () => { if (await allowed()) copy(lg.password); });
      const cu = iconBtn(I.copy, "Copy the username", () => copy(lg.username));
      const line = (k, ...x) => { const p = el("div", "fline"); p.append(el("b", null, k), ...x); return p; };
      d.append(line("Site", el("span", null, lg.origin)), line("Username", user, cu), line("Password", pass, reveal, cp));
      const ch = lg.QueryInterface(Ci.nsILoginMetaInfo);
      d.append(el("p", "sub", "Saved " + OB.day(ch.timeCreated) + (ch.timePasswordChanged > ch.timeCreated ? " · changed " + OB.day(ch.timePasswordChanged) : "") +
        (ch.timeLastUsed ? " · last used " + OB.day(ch.timeLastUsed) : "")));
      const a = el("div", "acts");
      a.append(pill("Save changes", async () => {
        const n = lg.clone();
        n.username = user.value;
        if (!pass.readOnly) n.password = pass.value;
        Services.logins.modifyLogin(lg, n);
        ctx.redraw();
      }, "w"), sure("Delete", "Delete", () => { Services.logins.removeLogin(lg); openLogin = ""; ctx.redraw(); }));
      d.append(a);
      return d;
    }
    function fill(t) {
      l.textContent = "";
      for (const lg of logins.filter(x => !t || (x.origin + " " + x.username).toLowerCase().includes(t))) {
        const r = row(OB.host(lg.origin) || lg.origin, lg.username || "No username");
        r.prepend(favicon(lg.origin));
        r.classList.add("link");
        r.addEventListener("click", () => { openLogin = openLogin === lg.guid ? "" : lg.guid; fill(fi.value.trim().toLowerCase()); });
        l.append(r);
        if (openLogin === lg.guid) l.append(card(lg));
      }
      if (!l.childElementCount) l.append(empty(t ? "No sign-in matches." : "No saved passwords yet."));
    }
    // Adding a sign-in: a small form, one labelled field a line, the
    // password with Show, then Save and Cancel.
    let adding = null;
    function addForm() {
      if (adding) { adding.querySelector("input")?.focus(); return; }
      const d = adding = el("div", "detail add");
      const line = (k, ...x) => { const p = el("div", "fline"); p.append(el("b", null, k), ...x); return p; };
      const site = field("https://example.com", "", { wide: true }), user = field("Username", "", { wide: true });
      const pass = field("Password", "", { type: "password", wide: true });
      const show = pill("Show", () => { const hid = pass.type === "password"; pass.type = hid ? "text" : "password"; show.textContent = hid ? "Hide" : "Show"; });
      const msg = el("p", "sub");
      const close = () => { d.remove(); adding = null; };
      const a = el("div", "acts");
      a.append(pill("Cancel", close), pill("Save", async () => {
        let o; try { o = new URL(/^[a-z]+:\/\//i.test(site.value.trim()) ? site.value.trim() : "https://" + site.value.trim()).origin; }
        catch (e) { msg.textContent = "Type the site's address, like example.com."; site.focus(); return; }
        if (!pass.value) { msg.textContent = "Type the password."; pass.focus(); return; }
        try {
          const li = Cc["@mozilla.org/login-manager/loginInfo;1"].createInstance(Ci.nsILoginInfo);
          li.init(o, o, null, user.value, pass.value);
          await Services.logins.addLoginAsync(li);
          close(); ctx.redraw();
        } catch (e) { msg.textContent = /exists/i.test(e.message) ? "That sign-in is already saved." : "It couldn't be saved."; }
      }, "w"));
      d.append(el("b", "fhead", "Add a password"), line("Site", site), line("Username", user), line("Password", pass, show), a, msg);
      top.after(d);
      site.focus();
    }
    fill("");
    if (logins.length) {
      const a = el("div", "acts");
      a.append(sure("Delete all…", "Delete every password", () => { Services.logins.removeAllUserFacingLogins(); ctx.redraw(); }));
      body.append(a);
    }
  } };

  // ---- Primary password.
  // The primary password. Firefox keeps a second lock beside the password
  // store that must move with the password; it moves first and is put back if
  // the password change fails, as Firefox's own box does.
  const keyToken = () => Cc["@mozilla.org/security/internalkeytoken;1"].createInstance(Ci.nsIPKCS11Token);
  P.keyToken = keyToken;
  async function movePrimary(oldPw, newPw) {
    const t = keyToken();
    let kek = null, moved = false;
    try { kek = imp("resource://gre/modules/ProfileKekPassword.sys.mjs").ProfileKekPassword; } catch (e) {}
    try {
      if (kek && (!t.hasPassword || await kek.exists())) { await kek.update(oldPw, newPw); moved = true; }
      await t.changePassword(oldPw, newPw);
      Services.obs.notifyObservers(null, "passwordmgr-primary-pw-changed");
      return "";
    } catch (e) {
      if (moved) await kek.update(newPw, oldPw).catch(() => {});
      const bad = Cc["@mozilla.org/nss_errors_service;1"].getService(Ci.nsINSSErrorsService)
        .getXPCOMFromNSSError(Ci.nsINSSErrorsService.NSS_SEC_ERROR_BASE + 15);
      return e.result == bad || (!moved && e.result == Cr.NS_ERROR_ABORT) ? "The current password isn't right." : "The password couldn't be changed.";
    }
  }
  P.pages.primary = { sec: "key", t: "Primary password", s: "Asked for once each time Output starts, before saved passwords can be used.", draw: async (body, ctx) => {
    const on = keyToken().hasPassword;
    const msg = el("p", "sub", on ? "A primary password is set." : "No primary password is set.");
    const old = field("Current primary password", "", { type: "password", wide: true });
    const n1 = field("New primary password", "", { type: "password", wide: true });
    const n2 = field("Type it again", "", { type: "password", wide: true });
    const out = el("p", "sub");
    const form = el("div", "detail");
    if (on) form.append(old);
    form.append(n1, n2);
    const a = el("div", "acts");
    a.append(pill(on ? "Change" : "Set", async () => {
      if (n1.value !== n2.value) { out.textContent = "The two new passwords don't match."; return; }
      if (!n1.value) { out.textContent = "Type a new password."; return; }
      const err = await movePrimary(on ? old.value : "", n1.value);
      if (err) out.textContent = err; else ctx.redraw();
    }, "w"));
    if (on) a.append(pill("Remove", async () => {
      if (!old.value) { out.textContent = "Type the current password to remove it."; return; }
      const err = await movePrimary(old.value, "");
      if (err) out.textContent = err; else ctx.redraw();
    }));
    form.append(a, out);
    body.append(msg, form);
  } };

  // ---- Saved addresses and cards.
  async function storage() {
    const m = imp("resource://autofill/FormAutofillStorage.sys.mjs");
    const s = m.formAutofillStorage || m.gFormAutofillStorage;
    await s.initialize();
    return s;
  }
  const ADDR = [["name", "Name"], ["organization", "Organisation"], ["street-address", "Street address"], ["address-level2", "City"],
    ["address-level1", "State or region"], ["postal-code", "Postcode"], ["country", "Country code"], ["tel", "Phone"], ["email", "Email"]];
  let openAddr = "";
  P.pages.addresses = { sec: "key", t: "Saved addresses", s: "Addresses Output fills into forms.", draw: async (body, ctx) => {
    const st = await storage();
    const all = await st.addresses.getAll();
    const l = list();
    const form = (rec) => {
      const d = el("div", "detail");
      const fs = {};
      for (const [k, lab] of ADDR) { const i = field(lab, rec?.[k] || "", { wide: k === "street-address" }); fs[k] = i; const p = el("div", "fline"); p.append(el("b", null, lab), i); d.append(p); }
      const a = el("div", "acts");
      a.append(pill("Save", async () => {
        const out = {};
        for (const [k] of ADDR) if (fs[k].value.trim()) out[k] = fs[k].value.trim();
        if (rec) await st.addresses.update(rec.guid, out, true); else await st.addresses.add(out);
        openAddr = ""; ctx.redraw();
      }, "w"));
      if (rec) a.append(sure("Delete", "Delete", async () => { await st.addresses.remove(rec.guid); openAddr = ""; ctx.redraw(); }));
      d.append(a);
      return d;
    };
    for (const r of all) {
      const x = row(r.name || [r["given-name"], r["family-name"]].filter(Boolean).join(" ") || r.organization || "Address",
        [r["street-address"], r["address-level2"], r["postal-code"], r.country].filter(Boolean).join(", ").replace(/\n/g, ", "));
      x.classList.add("link");
      x.addEventListener("click", () => { openAddr = openAddr === r.guid ? "" : r.guid; ctx.redraw(); });
      l.append(x);
      if (openAddr === r.guid) l.append(form(r));
    }
    if (!all.length) l.append(empty("No saved addresses."));
    const a = el("div", "acts");
    a.append(pill("Add an address", () => { if (!body.querySelector(".detail.new")) { const f = form(null); f.classList.add("new"); a.after(f); } }));
    body.append(a, l);
  } };
  P.pages.cards = { sec: "key", t: "Saved cards", s: "Payment cards Output fills into forms. The number is only shown after your computer's sign-in check.", draw: async (body, ctx) => {
    const st = await storage();
    const all = await st.creditCards.getAll();
    const l = list();
    for (const c of all) {
      const num = String(c["cc-number"] || "").replace(/\*/g, "•");
      const r = row((c["cc-type"] ? c["cc-type"][0].toUpperCase() + c["cc-type"].slice(1) + " " : "") + num.slice(-8),
        [c["cc-name"], c["cc-exp-month"] && c["cc-exp-year"] ? "Expires " + String(c["cc-exp-month"]).padStart(2, "0") + "/" + c["cc-exp-year"] : ""].filter(Boolean).join(" · "),
        sure("Delete", "Delete", async () => { await st.creditCards.remove(c.guid); ctx.redraw(); }));
      l.append(r);
    }
    if (!all.length) l.append(empty("No saved cards. Output offers to save one when you pay on a site."));
    body.append(l);
  } };

  // ---- What opens each kind of file.
  P.pages.types = { sec: "dl", t: "What opens each kind of file", s: "What Output does with a file or link of each kind.", draw: async (body, ctx) => {
    const hs = Cc["@mozilla.org/uriloader/handler-service;1"].getService(Ci.nsIHandlerService);
    const H = Ci.nsIHandlerInfo;
    const items = [];
    for (const h of hs.enumerate()) items.push(h.QueryInterface(H));
    const nameOf = h => {
      let ext = "";
      try { ext = h.QueryInterface(Ci.nsIMIMEInfo).primaryExtension; } catch (e) {}
      const d = h.description && h.description !== h.type ? h.description : "";
      return [d || (ext ? ext.toUpperCase() + " file" : h.type), ext ? "." + ext : h.type];
    };
    const [fl] = find("Find a kind of file", t => fill(t));
    body.append(fl);
    const l = list();
    body.append(l);
    const actions = h => {
      const isLink = !h.type.includes("/");
      const o = [["Ask", "ask"], ["Save", "save"], ["Open with the system", "sys"]];
      if (["application/pdf", "image/svg+xml", "image/webp", "image/avif", "text/xml", "application/xml"].includes(h.type)) o.push(["Open in Output", "in"]);
      return isLink ? o.filter(x => x[1] !== "save") : o;
    };
    const now = h => h.alwaysAskBeforeHandling ? "ask" : h.preferredAction === H.saveToDisk ? "save" : h.preferredAction === H.handleInternally ? "in" : "sys";
    function fill(t) {
      l.textContent = "";
      const rows = items.map(h => [h, ...nameOf(h)]).filter(([h, n, x]) => !t || (n + " " + x + " " + h.type).toLowerCase().includes(t))
        .sort((a, b) => a[1].localeCompare(b[1]));
      for (const [h, n, x] of rows) {
        l.append(row(n, x, segOf(actions(h), now(h), v => {
          h.alwaysAskBeforeHandling = v === "ask";
          if (v === "save") h.preferredAction = H.saveToDisk;
          else if (v === "in") h.preferredAction = H.handleInternally;
          else if (v === "sys") h.preferredAction = H.useSystemDefault;
          hs.store(h);
          log("settings: " + h.type + " -> " + v);
          fill(t);
        })));
      }
      if (!l.childElementCount) l.append(empty("No kind of file matches."));
    }
    fill("");
  } };

  // ---- Languages for pages.
  const LANGS = ["en-US", "en-GB", "en", "es", "es-ES", "es-MX", "fr", "de", "it", "pt-BR", "pt-PT", "nl", "sv", "da", "nb", "fi", "is", "pl", "cs", "sk", "hu",
    "ro", "bg", "el", "tr", "ru", "uk", "be", "sr", "hr", "sl", "lt", "lv", "et", "ga", "cy", "ca", "eu", "gl", "he", "ar", "fa", "ur", "hi", "bn", "pa", "ta",
    "te", "mr", "gu", "kn", "ml", "th", "vi", "id", "ms", "tl", "zh-CN", "zh-TW", "ja", "ko", "sw", "af", "zu", "am", "ka", "hy", "az", "kk", "uz", "mn"];
  const dn = () => new Intl.DisplayNames([Services.locale.appLocaleAsBCP47], { type: "language" });
  const nameTag = t => { try { return dn().of(t); } catch (e) { return t; } };
  P.pages.pagelangs = { sec: "lang", t: "Languages for pages", s: "Sites that come in more than one language use the first one they have.", draw: async (body, ctx) => {
    const cur = S().acceptLangs();
    const save = v => { S().set("intl.accept_languages", v.join(",")); ctx.redraw(); };
    const l = list();
    cur.forEach((t, i) => l.append(row(nameTag(t), t,
      i ? iconBtn(I.up, "Move up", () => { const v = cur.slice(); [v[i - 1], v[i]] = [v[i], v[i - 1]]; save(v); }) : null,
      i < cur.length - 1 ? iconBtn(I.down, "Move down", () => { const v = cur.slice(); [v[i + 1], v[i]] = [v[i], v[i + 1]]; save(v); }) : null,
      cur.length > 1 ? iconBtn(I.trash, "Remove", () => save(cur.filter(x => x !== t))) : null)));
    body.append(l, h3("Add a language"));
    const [fl] = find("Find a language", t => fill(t));
    const al = list();
    body.append(fl, al);
    function fill(t) {
      al.textContent = "";
      for (const tag of LANGS.filter(x => !cur.includes(x)).map(x => [nameTag(x), x]).filter(([n, x]) => !t || (n + " " + x).toLowerCase().includes(t)).sort((a, b) => a[0].localeCompare(b[0])).slice(0, 12)) {
        const r = row(tag[0], tag[1], pill("Add", () => save(cur.concat(tag[1]))));
        al.append(r);
      }
    }
    fill("");
  } };

  // ---- Translations.
  const TP = () => imp("resource://gre/actors/TranslationsParent.sys.mjs").TranslationsParent;
  async function trLanguages() { const T = TP(); return T.getLanguageList(await T.getSupportedLanguages()); }
  function langPrefPage(prefName, emptyText) {
    return async (body, ctx) => {
      const T = TP();
      const cur = (S().get(prefName, "") || "").split(",").map(x => x.trim()).filter(Boolean);
      const l = list();
      for (const t of cur) l.append(row(nameTag(t), "", iconBtn(I.trash, "Remove", () => { T.removeLangTagFromPref(t, prefName); ctx.redraw(); })));
      if (!cur.length) l.append(empty(emptyText));
      body.append(l, h3("Add a language"));
      const all = (await trLanguages()).filter(x => !cur.includes(x.langTag));
      const [fl] = find("Find a language", t => fill(t));
      const al = list();
      body.append(fl, al);
      function fill(t) {
        al.textContent = "";
        for (const x of all.filter(x => !t || x.displayName.toLowerCase().includes(t)).slice(0, 12))
          al.append(row(x.displayName, "", pill("Add", () => { T.addLangTagToPref(x.langTag, prefName); ctx.redraw(); })));
      }
      fill("");
    };
  }
  P.pages.alwaystr = { sec: "lang", t: "Always translate", s: "Pages in these languages are translated without asking.",
    draw: langPrefPage("browser.translations.alwaysTranslateLanguages", "No language is translated without asking.") };
  P.pages.nevertr = { sec: "lang", t: "Never translate", s: "Output won't offer to translate these languages or sites.", draw: async (body, ctx) => {
    const sitesH = h3("Sites");
    const sl = list();
    const ps = Services.perms.all.filter(p => p.type === "translations" && p.capability === Ci.nsIPermissionManager.DENY_ACTION);
    for (const p of ps) {
      let o; try { o = p.principal.origin; } catch (e) { continue; }
      const r = row(OB.host(o) || o, "", iconBtn(I.trash, "Remove", () => { TP().setNeverTranslateSiteByOrigin(false, o); ctx.redraw(); }));
      r.prepend(favicon(o));
      sl.append(r);
    }
    if (!ps.length) sl.append(empty("No sites. Choose “Never translate this site” in a page's translation offer to add one."));
    body.append(h3("Languages"));
    await langPrefPage("browser.translations.neverTranslateLanguages", "Every language is offered.")(body, ctx);
    body.append(sitesH, sl);
  } };
  P.pages.trlangs = { sec: "lang", t: "Downloaded languages", s: "Languages kept on this computer, so pages translate without a connection.", draw: async (body, ctx) => {
    const T = TP();
    const langs = await trLanguages();
    const l = list();
    body.append(l);
    for (const x of langs) {
      const have = await T.hasAllFilesForLanguage(x.langTag).catch(() => false);
      let s = ""; try { s = size(await T.getLanguageSize(x.langTag)); } catch (e) {}
      const b = have ? sure("Delete", "Delete", async () => { await T.deleteLanguageFiles(x.langTag); ctx.redraw(); })
        : pill("Download", async () => { b.textContent = "Downloading…"; b.disabled = true; try { await T.downloadLanguageFiles(x.langTag); } catch (e) { log("settings: " + e); } ctx.redraw(); });
      l.append(row(x.displayName, (have ? "On this computer" : "Not downloaded") + (s ? " · " + s : ""), b));
    }
    const a = el("div", "acts");
    a.append(pill("Download all", async () => { await T.downloadAllFiles(); ctx.redraw(); }), sure("Delete all", "Delete", async () => { await T.deleteCachedLanguageFiles?.(); ctx.redraw(); }));
    body.append(a);
  } };

  // ---- AI models on this computer.
  P.pages.models = { sec: "ai", t: "Downloaded models", s: "Models Firefox's AI features keep on this computer.", draw: async (body, ctx) => {
    const l = list();
    body.append(l);
    try {
      const { ModelHub } = imp("chrome://global/content/ml/ModelHub.sys.mjs");
      const hub = new ModelHub();
      const models = await hub.listModels();
      for (const m of models) {
        let bytes = 0;
        try { const files = await hub.listFiles({ model: m.name, revision: m.revision }); bytes = files.files?.reduce((n, f) => n + (f.headers?.fileSize || 0), 0) || 0; } catch (e) {}
        l.append(row(m.name, (m.revision || "") + (bytes ? " · " + size(bytes) : ""),
          sure("Delete", "Delete", async () => { await hub.deleteModels({ model: m.name, revision: m.revision }); ctx.redraw(); })));
      }
      if (!models.length) l.append(empty("No models are downloaded."));
    } catch (e) { log("settings: models " + e); l.append(empty("No models are downloaded.")); }
  } };

  // ---- Advanced preferences: every setting by name.
  let cfgShow = "changed";
  P.pages.config = { sec: "adv", t: "Advanced preferences", s: "Every setting Firefox has, by name. A wrong value here can break things, so change with care.", draw: async (body, ctx) => {
    const names = prefs.getChildList("").sort();
    const [fl, fi] = find("Find a setting by name", t => fill(t));
    const top = el("div", "acts");
    top.append(segOf([["Changed", "changed"], ["All", "all"]], cfgShow, v => { cfgShow = v; fill(fi.value.trim().toLowerCase()); top.firstChild.replaceWith(segOf([["Changed", "changed"], ["All", "all"]], cfgShow, () => {})); }), fl);
    body.append(top);
    const l = list();
    body.append(l);
    const note = el("p", "sub");
    body.append(note);
    const valueEl = n => {
      const t = prefs.getPrefType(n);
      if (prefs.prefIsLocked(n)) return el("div", "val info", String(S().get(n, "")) + " (locked)");
      if (t === prefs.PREF_BOOL) { const b = button("sw", [], () => { prefs.setBoolPref(n, !prefs.getBoolPref(n)); fill(fi.value.trim().toLowerCase()); }); b.toggleAttribute("on", prefs.getBoolPref(n)); return b; }
      const i = field("", String(S().get(n, "")), { wide: true });
      i.addEventListener("change", () => {
        if (t === prefs.PREF_INT) { const v = parseInt(i.value, 10); if (Number.isFinite(v)) prefs.setIntPref(n, v); }
        else prefs.setStringPref(n, i.value);
        log("settings: " + n + " set by name");
      });
      i.addEventListener("keydown", e => { if (e.key === "Enter") i.blur(); });
      return i;
    };
    function fill(t) {
      l.textContent = "";
      const hits = names.filter(n => (!t || n.toLowerCase().includes(t)) && (cfgShow === "all" || t || prefs.prefHasUserValue(n)));
      for (const n of hits.slice(0, 300)) {
        const r = row(n, prefs.prefHasUserValue(n) ? "Changed" : "", valueEl(n),
          prefs.prefHasUserValue(n) ? iconBtn(I.trash, "Back to the default", () => { prefs.clearUserPref(n); fill(t); }) : null);
        r.classList.add("mono");
        l.append(r);
      }
      note.textContent = hits.length > 300 ? "Showing 300 of " + hits.length + ". Type more of the name to narrow it down." : hits.length + " settings";
      if (t && !names.includes(t)) {
        const r = row("Add “" + t + "”", "A new setting", segOf([["On/off", "b"], ["Number", "i"], ["Text", "s"]], "", v => {
          if (v === "b") prefs.setBoolPref(t, true); else if (v === "i") prefs.setIntPref(t, 0); else prefs.setStringPref(t, "");
          names.push(t); names.sort(); fill(t);
        }));
        l.prepend(r);
      }
      if (!l.childElementCount) l.append(empty("Nothing matches."));
    }
    fill("");
  } };

  // ---- Help, in place of Firefox's Troubleshooting Information.
  function outputBuild() {
    try {
      const f = Services.dirsvc.get("UChrm", Ci.nsIFile);
      f.append("version.txt");
      if (f.exists()) {
        const s = Cc["@mozilla.org/network/file-input-stream;1"].createInstance(Ci.nsIFileInputStream);
        s.init(f, -1, 0, 0);
        const t = Components.classes["@mozilla.org/scriptableinputstream;1"].createInstance(Ci.nsIScriptableInputStream);
        t.init(s);
        const v = t.read(t.available()).trim();
        s.close();
        return v;
      }
    } catch (e) {}
    return "";
  }
  async function details() {
    let snap = {};
    try { snap = await imp("resource://gre/modules/Troubleshoot.sys.mjs").Troubleshoot.snapshot(); } catch (e) { log("settings: snapshot " + e); }
    const lines = ["Output " + (outputBuild() || "(build unknown)"), "Firefox " + Services.appinfo.version + " (" + Services.appinfo.appBuildID + ")",
      "System: " + (snap.application?.osVersion || Services.sysinfo.getProperty("name") + " " + Services.sysinfo.getProperty("version")),
      "Extensions: " + (snap.addons || []).filter(a => a.isActive).map(a => a.name + " " + a.version).join(", ")];
    const changed = prefs.getChildList("").filter(n => prefs.prefHasUserValue(n) && !/(password|token|key|secret|email|account|uuid|guid|id$|dir$|path|lastDir|url$)/i.test(n));
    lines.push("", "Changed settings:", ...changed.map(n => n + " = " + S().get(n, "")));
    return lines.join("\n");
  }
  // ---- Profiles and sync: every profile in a list. Each profile's card
  // holds everything that belongs to it: name, colour, picture, its Mozilla
  // account and what it syncs. This window's profile is open to start with.
  let openProfile = null, profileAsked = false;
  P.pages.profiles = { sec: "sync", t: "Profiles and sync", s: "Each profile keeps its own sign-ins, history, saved sites and Mozilla account. Spaces sort things inside one profile.",
    reset: () => { openProfile = null; }, draw: async (body, ctx) => {
    if (typeof OBP === "undefined") throw new Error("profiles aren't available here");
    // Arrived asking for one profile (#sync/profiles/edit=ID) or a new one.
    const ask = (location.hash.split("/")[2] || "");
    if (ask && !profileAsked) {
      profileAsked = true;
      if (ask === "new") { const p = await OBP.create(); openProfile = p.id; }
      else if (ask.startsWith("edit=")) openProfile = ask.slice(5);
      history.replaceState(null, "", "#sync");
    }
    const ps = await OBP.list();
    if (openProfile === null) openProfile = ps.find(p => p.current)?.id || "";
    const top = el("div", "acts");
    top.append(pill("New profile", async () => { const p = await OBP.create(); openProfile = p.id; ctx.redraw(); }, "w"));
    body.append(top);
    const l = list();
    for (const p of ps) {
      const [sp, ac] = await Promise.all([OBP.spaces(p), OBP.account(p)]);
      const r = row(p.name, (p.current ? "This window · " : "") + (ac.signedIn ? (p.current ? "Mozilla account · " : "") + ac.line : ac.line) + " · Spaces: " + sp.join(", "));
      r.prepend(OBP.avatar(p, 32));
      r.classList.add("link");
      r.toggleAttribute("on", openProfile === p.id);
      if (!p.current) r.lastChild.append(pill(p.running ? "Open a window" : "Open", ev => { ev.stopPropagation(); OBP.launch(p); }));
      r.addEventListener("click", () => { openProfile = openProfile === p.id ? "" : p.id; ctx.redraw(); });
      l.append(r);
      if (openProfile === p.id) l.append(profileCard(p, ctx));
    }
    body.append(l);
  } };
  function profileCard(p, ctx) {
    const d = el("div", "detail");
    const line = (k, ...x) => { const q = el("div", "fline"); q.append(el("b", null, k), ...x); return q; };
    const name = field("Name", p.name, { wide: true });
    const saveName = async () => { const t = name.value.trim(); if (t && t !== p.name) { await OBP.update(p.id, { name: t }); ctx.redraw(); } };
    name.addEventListener("change", saveName);
    name.addEventListener("keydown", e => { if (e.key === "Enter") name.blur(); });
    const dots = el("div", "dots");
    for (const c of OBP.COLOURS) {
      const b = button("dot", [], async () => { await OBP.update(p.id, { colour: c }); ctx.redraw(); });
      b.style.background = c;
      b.toggleAttribute("on", c === p.colour);
      b.setAttribute("aria-label", "Colour");
      dots.append(b);
    }
    const letter = pill("First letter", async () => { await OBP.update(p.id, { picture: null }); ctx.redraw(); });
    const pic = pill("Choose a picture…", () => pickFile("Choose a picture", Ci.nsIFilePicker.modeOpen, [["Pictures", "*.png; *.jpg; *.jpeg; *.webp; *.gif"]], async f => {
      try {
        const bmp = await createImageBitmap(new Blob([await IOUtils.read(f.path)]));
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const z = Math.min(bmp.width, bmp.height);
        c.getContext("2d").drawImage(bmp, (bmp.width - z) / 2, (bmp.height - z) / 2, z, z, 0, 0, 128, 128);
        await OBP.update(p.id, { picture: c.toDataURL("image/png") });
        ctx.redraw();
      } catch (e) { log("settings: picture " + e); }
    }, startDir("XDGPict", "Pict", "Home")));
    (p.picture ? pic : letter).classList.add("w");
    d.append(line("Name", name), line("Colour", dots), line("Picture", letter, pic));
    // Its Mozilla account and what it syncs: changed here for this window's
    // profile; another profile's are changed from a window of that profile.
    if (p.current) {
      const g = el("div", "pgroups");
      for (const [h, rows] of S().SYNC_GROUPS()) g.append(S().groupEl(h, rows));
      d.append(g);
    } else {
      const acc = el("div", "fline");
      acc.append(el("b", null, "Mozilla account"), el("span", null, "Its account and what it syncs are set in a window of this profile."),
        pill(p.running ? "Open a window" : "Open", () => OBP.launch(p)));
      d.append(acc);
    }
    const a = el("div", "acts");
    if (!p.main && !p.current) a.append(sure("Delete profile…", "Delete " + p.name + " and everything in it", async () => { await OBP.remove(p); openProfile = ""; ctx.redraw(); }));
    else a.append(el("p", "sub", p.main ? "The first profile can't be deleted." : "Switch to another profile to delete this one."));
    a.append(pill("Done", async () => { await saveName(); openProfile = ""; ctx.redraw(); }, "w"));
    d.append(a);
    return d;
  }

  P.pages.help = { sec: "help", draw: async (body, ctx) => {
    const L = el("div"), R = el("div");
    const fix = list();
    fix.append(
      row("Restart Output", "Reopens your windows and tabs", pill("Restart", () => S().restart())),
      row("Clear startup cache", "Fixes an old look or old behaviour after an update", pill("Clear and restart", () => {
        try { Services.appinfo.invalidateCachesOnRestart(); } catch (e) { log("settings: cache " + e); }
        S().restart();
      })),
      row("Restart with extensions off", "Firefox's Troubleshoot Mode. It also switches Output's look off, so it shows plain Firefox until you restart.",
        sure("Restart…", "Restart with extensions off", () => S().restart("safe"))),
      row("Reset Output", "Puts every setting on these pages and Output's look back to new. Keeps saved sites, passwords, history and open tabs.",
        sure("Reset…", "Reset and restart", () => resetOutput())));
    L.append(h3("Something not working?"), fix);
    const gh = list();
    gh.append(
      row("Output help", "Guides for Output's own parts, on the Output website", pill("Open", () => S().openTab("https://goodinput.co/output"))),
      row("Shuffle help", "If you use Output on Shuffle: guides for the whole desktop", pill("Open", () => S().openTab("https://shuffleplasma.com/help"))),
      row("Report a problem", "Copies this browser's details, then opens a new report on Output's public page, ready to paste them in",
        pill("Report…", async () => { copy(await details()); S().openTab("https://github.com/carlsonjm/output-browser/issues/new"); })),
      row("Questions about Firefox", "Mozilla's support site, for anything underneath Output", pill("Open", () => S().openTab("https://support.mozilla.org/products/firefox"))));
    L.append(h3("Get help"), gh);

    const ab = list();
    const ext = (await (imp("resource://gre/modules/AddonManager.sys.mjs").AddonManager.getAddonsByTypes(["extension"]))).filter(a => a.isActive && !a.hidden);
    const profDir = Services.dirsvc.get("ProfD", Ci.nsIFile);
    let policies = 0; try { policies = Object.keys(Services.policies.getActivePolicies() || {}).length; } catch (e) {}
    ab.append(
      row("Output", "", el("div", "val info", outputBuild() ? "Build " + outputBuild() : "Unknown")),
      row("Firefox underneath", "Your system's Firefox, updated with the system", el("div", "val info", Services.appinfo.version + " · " + Services.appinfo.appBuildID)),
      row("System", "", el("div", "val info", Services.sysinfo.getProperty("name") + " " + String(Services.sysinfo.getProperty("version")).split("-")[0])),
      row("Profile folder", profDir.path, pill("Open folder", () => { try { profDir.reveal(); } catch (e) { profDir.launch(); } })),
      row("Extensions", ext.length ? ext.map(a => a.name).join(", ") : "None on", pill("Manage", () => win().BrowserAddonUI?.openAddonsMgr("addons://list/extension"))),
      row("Output's defaults", policies + " set at install, which you can change", el("div", "val info", policies ? "Active" : "None")));
    const copyB = pill("Copy details for a report", async () => { copy(await details()); copyB.textContent = "Copied"; setTimeout(() => { copyB.textContent = "Copy details for a report"; }, 1500); }, "w");
    const a = el("div", "acts"); a.append(copyB);
    R.append(h3("About this browser"), ab, a);
    R.append(h3("Advanced"));
    const adv = list();
    adv.append(row("Firefox's diagnostics", "Firefox's own Troubleshooting Information: every technical detail, for experts", pill("Open", () => S().openTab("about:support"))));
    R.append(adv);
    const chips = el("div", "chips");
    for (const [t, u] of [["Memory", "about:memory"], ["Processes", "about:processes"], ["Graphics", "about:support#graphics"], ["Media", "about:support#media"],
      ["Service workers", "about:serviceworkers"], ["Build settings", "about:buildconfig"], ["Crash reports", "about:crashes"], ["Network", "about:networking"]])
      chips.append(button("chip", t, () => S().openTab(u)));
    R.append(chips, el("p", "sub", "These are Firefox's own diagnostic tools."));
    body.append(cols(L, R));
  } };

  // Reset Output: every setting the Settings pages show goes back to its
  // default, as do Output's own settings and look; Output's install values
  // come back on the restart that follows.
  function resetOutput() {
    const names = new Set();
    for (const sec of S().S) for (const col of sec.cols || []) for (const [, rows] of col) for (const r of rows) {
      if (r.pref) names.add(r.pref);
      (r.watch || []).forEach(n => names.add(n));
    }
    for (const n of prefs.getChildList("outputbrowser.")) names.add(n);
    for (const n of prefs.getChildList("permissions.default.")) names.add(n);
    for (const n of prefs.getChildList("font.")) names.add(n);
    for (const n of prefs.getChildList("network.proxy.")) names.add(n);
    for (const n of ["browser.display.document_color_use", "browser.uidensity", "layout.css.prefers-color-scheme.content-override", "media.autoplay.default",
      "dom.disable_open_during_load", "ui.prefersReducedMotion", "intl.accept_languages"]) names.add(n);
    for (const n of names) {
      if (/^(services\.sync|identity\.)/.test(n)) continue;
      try { if (prefs.prefHasUserValue(n) && !prefs.prefIsLocked(n)) prefs.clearUserPref(n); } catch (e) {}
    }
    log("settings: Output reset (" + names.size + " settings)");
    S().restart();
  }
})();
