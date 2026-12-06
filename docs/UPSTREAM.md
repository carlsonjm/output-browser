# Upstream

## Firefox

The frame is written against the current Firefox release (161). Each new
release is checked against the frame before it is installed: Firefox can
rename or move a window part the frame restyles, and `output.uc.js` logs when
it can't find one.

Parts of Firefox the frame relies on: the tab strip and `tab-group` element,
the tab group editor, the address bar's open-results overhang
(`--urlbar-background-overhang-open`), the session store
(`window.SessionStore`), the bookmarks service, and the settings-file
mechanism (`general.config.filename`).

## Mozilla's trademarks

Output Browser uses the computer's own Firefox and never hands out a changed
copy of it. A build of Firefox shipped with Output must be unbranded or
renamed, under Mozilla's trademark policy.
