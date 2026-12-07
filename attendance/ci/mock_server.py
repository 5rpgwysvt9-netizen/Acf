"""Fake Muedu API for CI screenshots only. Fictional data, no real people."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

USER = {"id": 1, "name": "Demo Admin", "email": "admin@example.test", "role": "admin",
        "school_id": 1, "code": "A-001", "photo": None, "is_primary_admin": True}
STUDENTS = [
    {"student_id": 9001, "name": "Demo Student A", "code": "S-9001", "photo": None, "gender": "male",
     "section_id": 1, "section_name": "Grade 1", "rfid_uid": "D0000001", "has_parent_account": True, "parent_phone": None},
    {"student_id": 9002, "name": "Demo Student B", "code": "S-9002", "photo": None, "gender": "female",
     "section_id": 1, "section_name": "Grade 1", "rfid_uid": "D0000002", "has_parent_account": True, "parent_phone": None},
    {"student_id": 9003, "name": "Demo Student C", "code": "S-9003", "photo": None, "gender": "male",
     "section_id": 2, "section_name": "Grade 2", "rfid_uid": None, "has_parent_account": False, "parent_phone": None},
]

class H(BaseHTTPRequestHandler):
    def _send(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _handle(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n: self.rfile.read(n)
        p = self.path.split("?")[0].rstrip("/").split("/")[-1]
        print(self.command, self.path, flush=True)
        if p == "login": return self._send({"user": USER, "token": "demo-token", "message": "Login successful"}, 201)
        if p == "me": return self._send({"user": USER})
        if p == "refresh-token": return self._send({"token": "demo-token"})
        if p == "admin_gate_students": return self._send({"students": STUDENTS, "rfid_managed": True, "parent_phone_managed": True})
        if p == "admin_gate_attendance_today": return self._send({"events": [], "records": [], "date": "2026-12-07"})
        if p == "admin_gate_sms_templates": return self._send({"templates": {"in": "{name} arrived at {time}.", "out": "{name} left at {time}.", "late": "{name} arrived late at {time}."}})
        return self._send({"message": "ok"})

    do_GET = do_POST = do_PUT = do_DELETE = _handle
    def log_message(self, *a): pass

HTTPServer(("0.0.0.0", 8080), H).serve_forever()
