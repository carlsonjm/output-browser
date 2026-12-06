// Output's look on one page or window: Dark, Light or System, and the
// highlight colour. look.css holds the colours; this marks the page's root
// with the person's choice and follows it as it changes in Settings.
// Loaded by Output's own pages (in their head) and by each browser window.
(function () {
  "use strict";
  // Pages opened as plain files (start.html, saved.html) can't read settings;
  // they follow the page colour Firefox hands websites, which Output sets
  // from the same choice.
  if (typeof Services === "undefined") { document.documentElement.setAttribute("ob-look", "system"); return; }
  const P = Services.prefs, root = document.documentElement;
  const THEME = "outputbrowser.look.theme", ACCENT = "outputbrowser.look.accent";
  const GHOST = "#f8f8ff";
  // The text colour that stays readable on a colour: Piano on light colours,
  // Ghost on dark ones.
  const onColour = hex => {
    const n = parseInt(hex.slice(1), 16);
    const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const L = 0.2126 * lin(n >> 16 & 255) + 0.7152 * lin(n >> 8 & 255) + 0.0722 * lin(n & 255);
    return L > 0.18 ? "#141414" : GHOST;
  };
  const read = (name, fallback) => { try { return P.getStringPref(name, fallback); } catch (e) { return fallback; } };
  function apply() {
    const theme = read(THEME, "dark");
    root.setAttribute("ob-look", /^(dark|light|system)$/.test(theme) ? theme : "dark");
    let accent = read(ACCENT, GHOST).trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(accent)) accent = "#" + [...accent.slice(1)].map(c => c + c).join("");
    // Ghost is the look's own ink: light on Dark, Piano on Light. Any other
    // colour is used as it is.
    if (!/^#[0-9a-f]{6}$/.test(accent) || accent === GHOST) {
      root.removeAttribute("ob-accent");
      root.style.removeProperty("--ob-accent-set");
      root.style.removeProperty("--ob-on-accent-set");
    } else {
      root.setAttribute("ob-accent", accent);
      root.style.setProperty("--ob-accent-set", accent);
      root.style.setProperty("--ob-on-accent-set", onColour(accent));
    }
  }
  apply();
  const obs = { observe: apply };
  P.addObserver(THEME, obs);
  P.addObserver(ACCENT, obs);
  window.addEventListener("unload", () => { P.removeObserver(THEME, obs); P.removeObserver(ACCENT, obs); }, { once: true });
  window.obOnColour = onColour;
})();
