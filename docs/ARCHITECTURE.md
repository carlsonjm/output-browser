# Architecture

Output Browser is Firefox with a frame of its own. Nothing is compiled.
`install.sh` copies the computer's Firefox into a private folder, adds a
settings file that loads our code into every window, and gives the copy its
own profile. Firefox draws the pages and does all the browsing; our code
rearranges and restyles Firefox's own window parts and adds the start page.

## The parts

| Path | What it is |
| --- | --- |
| `install.sh` | Makes the private copy, the profile, the launcher (`run.sh`), the app entry and icons. Run again to update; the profile's data is kept. |
| `refresh-firefox.sh` (made by the install, in the install folder) | Run by `run.sh` at every start: when the system's Firefox is newer than the private copy and the browser is closed, makes the copy again, then lays Output's settings files, policy file and window icons on it from the install's `kit/` folder. |
| `uninstall.sh` | Removes all of that; keeps the profile unless `--all`. |
| `autoconfig/` | Firefox's own settings-file mechanism. `config-prefs.js` turns it on; `config.js` loads `profile/chrome/output.uc.js` into each browser window. Goes into the private copy only. |
| `policies/policies.json` | Firefox's policy file, read at every start. Output's defaults (no sponsored or recommended content, standard tracking protection, HTTPS-only, no studies) that a person can change, and locks only where Output would break: the start page, the hidden bookmarks toolbar and Firefox View. |
| `profile/user.js` | The profile's own look and behaviour settings: dark theme, colours, session saving, no hover cards. |
| `profile/chrome/output.uc.js` | The frame's behaviour, in each window: the slim row, the folding tab strip, touch holds and drags, groups (fold, name pill, menu, saved groups), pinned tabs, restart tidying, window fitting, and the address results surface. |
| `profile/chrome/userChrome.css` | The frame's look: sizes, colours, the tab row's spacing, groups, pinned tabs, the address bar. |
| `profile/chrome/start.html` | The start page and every new tab: the Space pill, *Find a saved site*, Favorites, Shelves, *Not sorted yet*. |
| `profile/chrome/organiser.js` | The browser's side of the start page: reads and writes bookmarks, Spaces, groups and Workspace links, and hands the page what to show. |
| `profile/chrome/surface.js` | The favorites surface under an empty address field. |
| `profile/chrome/sheet.js` | The menu sheet the ⋯ button opens in place of Firefox's menu: this page, page tools, new tab / private / pop out, live cards for history, downloads, saved sites and passwords, and extensions, clear data and settings. Clear data and Extensions open in the sheet's place. |
| `profile/chrome/history.html`, `downloads.html` (+ `.js`, `pages.js`, `pages.css`) | Output's own History and Downloads pages, in place of Firefox's Library window. They open at chrome://outputbrowser/content/, which sheet.js gives the profile's chrome folder, so they read history and downloads directly. Ctrl+H, Ctrl+Shift+Y and the sheet's cards open them. |
| `profile/chrome/boxes.sys.mjs`, `boxes.js`, `box.html` (+ `.js`, `.css`) | Output's own boxes in place of Firefox's and the system's: the file box behind `@mozilla.org/filepicker;1` (open, open several, save, choose a folder, and every website upload), the primary password sheet (the one window-less password question NSS asks through Firefox's prompter; every other prompt is Firefox's), and the sheet that asks before several tabs close. `boxes.js` draws each as a sheet over the page area; with no window to draw in, or with `outputbrowser.boxes.own` off, Firefox's own box opens. |
| `helper/workspace-helper.py` | Started by `run.sh`; reports the desktop's Workspaces and the current one (KDE's window manager, over D-Bus) to `workspace.json`. Ends with the browser. |
| `verify.sh` | Checks every script parses and no public text names a person. Runs on every push. |
| `gecko/install.sh` | Forwards to `install.sh`, for older instructions. |

## How the start page talks to the browser

The start page is an ordinary page and runs nothing of the browser's. It puts
a request in its own address for a moment (`#ob=` and a JSON request);
`organiser.js` sees it, acts, and writes what the page should show to
`ob-data.js` beside the page, which the page reads back. Shuffle Search uses
the same door: `run.sh --group NAME URL...` opens sites together as one group.

## Where data lives

| Data | Where |
| --- | --- |
| Tabs, windows, groups open now | Firefox's session store, in the profile |
| Favorites, folders, Shelves | Firefox bookmarks, so they sync with a Firefox account. The first Space's Favorites are the bookmarks toolbar folder |
| The Space list, its colours, the current Space | Profile preferences `outputbrowser.spaces.*` |
| Saved groups | Profile preferences `outputbrowser.stacks*` (the older internal name is kept so saved data stays readable) |
| Spaces and their Workspace links, shared with Shuffle Settings | `~/.config/outputbrowserrc`: `[Spaces] Order=`, `[Space <id>] Name=, Colour=`, `[Workspaces] <workspace id>=<space id>` |
| The desktop's Workspaces, while the browser runs | `workspace.json` in the install folder |
| Log | `run.log` in the install folder; starts over past 5 MB |

## On the Shuffle desktop

The browser's windows carry the name `output-browser-gecko`, never `firefox`,
so the dock, Cards and the media island know them apart from a plain Firefox.
Space follows Workspace needs only KDE Plasma's window manager; Shuffle adds
its Settings page. Without either, the browser works the same and those parts
are absent.
