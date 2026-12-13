"""Fake Insania API for CI screenshots only. Fictional people and data."""
import json
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

TODAY = date.today()
def now_iso(): return datetime.now(timezone(timedelta(hours=8))).replace(microsecond=0).isoformat()
USER = {"id": 9, "name": "Demo Staff", "email": "staff@example.test", "username": "demo", "role": "staff",
        "department": "Office", "active": True, "must_change_password": False,
        "permissions": ["attendance.clock", "attendance.kiosk"]}
EMP = {"id": 4, "employee_no": "S-004", "name_en": "Demo Staff", "name_ar": "موظف تجريبي", "position": "Social Worker",
       "department": "Office", "status": "active", "has_face": True, "linked": True, "shift_start": "08:00", "shift_end": "17:00"}

def day(d):
    base = {"date": d.isoformat(), "weekday": d.isoweekday(), "workday": d.isoweekday() < 6, "holiday": None, "leave": None,
            "clock_in": None, "clock_out": None, "late": 0, "early": 0, "overtime": 0, "worked": 0, "record_id": None,
            "in_photo": False, "out_photo": False, "note": None, "no_clock_out": False}
    if d.isoweekday() >= 6:
        return {**base, "status": "rest"}
    if d > TODAY:
        return {**base, "status": "upcoming"}
    late = 7 if d.day % 5 == 0 else 0
    if d == TODAY:
        return {**base, "status": "late" if late else "present", "clock_in": "08:07" if late else "07:52", "late": late, "record_id": 100 + d.day}
    return {**base, "status": "late" if late else "present", "clock_in": "08:07" if late else "07:55",
            "clock_out": "17:05", "late": late, "worked": 480, "record_id": 100 + d.day, "in_photo": True}

def month_obj():
    first = TODAY.replace(day=1)
    days, d = [], first
    while d.month == first.month:
        days.append(day(d)); d += timedelta(days=1)
    present = sum(1 for x in days if x["status"] in ("present", "late"))
    return {"month": first.strftime("%Y-%m"), "days": days, "working_days": sum(1 for x in days if x["workday"]),
            "totals": {"present": present, "late_days": sum(1 for x in days if x["status"] == "late"), "late_minutes": 28,
                       "early_minutes": 0, "overtime_minutes": 40, "absent": 0, "leave_paid": 0, "leave_unpaid": 0,
                       "excused": 0, "worked_minutes": present * 480, "no_clock_out": 0}}

ROSTER = {"employees": [
    {"id": 1, "employee_no": "S-001", "name_en": "Aisha Demo", "name_ar": "عائشة", "department": "Office", "position": "Social Worker",
     "card": "D0000001", "face": False, "shift_start": "08:00", "shift_end": "17:00", "grace_minutes": 0, "work_days": [1, 2, 3, 4, 5], "reference_photo": None},
    {"id": 2, "employee_no": "S-002", "name_en": "Omar Demo", "name_ar": "عمر", "department": "Finance", "position": "Accountant",
     "card": None, "face": False, "shift_start": "08:00", "shift_end": "17:00", "grace_minutes": 5, "work_days": [1, 2, 3, 4, 5], "reference_photo": None},
    {"id": 3, "employee_no": "S-003", "name_en": "Layla Demo", "name_ar": "ليلى", "department": "HR", "position": "Coordinator",
     "card": "D0000003", "face": True, "shift_start": "08:00", "shift_end": "17:00", "grace_minutes": 0, "work_days": [1, 2, 3, 4, 5], "reference_photo": "p1"},
], "server_time": None, "timezone": "Asia/Manila",
   "settings": {"cutoff_time": "08:30", "notify_hr": True, "closed_today": False},
   "today": {"date": TODAY.isoformat(), "holiday": None, "holiday_ar": None, "clocked": []}}

class H(BaseHTTPRequestHandler):
    def _send(self, data, code=200):
        body = json.dumps({"success": True, "data": data}).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n: self.rfile.read(n)
        path = self.path.split("?")[0].rstrip("/")
        print(self.command, self.path, flush=True)
        if path.endswith("/login"): return self._send({"token": "demo-token", "user": USER}, 200)
        if path.endswith("/me") and "attendance" not in path: return self._send({"user": USER})
        if path.endswith("attendance/me"):
            return self._send({"employee": EMP, "today": day(TODAY), "month": month_obj(), "now": TODAY.isoformat() + "T09:00:00+08:00",
                               "timezone": "Asia/Manila", "require_photo": True, "manage": False})
        if path.endswith("attendance/records"): return self._send({"employee": EMP, "month": month_obj()})
        if path.endswith("attendance/requests") and self.command == "GET":
            return self._send({"requests": [{"id": 1, "date": (TODAY - timedelta(days=2)).isoformat(), "clock_in": "08:05", "clock_out": "17:10", "note": "Forgot to clock in", "status": "pending"},
                                            {"id": 2, "date": (TODAY - timedelta(days=6)).isoformat(), "clock_in": "08:00", "clock_out": None, "note": None, "status": "approved"}]})
        if path.endswith("kiosk/roster"): return self._send({**ROSTER, "server_time": now_iso()})
        if path.endswith("kiosk/heartbeat"): return self._send({"server_time": now_iso(), "settings": ROSTER["settings"]})
        return self._send({"message": "ok"}, 201)

    do_GET = do_POST = do_PUT = do_DELETE = _handle
    def log_message(self, *a): pass

HTTPServer(("0.0.0.0", 8080), H).serve_forever()
