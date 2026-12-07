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
shot("01-loading", 1)
shot("02-sign-in", 10)
type_into(r"^Email", "admin@example.test")
type_into(r"^Password", "demo-password")
tap(r"^Sign in$", 3)
shot("03-syncing", 0.5)
shot("04-sync-result", 4)
tap(r"Open the gate", 4)
shot("05-gate-home", 3)

def back(): adb("shell", "input", "keyevent", "4"); time.sleep(2)
def digits(code):
    for d in code: tap(rf"^{d}$", 0.6)

tap(r"^Admin$", 3)
shot("06-pin-create", 1)
digits("1234"); time.sleep(1.5)
shot("07-pin-confirm", 1)
digits("1234"); time.sleep(3)
shot("08-admin-home", 2)

tap(r"^Schedule$", 3); shot("09-schedule", 2)
tap(r"^Save$", 3); shot("10-after-save", 2)
for pat, name in [("^Messages$", "11-messages"), ("^Faces$", "12-faces"), ("^Sync$", "13-sync"),
                  ("^Audit$", "14-audit"), ("^Students$", "15-students"), ("^Register$", "16-register")]:
    if tap(pat, 4):
        shot(name, 3)
        back()
back()
shot("17-gate-home-ready", 3)
tap(r"Coming In", 3)
shot("18-tap-card", 2)
adb("shell", "input", "text", "D0000001"); adb("shell", "input", "keyevent", "66")
shot("19-face-step", 4)
shot("20-face-result", 36)
