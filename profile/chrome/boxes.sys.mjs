// Output Browser: Output's own boxes in place of Firefox's and the system's.
// Once per process, this module puts Output's file box behind
// "@mozilla.org/filepicker;1", so every open, save and choose-a-folder box
// (website uploads included) is drawn by box.html in the browser window, and
// answers the primary password prompt with Output's own sheet. Each window's
// boxes.js draws the sheets; when no window can, Firefox's own box opens.
const registrar = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
const OWN = "outputbrowser.boxes.own";
const log = m => console.log("[output-browser] boxes: " + m);
const own = () => { try { return Services.prefs.getBoolPref(OWN, true); } catch (e) { return true; } };
let started = false;

const FP = Ci.nsIFilePicker;
// The patterns behind Firefox's filter masks, as its own picker names them.
const MASKS = [
  [FP.filterAll, "All files", "*"],
  [FP.filterHTML, "Web pages", "*.html; *.htm; *.shtml; *.xhtml"],
  [FP.filterText, "Text files", "*.txt; *.text"],
  [FP.filterImages, "Images", "*.jpe; *.jpg; *.jpeg; *.gif; *.png; *.bmp; *.ico; *.svg; *.svgz; *.tif; *.tiff; *.ai; *.drw; *.pct; *.psp; *.xcf; *.psd; *.raw; *.webp; *.heic; *.avif; *.jxl"],
  [FP.filterXML, "XML files", "*.xml"],
  [FP.filterXUL, "XUL files", "*.xul"],
  [FP.filterAudio, "Sound files", "*.aac; *.aif; *.flac; *.iff; *.m4a; *.m4b; *.mid; *.midi; *.mp3; *.mpa; *.mpc; *.oga; *.ogg; *.opus; *.ra; *.ram; *.snd; *.wav; *.wma"],
  [FP.filterVideo, "Videos", "*.avi; *.divx; *.flv; *.m4v; *.mkv; *.mov; *.mp4; *.mpeg; *.mpg; *.ogm; *.ogv; *.ogx; *.rm; *.rmvb; *.smil; *.webm; *.wmv; *.xvid"],
  [FP.filterPDF, "PDF files", "*.pdf"],
];

// The browser window a box belongs to: the one holding the page that asked,
// else the one in front. It must have loaded boxes.js.
function windowFor(bc) {
  let w = null;
  try { w = bc?.topChromeWindow || null; } catch (e) {}
  if (!w) {
    try {
      const top = bc?.top?.embedderElement?.ownerGlobal;
      if (top?.obBoxes) w = top;
    } catch (e) {}
  }
  if (!w || !w.obBoxes) w = Services.wm.getMostRecentWindow("navigator:browser");
  return w && !w.closed && w.obBoxes ? w : null;
}

class OwnFilePicker {
  constructor(original) {
    this._original = original;
    this.wrappedJSObject = this;
    this._filters = [];
    this._files = [];
    this._dom = [];
    this.defaultString = "";
    this.defaultExtension = "";
    this.filterIndex = 0;
    this.displayDirectory = null;
    this.displaySpecialDirectory = "";
    this.addToRecentDocs = false;
    this.okButtonLabel = "";
    this.capture = FP.captureNone;
    // Output's own pages may say a line about what to pick.
    this.note = "";
  }
  init(bc, title, mode, global) {
    this._bc = bc;
    this._title = title || "";
    this._mode = mode;
    this._global = global || null;
  }
  get mode() { return this._mode; }
  isModeSupported() { return Promise.resolve(true); }
  appendFilters(mask) {
    for (const [bit, title, pattern] of MASKS) if (mask & bit) this._filters.push({ title, pattern });
  }
  appendFilter(title, pattern) { this._filters.push({ title: title || pattern, pattern: pattern || "*" }); }
  appendRawFilter(f) {
    const ext = String(f || "").trim();
    if (/^\*?\.[\w-]+$/.test(ext)) this._filters.push({ title: ext.replace(/^\*/, ""), pattern: "*" + ext.replace(/^\*/, "") });
  }
  get file() { return this._files[0] || null; }
  get fileURL() { return this._files[0] ? Services.io.newFileURI(this._files[0]) : null; }
  *_each(list) { for (const x of list) yield x; }
  get files() { return this._each(this._files); }
  get domFileOrDirectory() { return this._dom[0] || null; }
  get domFileOrDirectoryEnumerator() { return this._each(this._dom); }
  get domFilesInWebKitDirectory() { throw Components.Exception("", Cr.NS_ERROR_FAILURE); }

