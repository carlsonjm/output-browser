// Output's Profiles page, in place of Firefox's about:profiles: every profile
// as a card, with its Spaces and Mozilla account; Edit opens a panel for its
// name, colour, picture and account; a new profile opens straight into Edit.
"use strict";
(() => {
  const { el, button, log, win } = OB;
  const cards = document.getElementById("cards"), edit = document.getElementById("edit");
  let editing = null;

  async function draw() {
    const ps = await OBP.list();
    cards.textContent = "";
    for (const p of ps) {
      const c = el("div", "card");
      const tx = el("div", "tx");
      const [sp, ac] = await Promise.all([OBP.spaces(p), OBP.account(p)]);
      const acct = el("span");
      acct.append(el("i", "dot" + (ac.signedIn ? "" : " off")), ac.signedIn && !p.current ? ac.line : ac.signedIn ? "Mozilla account · " + ac.line : ac.line);
      tx.append(el("b", null, p.name), el("span", null, "Spaces: " + sp.join(", ")), acct);
      const acts = el("div", "acts");
      if (p.current) acts.append(el("div", "here", "This window"));
      else acts.append(button("btn w", p.running ? "Open a window" : "Open", () => OBP.launch(p)));
      acts.append(button("btn", "Edit", () => openEdit(p.id)));
      tx.append(acts);
      c.append(OBP.avatar(p, 48), tx);
      cards.append(c);
    }
  }

  async function openEdit(id, fresh) {
    const ps = await OBP.list(), p = ps.find(x => x.id === id);
    if (!p) return;
    editing = id;
    edit.textContent = "";
    const h = el("h2");
    h.append(OBP.avatar(p, 40), "Edit profile");
    edit.append(h);
    edit.append(el("h3", null, "Name"));
    const name = el("input", "name");
    name.value = p.name;
    name.addEventListener("change", async () => { const t = name.value.trim(); if (t) { await OBP.update(id, { name: t }); draw(); refreshHead(); } });
    name.addEventListener("keydown", e => { if (e.key === "Enter") name.blur(); });
    edit.append(name);
    edit.append(el("h3", null, "Colour"));
    const dots = el("div", "dots");
    for (const c of OBP.COLOURS) {
      const b = button("", [], async () => { await OBP.update(id, { colour: c }); openEdit(id); draw(); });
      b.style.background = c;
      b.toggleAttribute("on", c === p.colour);
      b.setAttribute("aria-label", "Colour");
      dots.append(b);
    }
    edit.append(dots);
    edit.append(el("h3", null, "Picture"));
    const picks = el("div", "picks");
    const letter = button("btn", "First letter", async () => { await OBP.update(id, { picture: null }); openEdit(id); draw(); });
    letter.toggleAttribute("on", !p.picture);
    const choose = button("btn", "Choose a picture…", () => pickPicture(id));
    choose.toggleAttribute("on", !!p.picture);
    picks.append(letter, choose);
    edit.append(picks);
    edit.append(el("h3", null, "Mozilla account"));
    const acct = el("div", "acct");
    const ac = await OBP.account(p);
    acct.append(el("b", null, ac.signedIn ? ac.who || "Signed in" : "Not signed in"), el("span", null, ac.signedIn ? (p.current ? ac.line : "Syncs saved sites, passwords and tabs for this profile") : "Sync keeps this profile's saved sites, passwords and tabs the same on your other devices"));
    const r2 = el("div", "row2");
    if (p.current) {
      if (ac.signedIn) r2.append(button("btn", "What syncs…", () => win().obSheet?.openPage("settings", "sync")), button("btn", "Sign out", () => OBP.sync("disconnect", { confirm: true })));
      else r2.append(button("btn w", "Sign in", () => OBP.sync("openFxAEmailFirstPage", "preferences")));
    } else r2.append(el("span", "note", "Open this profile to sign in or out."));
    acct.append(r2);
    edit.append(acct);
    if (!p.main && !p.current) {
      const del = button("btn del", "Delete profile…", async () => {
        if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "Tap again: delete " + p.name + " and everything in it"; return; }
        try { await OBP.remove(p); closeEdit(); draw(); }
        catch (e) { del.textContent = e.message; }
      });
      edit.append(del);
    } else edit.append(el("p", "note", p.main ? "The first profile can't be deleted." : "Switch to another profile to delete this one."));
    edit.append(button("btn w done", "Done", () => { name.dispatchEvent(new Event("change")); closeEdit(); }));
    edit.hidden = false;
    if (fresh) { name.focus(); name.select(); }
    function refreshHead() { OBP.list().then(l => { const q = l.find(x => x.id === id); if (q) h.firstChild.replaceWith(OBP.avatar(q, 40)); }); }
  }
  function closeEdit() { edit.hidden = true; editing = null; history.replaceState(null, "", location.pathname); }
  addEventListener("keydown", e => { if (e.key === "Escape" && !edit.hidden) closeEdit(); });

  // A picture of your own, kept small inside profiles.json.
  function pickPicture(id) {
    const Ci = Components.interfaces;
    const fp = Components.classes["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window.browsingContext, "Choose a picture", Ci.nsIFilePicker.modeOpen);
    fp.appendFilters(Ci.nsIFilePicker.filterImages);
    fp.open(async r => {
      if (r !== Ci.nsIFilePicker.returnOK || !fp.file) return;
      try {
        const bytes = await IOUtils.read(fp.file.path);
        const blob = new Blob([bytes]);
        const bmp = await createImageBitmap(blob);
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const s = Math.min(bmp.width, bmp.height);
        c.getContext("2d").drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 128, 128);
        await OBP.update(id, { picture: c.toDataURL("image/png") });
        openEdit(id); draw();
      } catch (e) { log("picture: " + e); }
    });
  }

  document.getElementById("new").prepend(OB.icon("tab"));
  document.getElementById("new").addEventListener("click", async () => { const p = await OBP.create(); await draw(); openEdit(p.id, true); });
  Services.obs.addObserver(draw, "sync-ui-state:update");
  addEventListener("unload", () => Services.obs.removeObserver(draw, "sync-ui-state:update"));
  addEventListener("focus", draw);
  draw().then(async () => {
    const m = location.hash.match(/^#(edit|new)(?:=(.+))?$/);
    if (m?.[1] === "new") { const p = await OBP.create(); await draw(); openEdit(p.id, true); }
    else if (m?.[1] === "edit") openEdit(m[2] || (await OBP.current())?.id);
  });
  log("profiles page open");
})();
