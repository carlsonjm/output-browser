# Testing

## Before an install

`bash verify.sh` checks that every script parses (the frame, the start page,
the organiser, the settings files, the shell scripts and the Workspace helper)
and that no public text names a person. It runs on every push.

## On a real desktop

The frame is checked by hand on a running desktop, on the real screen sizes
it ships to, with throwaway tabs, groups and Spaces: a person's own tabs and
bookmarks are never used for a test.

A visual check measures what is painted, not what the code intends: the edges
of each piece in device pixels, from a screenshot, against the rule in
[DECISIONS.md](DECISIONS.md). A behaviour check names the steps, what should
happen, and the line `run.log` should show; the frame logs each decision it
makes (a group opened, a start tab dropped, a name box left unfocused).

A change is done when every check it names passes on the desktop, not when
the code looks right.

## Never

- Move windows with window-manager scripts during a test: it can crash the
  window manager.
- Touch `~/.local/share/output-browser`, an earlier engine's data.
