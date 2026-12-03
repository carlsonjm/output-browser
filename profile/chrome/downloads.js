// Output's Downloads page: what is downloading now, then every download by
// day, with open, show in folder, retry, pause and the rest.
"use strict";
(() => {
  const { el, button, icon, menu, host, day, size, win, log, imp } = OB;
  const { Downloads } = imp("resource://gre/modules/Downloads.sys.mjs");
  const { DownloadsCommon } = imp("resource:///modules/DownloadsCommon.sys.mjs");
  const { FileUtils } = imp("resource://gre/modules/FileUtils.sys.mjs");
  const out = document.getElementById("out"), q = document.getElementById("q");
  document.getElementById("search").prepend(icon("search"));
  document.getElementById("folder").prepend(icon("folder"));
  let list;
  const fileOf = d => new FileUtils.File(d.target.path);
  const nameOf = d => (d.target?.path || "").split("/").pop() || "Download";
  const kind = d => { const m = /\.([a-z0-9]{1,5})$/i.exec(nameOf(d)); return m ? m[1].toUpperCase() : "FILE"; };
  const pageOf = d => d.source.referrerInfo?.originalReferrer?.spec || d.source.url;
  const paused = d => d.stopped && !d.succeeded && d.hasPartialData;
  const failed = d => d.stopped && !d.succeeded && !d.hasPartialData;

  document.getElementById("folder").addEventListener("click", async () => {
    try { new FileUtils.File(await Downloads.getPreferredDownloadsDirectory()).launch(); } catch (e) { log("folder: " + e); }
  });
  document.getElementById("clearList").addEventListener("click", () => list?.removeFinished());
  let soon;
  q.addEventListener("input", () => { clearTimeout(soon); soon = setTimeout(draw, 150); });

  function line(d) {
    const from = host(d.source.url);
    if (!d.stopped) {
      const parts = [d.totalBytes ? size(d.currentBytes) + " of " + size(d.totalBytes) : size(d.currentBytes)];
      if (d.speed > 0 && d.totalBytes) parts.push(Math.max(1, Math.round((d.totalBytes - d.currentBytes) / d.speed)) + " s left");
      return parts.concat(from).join(" · ");
    }
    if (paused(d)) return "Paused · " + size(d.currentBytes) + (d.totalBytes ? " of " + size(d.totalBytes) : "") + " · " + from;
    if (d.canceled) return "Canceled · " + from;
    if (failed(d)) return "Failed" + (d.error?.becauseSourceFailed ? " · network lost" : "") + " · " + from;
    if (d.target.exists === false) return "File moved or missing · " + from;
    return size(d.target.size || d.totalBytes || d.currentBytes) + " · " + from;
  }
  function holdMenu(ev, d) {
    ev.preventDefault();
    const items = [];
    if (d.succeeded) items.push(["open", "Open", () => DownloadsCommon.openDownload(d)],
      ["folder", "Show in folder", () => DownloadsCommon.showDownloadedFile(fileOf(d))]);
    items.push(["page", "Go to the page it came from", () => win().openTrustedLinkIn(pageOf(d), "tab")],
      ["link", "Copy download link", () => OB.copy(d.source.url)], "-",
      ["x", "Remove from list", () => list.remove(d)]);
    if (d.succeeded) items.push(["trash", "Delete file", async () => {
      try { await IOUtils.remove(d.target.path, { ignoreAbsent: true }); await list.remove(d); log("deleted a download"); }
      catch (e) { log("delete: " + e); }
    }, "Tap again: delete " + nameOf(d)]);
    menu(ev.clientX, ev.clientY, items);
  }
  function card(d) {
    const c = el("div", "dl" + (failed(d) || d.canceled ? " fail" : ""));
    const tx = el("div", "tx");
    tx.append(el("b", null, nameOf(d)), el("span", null, line(d)));
    if (!d.stopped || paused(d)) {
      const bar = el("div", "bar"), u = el("u");
      u.style.width = (d.hasProgress ? d.progress : 30) + "%";
      bar.append(u); tx.append(bar);
    }
    c.append(el("div", "file", kind(d)), tx);
    const act = (cls, content, fn) => c.append(button(cls, content, fn));
    if (!d.stopped) {
      if (d.hasPartialData || d.tryToKeepPartialData) act("btn", "Pause", () => d.cancel());
      act("btn", "Cancel", async () => { await d.cancel(); await d.removePartialData(); });
    } else if (paused(d)) {
      act("btn w", "Resume", () => d.start());
      act("btn", "Cancel", () => d.removePartialData());
    } else if (!d.succeeded) {
      act("btn w", [icon("retry"), "Retry"], () => d.start());
      act("x", icon("x"), () => list.remove(d));
    } else {
      act("btn w", [icon("open"), "Open"], () => DownloadsCommon.openDownload(d));
      act("btn", [icon("folder"), "Show in folder"], () => DownloadsCommon.showDownloadedFile(fileOf(d)));
      act("x", icon("x"), () => list.remove(d));
    }
    c.addEventListener("contextmenu", ev => holdMenu(ev, d));
    if (d.succeeded) c.addEventListener("dblclick", () => DownloadsCommon.openDownload(d));
    return c;
  }
  async function draw() {
    if (!list) return;
    const text = q.value.trim().toLowerCase();
    const all = (await list.getAll()).filter(d => !text || nameOf(d).toLowerCase().includes(text) || d.source.url.toLowerCase().includes(text))
      .sort((a, b) => b.startTime - a.startTime);
    out.textContent = "";
    const now = all.filter(d => !d.stopped || paused(d));
    const rest = all.filter(d => !now.includes(d));
    if (now.length) { out.append(el("h2", null, "Now")); for (const d of now) out.append(card(d)); }
    let last = null;
    for (const d of rest) {
      const t = day(d.startTime);
      if (t !== last) { out.append(el("h2", null, t)); last = t; }
      out.append(card(d));
    }
    if (!all.length) out.append(el("div", "empty", text ? "Nothing matches." : "Nothing downloaded yet."));
  }
  let later;
  const changed = () => { clearTimeout(later); later = setTimeout(draw, 120); };
  (async () => {
    try {
      list = await Downloads.getList(Downloads.ALL);
      const view = { onDownloadAdded: changed, onDownloadChanged: changed, onDownloadRemoved: changed };
      await list.addView(view);
      addEventListener("unload", () => list.removeView(view));
      draw();
    } catch (e) { log("downloads: " + e); out.append(el("div", "empty", "Downloads couldn't be read.")); }
  })();
})();
