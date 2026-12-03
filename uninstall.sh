#!/usr/bin/env bash
# Removes Output Browser: its launcher, its command, its icons and its private
# copy of Firefox. The profile (sign-ins, bookmarks, history, extensions) is
# kept unless --all is given.
#   bash uninstall.sh [--all] [folder]   (default ~/.local/share/output-browser-gecko)
set -euo pipefail
ALL=0
[ "${1:-}" = "--all" ] && { ALL=1; shift; }
DATA=${XDG_DATA_HOME:-$HOME/.local/share}
DEST=${1:-$DATA/output-browser-gecko}
if pgrep -f "$DEST/firefox/" >/dev/null 2>&1; then
  echo "Stopped: Output Browser is running. Quit it fully, then run this again."
  exit 1
fi
rm -f "$DATA/applications/output-browser-gecko.desktop" "$HOME/.local/bin/output-browser-gecko"
find "$DATA/icons/hicolor" -name 'co.goodinput.output*' -delete 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -f -t "$DATA/icons/hicolor" >/dev/null 2>&1 || true
rm -rf "$DEST/firefox" "$DEST/run.sh" "$DEST/workspace-helper.py" "$DEST/output-browser-gecko.desktop"
if [ "$ALL" = 1 ]; then
  rm -rf "$DEST"
  echo "Removed Output Browser and its profile."
else
  echo "Removed Output Browser. Your profile is kept in $DEST/profile; run with --all to remove it too."
fi
command -v update-desktop-database >/dev/null && update-desktop-database "$DATA/applications" >/dev/null 2>&1 || true
for k in kbuildsycoca6 kbuildsycoca5; do command -v $k >/dev/null && { $k >/dev/null 2>&1 || true; break; }; done
