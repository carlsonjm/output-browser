// Output Browser on Firefox: settings for its own profile.
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);
// Dark, compact, our own frame drawn in the window's title bar area.
user_pref("ui.systemUsesDarkTheme", 1);
user_pref("extensions.activeThemeID", "firefox-compact-dark@mozilla.org");
user_pref("browser.theme.toolbar-theme", 0);
user_pref("browser.theme.content-theme", 0);
user_pref("browser.tabs.inTitlebar", 1);
user_pref("browser.uidensity", 0);
user_pref("sidebar.verticalTabs", false);
user_pref("sidebar.revamp", false);
user_pref("browser.toolbars.bookmarks.visibility", "never");
user_pref("browser.tabs.firefox-view", false);
user_pref("browser.tabs.tabmanager.enabled", false);
// The start page is ours.
user_pref("browser.startup.page", 1);
user_pref("browser.startup.homepage", "@START@");
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("startup.homepage_welcome_url", "");
user_pref("startup.homepage_welcome_url.additional", "");
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("trailhead.firstrun.didSeeAboutWelcome", true);
user_pref("datareporting.policy.dataSubmissionPolicyBypassNotification", true);
// Searches go to DuckDuckGo, as Search's web line does.
user_pref("browser.urlbar.placeholderName", "DuckDuckGo");
user_pref("browser.search.defaultenginename", "DuckDuckGo");
// The desktop's own file dialogs.
user_pref("widget.use-xdg-desktop-portal.file-picker", 1);
user_pref("widget.use-xdg-desktop-portal.mime-handler", 1);
// Video: Widevine for Netflix, and the system's codecs.
user_pref("media.eme.enabled", true);
user_pref("media.gmp-widevinecdm.visible", true);
user_pref("media.gmp-widevinecdm.enabled", true);
user_pref("media.ffmpeg.vaapi.enabled", true);
user_pref("privacy.file_unique_origin", false);
user_pref("browser.tabs.groups.enabled", true);
// Open where you left off: the last session's tabs and groups come back.
user_pref("browser.startup.page", 3);
// The session is written every 5 s (Firefox waits 15), so a browser that is
// stopped rather than quit loses as little as possible.
user_pref("browser.sessionstore.interval", 5000);
// Firefox's own AI features stay off; the browser's helpers will be ours.
user_pref("browser.ml.enable", false);
user_pref("browser.ml.chat.enabled", false);
user_pref("browser.ml.chat.sidebar", false);
user_pref("browser.ml.linkPreview.enabled", false);
user_pref("browser.tabs.groups.smart.enabled", false);
user_pref("browser.tabs.groups.smart.userEnabled", false);

// Our [output-browser] lines also go to run.log, for reading without the screen.
user_pref("devtools.console.stdout.chrome", true);
// Errors from pages (the start page among them) go to run.log too.
user_pref("devtools.console.stdout.content", true);
// Closing and quitting never wait on a question: the session comes back on
// the next start anyway, and a question that fails to show would leave the
// browser impossible to close.
user_pref("browser.tabs.warnOnClose", false);
user_pref("browser.warnOnQuit", false);
user_pref("browser.warnOnQuitShortcut", false);
user_pref("browser.sessionstore.warnOnQuit", false);
// No hover card under a tab: the tab already shows its name.
user_pref("browser.tabs.hoverPreview.enabled", false);
user_pref("browser.tabs.hoverPreview.showThumbnails", false);
user_pref("browser.tabs.groups.hoverPreview.enabled", false);
// The address bar shows your bookmarks bar when empty (surface.js), so
// Firefox's own list of top sites and recent searches stays closed until you type.
user_pref("browser.urlbar.suggest.topsites", false);
user_pref("browser.urlbar.suggest.trending", false);
user_pref("browser.urlbar.suggest.recentsearches", false);
user_pref("browser.urlbar.groupLabels.enabled", false);

// Apart from the desktop's colours: every colour the system would otherwise
// hand the browser (menus, pop-ups, fields, selection, accent) is pinned to
// the browser's own greys, and menus are drawn by the browser, not the system.
user_pref("browser.display.use_system_colors", false);
user_pref("widget.gtk.native-context-menus", false);
user_pref("widget.non-native-theme.enabled", true);
user_pref("ui.window", "#242424");
user_pref("ui.windowtext", "#F8F8FF");
user_pref("ui.-moz-dialog", "#242424");
user_pref("ui.-moz-dialogtext", "#F8F8FF");
user_pref("ui.field", "#242424");
user_pref("ui.fieldtext", "#F8F8FF");
user_pref("ui.menu", "#242424");
user_pref("ui.menutext", "#F8F8FF");
user_pref("ui.-moz-menuhover", "#333333");
user_pref("ui.-moz-menuhovertext", "#F8F8FF");
user_pref("ui.-moz-combobox", "#242424");
user_pref("ui.-moz-comboboxtext", "#F8F8FF");
user_pref("ui.buttonface", "#2E2E2E");
user_pref("ui.buttontext", "#F8F8FF");
user_pref("ui.threedface", "#242424");
user_pref("ui.-moz-headerbar", "#141414");
user_pref("ui.-moz-headerbartext", "#F8F8FF");
user_pref("ui.-moz-headerbarinactive", "#141414");
user_pref("ui.-moz-headerbarinactivetext", "#9A9AA2");
user_pref("ui.highlight", "#4A4A4F");
user_pref("ui.highlighttext", "#F8F8FF");
user_pref("ui.selecteditem", "#4A4A4F");
user_pref("ui.selecteditemtext", "#F8F8FF");
user_pref("ui.accentcolor", "#4A4A4F");
user_pref("ui.accentcolortext", "#F8F8FF");
user_pref("ui.-moz-accent-color", "#4A4A4F");
user_pref("ui.-moz-accent-color-foreground", "#F8F8FF");