  // The site that asked, for the line under the title.
  _site() {
    try {
      const p = this._bc?.top?.currentWindowGlobal?.documentPrincipal;
      if (p && !p.isSystemPrincipal && p.host) return p.host.replace(/^www\./, "");
    } catch (e) {}
    return "";
  }
  _startDir() {
    let d = this.displayDirectory;
    if (!d && this.displaySpecialDirectory) {
      try { d = Services.dirsvc.get(this.displaySpecialDirectory, Ci.nsIFile); } catch (e) {}
    }
    try { if (d && d.exists() && d.isDirectory()) return d.path; } catch (e) {}
    return "";
  }

  async _materialize() {
    this._dom = [];
    const g = this._global || (() => { try { return this._bc?.window; } catch (e) { return null; } })();
    if (!g?.File) return;
    for (const f of this._files) {
      try {
        if (f.isDirectory()) this._dom.push(new g.Directory(f.path));
        else this._dom.push(await g.File.createFromNsIFile(f, { existenceCheck: false }));
      } catch (e) {}
    }
  }

  open(callback) {
    const w = own() ? windowFor(this._bc) : null;
    if (!w) return this._firefoxBox(callback);
    const args = {
      title: this._title, mode: this._mode, filters: this._filters.slice(), filterIndex: this.filterIndex,
      dir: this._startDir(), name: this.defaultString, ext: this.defaultExtension,
      ok: this.okButtonLabel, site: this._site(), note: this.note,
    };
    let answer;
    try { answer = w.obBoxes.open("file", args); }
    catch (e) { log("file box: " + e); return this._firefoxBox(callback); }
    answer.then(async res => {
      const code = res?.code ?? FP.returnCancel;
      this._files = [];
      if (code !== FP.returnCancel) {
        for (const p of res.paths || []) { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(p); this._files.push(f); } catch (e) {} }
        if (res.filterIndex >= 0) this.filterIndex = res.filterIndex;
        await this._materialize();
      }
      try { callback?.done(this._files.length || code === FP.returnCancel ? code : FP.returnCancel); } catch (e) { log("file box answer: " + e); }
    }, e => { log("file box: " + e); try { callback?.done(FP.returnCancel); } catch (x) {} });
  }

  // Firefox's own box, for when no Output window can show one.
  _firefoxBox(callback) {
    let fp;
    try {
      fp = this._original();
      fp.init(this._bc, this._title, this._mode, this._global);
      for (const f of this._filters) fp.appendFilter(f.title, f.pattern);
      fp.defaultString = this.defaultString; fp.defaultExtension = this.defaultExtension;
      fp.filterIndex = this.filterIndex; fp.addToRecentDocs = this.addToRecentDocs;
      if (this.displayDirectory) fp.displayDirectory = this.displayDirectory;
      else if (this.displaySpecialDirectory) fp.displaySpecialDirectory = this.displaySpecialDirectory;
      if (this.okButtonLabel) fp.okButtonLabel = this.okButtonLabel;
    } catch (e) { log("firefox box: " + e); try { callback?.done(FP.returnCancel); } catch (x) {} return; }
    fp.open(async code => {
      this._files = [];
      if (code !== FP.returnCancel) {
        try {
          if (this._mode === FP.modeOpenMultiple) for (const f of fp.files) this._files.push(f.QueryInterface(Ci.nsIFile));
          else if (fp.file) this._files.push(fp.file);
        } catch (e) {}
        this.filterIndex = fp.filterIndex;
        await this._materialize();
      }
      try { callback?.done(code); } catch (e) {}
    });
  }
}
OwnFilePicker.prototype.QueryInterface = ChromeUtils.generateQI(["nsIFilePicker"]);

function ownFilePicker() {
  const CONTRACT = "@mozilla.org/filepicker;1";
  const oldCID = registrar.contractIDToCID(CONTRACT);
  const original = () => Components.classesByID[oldCID].createInstance(Ci.nsIFilePicker);
  const factory = {
    createInstance(iid) { return new OwnFilePicker(original).QueryInterface(iid); },
    QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
  };
  registrar.registerFactory(Services.uuid.generateUUID(), "Output file box", CONTRACT, factory);
  log("file box in place");
}

