"""Drives the app on the CI emulator with uiautomator and saves screenshots + UI dumps."""
import re, subprocess, sys, time, os
import xml.etree.ElementTree as ET

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
PKG = "com.insania.attendance"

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

def find(pattern, last=False):
    root, _ = dump()
    if root is None: return None
    rx = re.compile(pattern, re.I)
    hit = None
    for n, c in nodes(root):
        if rx.search(n.get("text", "") or "") or rx.search(n.get("content-desc", "") or ""):
            hit = c
            if not last: return c
    return hit

def tap(pattern, wait=1.5, last=False):
    c = find(pattern, last)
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
        adb("shell", "input", "keyevent", "4"); time.sleep(1)  # BACK closes the keyboard

def back(): adb("shell", "input", "keyevent", "4"); time.sleep(2)
def digits(code):
    for d in code: tap(rf"^{d}$", 0.6)

adb("shell", "pm", "grant", PKG, "android.permission.CAMERA")
adb("shell", "am", "force-stop", PKG)
adb("shell", "am", "start", "-n", f"{PKG}/.MainActivity")
shot("01-sign-in", 8)
type_into(r"^Email or username", "demo")
type_into(r"^Password", "demo-password")
tap(r"^Sign in$", 4)
shot("02-home", 3)

# Staff phone
tap(r"My attendance", 4)
shot("03-today", 3)
tap(r"^Month$", 3, last=True); shot("04-month", 3)
tap(r"^Add time$", 3, last=True); shot("05-add-time", 3)
tap(r"^Profile$", 3, last=True); shot("06-profile", 3)
back()

# Door tablet
tap(r"Door tablet", 4)
tap(r"Got it|Start|OK", 2)
shot("07-door-idle", 4)
adb("shell", "input", "text", "D0000001"); adb("shell", "input", "keyevent", "66")
shot("08-door-no-face", 2)
time.sleep(5)
adb("shell", "input", "text", "D9999999"); adb("shell", "input", "keyevent", "66")
shot("09-door-unknown-card", 2)
time.sleep(5)
tap(r"Settings", 3)
shot("10-pin-create", 1)
digits("1234"); time.sleep(1)
digits("1234"); time.sleep(3)
shot("11-door-settings", 3)
