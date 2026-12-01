// Output Browser: the organiser's helper on the page's side. It passes the
// start page's requests to OBStartParent and hands back the answers, as text,
// so nothing of the browser's own is reachable from the page.
export class OBStartChild extends JSWindowActorChild {
  handleEvent(e) {
    if (e.type !== "OBRequest") return;
    let req;
    try { req = JSON.parse(String(e.detail)); } catch (x) { return; }
    if (!req || typeof req !== "object" || typeof req.c !== "string") return;
    const id = req.id;
    this.sendQuery("req", req).then(
      r => this.reply({ id, ok: true, r }),
      err => this.reply({ id, ok: false, err: String(err) }));
  }
  receiveMessage(m) {
    if (m.name === "changed") this.reply({ changed: true });
  }
  reply(o) {
    const w = this.contentWindow;
    if (!w) return;
    w.dispatchEvent(new w.CustomEvent("OBResponse", { detail: JSON.stringify(o) }));
  }
}