// ---- The primary password prompt.
// NSS asks for the primary password through a window-less nsIPrompt that the
// prompt factory hands out. Output's factory hands out the same prompts, with
// that one question answered by Output's sheet; everything else goes to
// Firefox's own prompter untouched.
// Script callers get these objects as they are, so the interface's
// constants (BUTTON_POS_0 and the rest) have to be on them.
function copyConstants(out, iface) {
  for (const k in iface) { const v = iface[k]; if (typeof v === "number") out[k] = v; }
}

let primaryText = null;
function isPrimaryQuestion(text) {
  if (primaryText === null) {
    primaryText = "";
    try { primaryText = Services.strings.createBundle("chrome://pipnss/locale/pipnss.properties").GetStringFromName("CertPasswordPromptDefault"); } catch (e) {}
  }
  return !!text && (text === primaryText || /primary password/i.test(text));
}

let lastTry = 0;
function askPrimary(fallback, args) {
  const w = own() ? Services.wm.getMostRecentWindow("navigator:browser") : null;
  if (!w || w.closed || !w.obBoxes?.openSync) return fallback();
  // NSS asks again straight away when the password was wrong.
  const retry = Date.now() - lastTry < 4000;
  let res;
  try { res = w.obBoxes.openSync("password", { retry }); }
  catch (e) { log("password sheet: " + e); return fallback(); }
  if (!res?.ok) { lastTry = 0; return false; }
  lastTry = Date.now();
  args[2].value = res.pass;
  return true;
}

function ownPasswordPrompt() {
  const CONTRACT = "@mozilla.org/prompter;1";
  const oldCID = registrar.contractIDToCID(CONTRACT);
  const base = () => Components.classesByID[oldCID].getService(Ci.nsIPromptService);
  const wrapPrompt = p => {
    const target = p.QueryInterface(Ci.nsIPrompt);
    const mine = ChromeUtils.generateQI(["nsIPrompt"]);
    // Anything else the prompt is asked to be is still Firefox's prompt.
    const out = { QueryInterface(iid) { try { return mine.call(this, iid); } catch (e) { return p.QueryInterface(iid); } } };
    copyConstants(out, Ci.nsIPrompt);
    // Firefox's prompt keeps its methods on its class, where a for-in can't
    // see them, so nsIPrompt's are named here.
    const names = new Set(["alert", "alertCheck", "confirm", "confirmCheck", "confirmEx", "prompt", "promptUsernameAndPassword", "promptPassword", "select"]);
    for (const name in target) names.add(name);
    for (const name of names) {
      if (name === "QueryInterface") continue;
      let v; try { v = target[name]; } catch (e) { continue; }
      if (typeof v === "function") out[name] = (...a) => target[name](...a);
    }
    out.promptPassword = (...a) => isPrimaryQuestion(a[1])
      ? askPrimary(() => target.promptPassword(...a), a)
      : target.promptPassword(...a);
    return out;
  };
  const make = () => {
    const svc = base();
    const factoryIface = svc.QueryInterface(Ci.nsIPromptFactory);
    const out = { QueryInterface: ChromeUtils.generateQI(["nsIPromptFactory", "nsIPromptService"]) };
    copyConstants(out, Ci.nsIPromptService);
    for (const name in svc) {
      if (name === "QueryInterface") continue;
      let v; try { v = svc[name]; } catch (e) { continue; }
      if (typeof v === "function") out[name] = (...a) => svc[name](...a);
    }
    out.getPrompt = (domWin, iid) => {
      const p = factoryIface.getPrompt(domWin, iid);
      if (!domWin && iid.equals(Ci.nsIPrompt)) { try { return wrapPrompt(p); } catch (e) { log("prompt: " + e); } }
      return p;
    };
    return out;
  };
  let one = null;
  const factory = {
    createInstance(iid) { one = one || make(); return one.QueryInterface(iid); },
    QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
  };
  registrar.registerFactory(Services.uuid.generateUUID(), "Output prompts", CONTRACT, factory);
  log("password sheet in place");
}

export function startBoxes() {
  if (started) return;
  started = true;
  if (!own()) { log("off (" + OWN + ")"); return; }
  try { ownFilePicker(); } catch (e) { log("file box: " + e); }
  try { ownPasswordPrompt(); } catch (e) { log("prompts: " + e); }
}
