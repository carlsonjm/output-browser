#!/usr/bin/env bash
# Checks the browser's files before an install: every script parses, the
# shell scripts parse, the start page's script parses, and no public text
# names a person.
set -euo pipefail
cd "$(dirname "$0")"
fail=0
for f in profile/chrome/*.js profile/chrome/*.mjs profile/user.js autoconfig/config-prefs.js; do
  node --check "$f" || { echo "FAIL: $f"; fail=1; }
done
# config.js: Firefox skips its first line.
tail -n +2 autoconfig/config.js > /tmp/ob-config-check.js && node --check /tmp/ob-config-check.js || { echo "FAIL: autoconfig/config.js"; fail=1; }
# The start page's inline scripts.
python3 - <<'PY' || fail=1
import re, subprocess, sys, tempfile
bad = 0
for page in ("start.html", "saved.html"):
  html = open("profile/chrome/" + page, encoding="utf-8").read()
  for i, js in enumerate(re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, re.S)):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as t:
        t.write(js)
    if subprocess.run(["node", "--check", t.name]).returncode:
        print("FAIL:", page, "script", i); bad = 1
sys.exit(bad)
PY
for f in install.sh uninstall.sh verify.sh gecko/install.sh; do bash -n "$f" || { echo "FAIL: $f"; fail=1; }; done
python3 -c "import ast,sys; ast.parse(open(sys.argv[1]).read())" helper/workspace-helper.py || { echo "FAIL: helper/workspace-helper.py"; fail=1; }
# Public text: no attribution to a person by name or initial.
if git grep -nE "\bJ's\b|\bJ (said|asked|approved|wants|picked)\b" -- . ':!verify.sh' >/dev/null; then
  git grep -nE "\bJ's\b|\bJ (said|asked|approved|wants|picked)\b" -- . ':!verify.sh'; echo "FAIL: public text names a person"; fail=1
fi
[ "$fail" = 0 ] && echo "verify: all checks passed"
exit $fail
