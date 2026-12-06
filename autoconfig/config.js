// Output Browser on Firefox. (Firefox skips this file's first line.)
// Loads output.uc.js from the profile's chrome folder into every browser
// window, as soon as the window's document exists.
// Defaults a person can change in Settings: no usage data sent to Mozilla.
defaultPref("datareporting.healthreport.uploadEnabled", false);
defaultPref("toolkit.telemetry.enabled", false);
defaultPref("toolkit.telemetry.unified", false);
defaultPref("toolkit.telemetry.archive.enabled", false);
// Tell websites not to sell or share your data (Global Privacy Control).
defaultPref("privacy.globalprivacycontrol.enabled", true);
// Firefox's AI chatbot and Smart window stay off: they live in Firefox's
// sidebar, which Output doesn't use.
lockPref("browser.ai.control.sidebarChatbot", "blocked");
lockPref("browser.ai.control.smartWindow", "blocked");
lockPref("browser.ml.chat.enabled", false);
// The colours Firefox hands its menus, fields and pop-ups, ready before the
// first window opens. output.uc.js keeps them matched to Settings > Appearance
// (Dark, Light or System) and the highlight colour from then on.
try {
  let look = "dark";
  try { look = getPref("outputbrowser.look.theme") || "dark"; } catch (e) {}
  const light = look === "light";
  const ink = light ? "#141414" : "#F8F8FF", base = light ? "#ECECEF" : "#242424";
  const pairs = [["ui.window", base], ["ui.windowtext", ink], ["ui.-moz-dialog", base], ["ui.-moz-dialogtext", ink],
    ["ui.field", base], ["ui.fieldtext", ink], ["ui.menu", base], ["ui.menutext", ink],
    ["ui.-moz-menuhover", light ? "#DCDCE0" : "#333333"], ["ui.-moz-menuhovertext", ink],
    ["ui.-moz-combobox", base], ["ui.-moz-comboboxtext", ink], ["ui.buttonface", light ? "#E2E2E6" : "#2E2E2E"],
    ["ui.buttontext", ink], ["ui.threedface", base], ["ui.-moz-headerbar", light ? "#F8F8FF" : "#141414"],
    ["ui.-moz-headerbartext", ink], ["ui.-moz-headerbarinactive", light ? "#F8F8FF" : "#141414"],
    ["ui.-moz-headerbarinactivetext", light ? "#5E5E66" : "#9A9AA2"],
    ["ui.highlight", light ? "#C8C8CE" : "#4A4A4F"], ["ui.highlighttext", ink],
    ["ui.selecteditem", light ? "#C8C8CE" : "#4A4A4F"], ["ui.selecteditemtext", ink]];
  for (const [k, v] of pairs) defaultPref(k, v);
} catch (e) {}
try {
  const { classes: Cc, interfaces: Ci, utils: Cu } = Components;
  const svc = (c, i) => Cc[c].getService(i);
  const obs = svc("@mozilla.org/observer-service;1", Ci.nsIObserverService);
  obs.addObserver({
    observe(win) {
      win.addEventListener("DOMContentLoaded", () => {
        if (win.location.href !== "chrome://browser/content/browser.xhtml") return;
        try {
          // Firefox only loads code into its windows from its own kinds of
          // address, so the profile's chrome folder is given one:
          // resource://outputbrowser/.
          const dir = svc("@mozilla.org/file/directory_service;1", Ci.nsIProperties)
                        .get("UChrm", Ci.nsIFile);
          const io = svc("@mozilla.org/network/io-service;1", Ci.nsIIOService);
          const res = io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler);
          if (!res.hasSubstitution("outputbrowser"))
            res.setSubstitution("outputbrowser", io.newFileURI(dir));
          const loader = svc("@mozilla.org/moz/jssubscript-loader;1", Ci.mozIJSSubScriptLoader);
          loader.loadSubScript("resource://outputbrowser/output.uc.js", win);
        } catch (e) { Cu.reportError(e); }
      }, { once: true });
    }
  }, "chrome-document-global-created");
} catch (e) { Components.utils.reportError(e); }
