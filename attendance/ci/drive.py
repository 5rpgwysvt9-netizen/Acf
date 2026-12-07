"""Drives the app on the CI emulator with uiautomator and saves screenshots + UI dumps."""
import re, subprocess, sys, time, os
import xml.etree.ElementTree as ET

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
PKG = "com.muslimedu.attendance"

def adb(*a, **k):
    return subprocess.run(["adb", *a], capture_output=True, **k)

def dump():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    xml = adb("exec-out", "cat", "/sdcard/ui.xml").stdout.decode("utf-8", "ignore")
    try:
        return ET.fromstring(xml), xml
    except ET.ParseError:
        return None, xml

def nodes(root):
    for n in root.iter("node"):
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", n.get("bounds", ""))
        if m:
            x1, y1, x2, y2 = map(int, m.groups())
            yield n, ((x1 + x2) // 2, (y1 + y2) // 2)

def find(pattern):
    root, _ = dump()
    if root is None: return None
    rx = re.compile(pattern, re.I)
    for n, c in nodes(root):
        if rx.search(n.get("text", "") or "") or rx.search(n.get("content-desc", "") or ""):
            return c
    return None

def tap(pattern, wait=1.5):
    c = find(pattern)
    print("tap", pattern, c, flush=True)
    if c: adb("shell", "input", "tap", str(c[0]), str(c[1])); time.sleep(wait)
    return c is not None

def shot(name, wait=2.5):
    time.sleep(wait)
    open(f"{OUT}/{name}.png", "wb").write(adb("exec-out", "screencap", "-p").stdout)
    _, xml = dump()
    open(f"{OUT}/{name}.xml", "w").write(xml)
    print("shot", name, flush=True)

def type_into(pattern, text):
    if tap(pattern, 1):
        adb("shell", "input", "text", text); time.sleep(0.7)
        adb("shell", "input", "keyevent", "111")  # hide keyboard

adb("shell", "pm", "grant", PKG, "android.permission.CAMERA")
adb("shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS")
adb("shell", "am", "force-stop", PKG)
adb("shell", "am", "start", "-n", f"{PKG}/.MainActivity")
shot("01-sign-in", 12)
type_into(r"Admin email", "admin@example.test")
type_into(r"^Password", "demo-password")
shot("02-sign-in-filled", 1)
tap(r"^Sign in$", 4)
shot("03-after-sign-in", 5)
tap(r"Open the gate", 5)
shot("04-gate-dashboard", 4)
# Walk every visible bottom-bar / button label once, shooting each screen.
seen = set()
def labels():
    root, _ = dump()
    out = []
    if root is None: return out
    for n, c in nodes(root):
        t = (n.get("text") or n.get("content-desc") or "").strip()
        if t and n.get("clickable") == "true" and t not in seen and len(t) < 30:
            out.append(t)
    return out
i = 5
for t in labels()[:8]:
    seen.add(t)
    if tap("^" + re.escape(t) + "$", 3):
        shot(f"{i:02d}-" + re.sub(r"\W+", "-", t.lower()).strip("-"), 2)
        i += 1
        adb("shell", "input", "keyevent", "4")
        time.sleep(2)
