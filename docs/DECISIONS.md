# Decisions

Each entry is a choice that shapes the browser, and the reason for it.

## Firefox underneath, not Chromium

The browser first ran on the Chromium Embedded Framework (CEF). It moved to
Firefox because Firefox lets a frame rearrange its own window parts without
rebuilding the engine, keeps extensions, sync and the password manager whole,
and takes security fixes straight from Mozilla. A CEF build needed about
100 GB of disk and several hours per Chromium release. The CEF browser, its
build scripts and its build job were removed; the last commit holding them is
`c7079bb`.

## A private copy of the computer's Firefox

The install copies the system's Firefox instead of shipping one. Mozilla's
trademark rules don't allow a changed Firefox to be handed out under its name,
and copying the user's own Firefox hands nothing out. The copy follows the
system's Firefox: at each start the launcher makes it again when the system's
is newer, so Output is never more than one restart behind the system's
security fixes.

## One slim row; the tab strip folds away

The page gets the height. Tabs are one tap away under the tab button.

## No tab joins its page

Every tab, loose, grouped or pinned, floats as its own rounded piece in its
page's colour. Joined tab shapes broke at group edges and with pinned tabs.

## Groups fold to a name pill

A folded group is its name pill and how many tabs it holds; the tab you're on
stays shown. A group with no name reads "Group". The pill is the same shape
open and folded, so the thing you tap never moves. A pinned tab added to a
group unpins and joins it.

## One gap everywhere in the tab row

Every neighbour in the row, pinned tab, pill, grouped tab, loose tab, the tab
you're on, sits 6 px from the next. Each piece carries its gap after it; a
tab inside a group carries it before.

## Sound on a pin-sized tab

A pin-sized tab making sound shows its speaker in place of its icon, at the
same size. The speaker there is a sign only: a tap opens the tab, and mute is
in the tab's menu. On a full tab the speaker mutes.

## Spaces are independent; following a Workspace is a choice

A Space goes with at most one Workspace, and a Workspace with at most one
Space; giving it to another moves it. The browser switches Space only when the
Workspace changes, so a Space picked by hand stays until then. Unlinked, a
Workspace keeps whichever Space was used there last.

## The browser stands on its own

Every browsing feature works without Shuffle. Shuffle adds Cards, the media
island, Search and the Settings page, and those parts fall away cleanly
without it.

## Settings that scale

Lists of Spaces and Workspaces are rows with a searchable picker, never a row
of buttons per item, so 25 Workspaces and 25 Spaces read as easily as 4.
