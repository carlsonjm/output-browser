# Output Browser on Firefox (test)

The approved design built on Firefox (Gecko) instead of CEF, to compare the
two. Nothing is compiled: a private copy of the installed Firefox loads our
frame from its own profile.

- `profile/chrome/output.uc.js` arranges Firefox's own parts into our row:
  back, forward, reload, the address with extensions at its end, the star,
  the tab button with its count, the menu and the window buttons. The tab
  strip folds down under the row from the tab button.
- `profile/chrome/userChrome.css` is the look: Box in a box, the colours and
  sizes of the mock-up.
- `profile/chrome/start.html` is the start page and every new tab: the
  bookmark organiser. The bookmarks bar on top, then every Space in one view.
  It works on Firefox's own bookmarks, so it syncs with the Firefox account:
  the bar is the bookmarks toolbar folder, each Space is a folder inside a
  "Spaces" folder in Other Bookmarks, and Not sorted yet is everything else.
  `organiser.js` is the browser's side of it: it reads a request the page
  puts in its own address for a moment, and writes what the page shows to
  `ob-data.js` beside it. Nothing of the browser's runs inside the page.
- `autoconfig/` is Firefox's settings file that loads `output.uc.js` into
  each window. It goes into the private copy only.

Set up and run (Linux, with Firefox installed):

    bash gecko/install.sh            # into ~/.local/share/output-browser-gecko
    ~/.local/share/output-browser-gecko/run.sh
