# Output Browser

Output Browser is a calm web browser for Linux. It is Firefox underneath, so
sites, extensions, sync and security fixes come from Mozilla. On top sits a
smaller frame of its own: one slim row, a tab strip that folds away, and a
start page that keeps your saved sites in order. It runs on its own and does
more on the [Shuffle](https://shuffleplasma.com) desktop, where each window is
a Card and each Space can follow a Workspace.

## What you get

- **One slim row.** Back, forward, reload, the address, the star, the tab
  button with its count, the menu. The tab strip folds down under the row from
  the tab button and folds away again.
- **Groups.** Tabs that belong together sit behind one coloured name pill. Tap
  the pill to fold the group to the pill alone; tap again to open it. A group
  can be saved to a Shelf and opened again later, all at once.
- **Pinned tabs** stay as small icons at the start of the row. A tab making
  sound shows a speaker in place of its icon.
- **Spaces.** Each Space keeps its own Favorites and Shelves. Switch Space from
  the pill at the top of the start page.
- **A start page that is your library.** Favorites in one row, then Shelves:
  cards holding groups and folders. Everything imported lands in *Not sorted
  yet* until you place it. *Find a saved site* searches all of it.
- **Nothing pushed at you.** No news feed, no sponsored tiles, no assistant
  panel.
- **Everything Firefox has**: extensions from addons.mozilla.org, the Firefox
  account for sync, the password manager, tracking protection, the PDF viewer,
  on-device translation, picture-in-picture.

On the Shuffle desktop, also:

- each browser window is a Card, and its media shows in the media island;
- **Space follows Workspace**: give a Space to a Workspace (in the browser's
  Space list, or Shuffle Settings > Workspace > Browser) and the browser shows
  that Space whenever you're on that Workspace;
- saved sites and groups appear in Shuffle Search.

## Controls

| To | Do |
| --- | --- |
| Show or hide the tab strip | Tap the tab button (it shows how many tabs are open) |
| Move a tab | Hold it for a moment, then drag; with a mouse, drag |
| A tab's menu | Hold a tab and lift, or right-click it |
| Fold or open a group | Tap its name pill |
| A group's menu (rename, colour, smaller tabs, save) | Hold its name pill, or right-click it |
| Put a tab in a group | The tab's menu > Add tab to group |
| Mute a tab | The tab's menu > Mute tab |
| Switch Space | The Space pill at the top of the start page |

Firefox's own keyboard shortcuts all work.

## Install

### 1. What you need

- Linux on a 64-bit PC.
- Firefox from your distribution's own package, at the current release
  (Arch, CachyOS, Fedora, openSUSE Tumbleweed, Linux Mint). A Snap or Flatpak
  Firefox, or an older ESR one, is not supported yet.
- For Space follows Workspace: KDE Plasma 6.

### 2. Download

```
git clone https://github.com/carlsonjm/output-browser.git
cd output-browser
```

### 3. Install

```
bash install.sh
```

Nothing of your own Firefox changes: Output keeps a private copy of it and a
profile of its own in `~/.local/share/output-browser-gecko`. It appears in your
app launcher as **Output Browser**.

The first time, it asks whether to make Output your default browser, so links
from other apps open in it. It asks once; uninstalling gives the default back.

### 4. Update

```
git pull
bash install.sh
```

Then quit and reopen the browser. Your tabs, sign-ins, bookmarks and
extensions are kept.

Firefox updates need nothing from you: when your system's Firefox updates,
Output takes the same version the next time it starts.

### 5. Uninstall

```
bash uninstall.sh          # keeps your profile
bash uninstall.sh --all    # removes the profile too
```

## For developers

How the pieces fit together is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md);
[docs/README.md](docs/README.md) lists every document. Run `bash verify.sh`
before an install: it checks every script parses. It needs `node` and
`python3`.

## Used in Shuffle

Shuffle installs Output Browser as its web browser and adds the desktop side
of Space follows Workspace to its Settings. The browser never needs Shuffle;
without it, those parts simply aren't there.

## Licence

GPL-2.0-or-later; see `LICENSE`. Firefox carries its own licence (MPL-2.0).
Output Browser is not made or endorsed by Mozilla.
