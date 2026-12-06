// Output Browser: watches a page's own scrolling (the whole page, not boxes
// inside it) and tells the window when you start reading down or come back
// up, so the tab row can slide away and return. Only changes are sent.
export class OBScrollChild extends JSWindowActorChild {
  handleEvent(e) {
    const win = this.contentWindow;
    if (!win || e.target !== win.document) return;
    const y = win.scrollY;
    const last = this.last ?? y;
    let dir = this.dir || "up";
    if (y <= 40) dir = "up";
    else if (y > last + 12) dir = "down";
    else if (y < last - 12) dir = "up";
    else return;
    this.last = y;
    if (dir === this.dir) return;
    this.dir = dir;
    try { this.sendAsyncMessage("OBScroll:dir", { dir }); } catch (err) {}
  }
}
