// Output Browser: the window side of Output's own boxes. Draws a box
// (box.html) as a sheet over the page area, one at a time, and answers with
// what the person chose. boxes.sys.mjs sends the file box and the primary
// password sheet here; this file also asks before several tabs close.
// Loaded into each browser window by output.uc.js.
(function () {
  "use strict";
  if (window.obBoxes) return;
  const doc = document;
  const H = "http://www.w3.org/1999/xhtml";
  const log = m => console.log("[output-browser] boxes: " + m);
  const queue = [];
  let showing = null;

  function place(shade) {
    const area = doc.getElementById("tabbrowser-tabbox") || doc.getElementById("browser");
    const r = area.getBoundingClientRect();
    Object.assign(shade.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    const cs = getComputedStyle(area);
    shade.style.borderRadius = cs.borderRadius;
    return r;
  }

  function show(job) {
    showing = job;
    const shade = doc.createElementNS(H, "div");
    shade.id = "ob-box-shade";
    const frame = doc.createElementNS(H, "iframe");
    frame.id = "ob-box";
    const r = place(shade);
    const big = job.kind === "file";
    const fit = () => {
      const a = place(shade);
      if (big) {
        frame.style.width = Math.max(320, Math.min(960, a.width - 48)) + "px";
        frame.style.height = Math.max(320, Math.min(640, a.height - 48)) + "px";
      } else frame.style.width = Math.max(300, Math.min(440, a.width - 32)) + "px";
    };
    fit();
    if (!big) frame.style.height = "1px";
    frame.style.visibility = "hidden";
    let ended = false;
    const end = result => {
      if (ended) return;
      ended = true;
      window.removeEventListener("resize", fit);
      showing = null;
      try { gBrowser.selectedBrowser.focus(); } catch (e) {}
      // The answer is copied out before its page goes away with the sheet.
      let copy = null;
      try { copy = result ? JSON.parse(JSON.stringify(result)) : null; } catch (e) {}
      shade.remove();
      job.resolve(copy || { code: Ci.nsIFilePicker.returnCancel, ok: false });
      if (queue.length) show(queue.shift());
    };
    frame.obArgs = Object.assign({}, job.args, {
      kind: job.kind,
      // The page says how tall a small sheet is once it is laid out.
      size(h) {
        if (!big) frame.style.height = Math.min(h, r.height - 32) + "px";
        frame.style.visibility = "visible";
        frame.focus();
      },
      done: end,
    });
    window.addEventListener("resize", fit);
    shade.append(frame);
    (doc.body || doc.documentElement).append(shade);
    frame.src = "chrome://outputbrowser/content/box.html";
    // A box that never draws must not hold the window.
    setTimeout(() => { if (!ended && frame.style.visibility === "hidden") { log(job.kind + " box did not draw"); end(null); } }, 8000);
    window.addEventListener("unload", () => end(null), { once: true });
    log(job.kind + " box open");
  }

  function open(kind, args) {
    return new Promise(resolve => {
      const job = { kind, args: args || {}, resolve };
      if (showing) queue.push(job); else show(job);
    });
  }

  // For callers that must answer before they return: Firefox's own prompts
  // wait the same way.
  function openSync(kind, args) {
    let res;
    open(kind, args).then(r => { res = r || { ok: false }; });
    Services.tm.spinEventLoopUntil("Output box", () => res !== undefined || window.closed);
    return res || { ok: false };
  }

  window.obBoxes = { open, openSync };

  // ---- Asking before several tabs close: Firefox's rules for when to ask,
  // Output's sheet for the asking.
  function askBeforeClosing() {
    const firefoxAsk = gBrowser.warnAboutClosingTabs;
    if (typeof firefoxAsk !== "function") return;
    const KIND = gBrowser.constructor?.closingTabsEnum || gBrowser.closingTabsEnum || { ALL: 0, ALL_DUPLICATES: 7 };
    gBrowser.warnAboutClosingTabs = function (count, kind, ...rest) {
      try {
        if (kind === KIND.ALL_DUPLICATES && !Services.prefs.getBoolPref("browser.tabs.haveShownCloseAllDuplicateTabsWarning", false))
          return firefoxAsk.call(this, count, kind, ...rest);
        if (count <= 1) return true;
        const { PrivateBrowsingUtils } = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
        const all = kind === KIND.ALL;
        const pref = !all ? "browser.tabs.warnOnCloseOtherTabs"
          : PrivateBrowsingUtils.isWindowPrivate(window) && !PrivateBrowsingUtils.permanentPrivateBrowsing
            ? "browser.tabs.warnOnClose.pbmode" : "browser.tabs.warnOnClose";
        if (!Services.prefs.getBoolPref(pref, true)) return true;
        if (!all && count <= Services.prefs.getIntPref("browser.sessionstore.max_tabs_undo", 25)) return true;
        try { window.gDialogBox?.replaceDialogIfOpen?.(); } catch (e) {}
        window.focus();
        const names = all ? gBrowser.visibleTabs.map(t => t.label).filter(Boolean) : [];
        const res = openSync("close", { count, names, all, pref });
        if (res.ok && all && res.stopAsking) Services.prefs.setBoolPref(pref, false);
        return !!res.ok;
      } catch (e) {
        log("close tabs: " + e);
        return firefoxAsk.call(this, count, kind, ...rest);
      }
    };
  }
  try { askBeforeClosing(); } catch (e) { log("close tabs: " + e); }
})();
