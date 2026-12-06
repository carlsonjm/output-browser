// Output Browser: hands a page's scroll direction to its window's tab row.
export class OBScrollParent extends JSWindowActorParent {
  receiveMessage(msg) {
    if (msg.name !== "OBScroll:dir") return;
    const browser = this.browsingContext?.top?.embedderElement;
    try { browser?.ownerGlobal?.obTabRow?.scrolled(browser, msg.data?.dir); } catch (e) {}
  }
}
