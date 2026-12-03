#!/usr/bin/env python3
# Tells the browser which Workspace the desktop is on, for "Space follows
# Workspace": the desktop's Workspaces (KWin's virtual desktops) and the
# current one go to a small file the browser reads, each time they change.
#   workspace-helper.py OUT.json BROWSER_PID
# One runs at a time; it ends with the browser.
import fcntl, json, os, re, shlex, subprocess, sys, threading, time

OUT, PID = sys.argv[1], int(sys.argv[2])
NAME = "org.kde.KWin"
PATH = "/VirtualDesktopManager"
FACE = "org.kde.KWin.VirtualDesktopManager"

lock = open(OUT + ".lock", "w")
try:
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
except OSError:
    sys.exit(0)


def prop(name):
    """A property of KWin's desktops, through busctl (part of systemd)."""
    r = subprocess.run(["busctl", "--user", "--json=short", "get-property", NAME, PATH, FACE, name],
                       capture_output=True, text=True, timeout=3)
    if r.returncode == 0 and r.stdout.strip():
        return json.loads(r.stdout)["data"]
    # Older busctl: plain text, as `s "id"` or `a(uss) 2 0 "id" "name" 1 ...`.
    r = subprocess.run(["busctl", "--user", "get-property", NAME, PATH, FACE, name],
                       capture_output=True, text=True, timeout=3)
    words = shlex.split(r.stdout)
    if not words:
        raise RuntimeError("no answer")
    if words[0] == "s":
        return words[1]
    n, rest, out = int(words[1]), words[2:], []
    for i in range(n):
        out.append([int(rest[3 * i]), rest[3 * i + 1], rest[3 * i + 2]])
    return out


last = None


def write(why):
    global last
    try:
        cur, desks = prop("current"), prop("desktops")
    except Exception as e:  # KWin not answering: leave the last word standing
        print("[output-browser] workspace: KWin didn't answer (%s): %s" % (why, e), flush=True)
        return
    doc = {"current": cur, "desktops": [{"id": d[1], "name": d[2], "n": int(d[0]) + 1} for d in desks]}
    text = json.dumps(doc, ensure_ascii=False)
    if text == last:
        return
    last = text
    tmp = OUT + ".tmp"
    with open(tmp, "w") as f:
        f.write(text)
    os.replace(tmp, OUT)


def watchdog(mon):
    while True:
        time.sleep(5)
        try:
            os.kill(PID, 0)
        except OSError:
            mon.terminate()
            os._exit(0)


write("start")
mon = subprocess.Popen(["dbus-monitor", "--session", "type='signal',interface='%s'" % FACE],
                       stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
threading.Thread(target=watchdog, args=(mon,), daemon=True).start()
for line in mon.stdout:
    if re.search(r"member=(currentChanged|desktopCreated|desktopRemoved|desktopDataChanged|countChanged)", line):
        write("changed")
