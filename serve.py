"""Serve KeyTrail and collect visitor feedback in a private SQLite database."""

import argparse
from collections import deque
from contextlib import closing
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import re
import sqlite3
from threading import Lock
from time import monotonic

from accounts import Accounts, GoogleSignIn
from keytrail_api import CALLBACK, KeyTrailAPI, redirect
from storage import LocalDatabase


ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "dist"
DEFAULT_DB = ROOT / "var" / "feedback.sqlite3"
SCHEMA = """
CREATE TABLE IF NOT EXISTS feedback (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    topic TEXT NOT NULL CHECK (topic IN ('worked', 'different', 'improve', 'other')),
    comparison TEXT NOT NULL CHECK (length(comparison) <= 80),
    message TEXT NOT NULL CHECK (length(message) BETWEEN 3 AND 1200)
)
"""


def prepare_database(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("BEGIN IMMEDIATE")
        db.execute(SCHEMA)
        existing = {column[1] for column in db.execute("PRAGMA table_info(feedback)")}
        for name, definition in (
            ("publish_consent", "INTEGER NOT NULL DEFAULT 0 CHECK (publish_consent IN (0, 1))"),
            ("reviewed_at", "TEXT"),
            ("published_at", "TEXT CHECK (published_at IS NULL OR (publish_consent = TRUE AND reviewed_at IS NOT NULL))"),
            ("deleted_at", "TEXT CHECK (deleted_at IS NULL OR published_at IS NULL)"),
        ):
            if name not in existing:
                db.execute(f"ALTER TABLE feedback ADD COLUMN {name} {definition}")


def why_page(page):
    # Render the shared Why view as a readable document before the app router loads.
    page = page.replace("<title>KeyTrail — Typing Studio</title>",
                        "<title>Why KeyTrail — Typing Practice That Targets Your Mistakes</title>", 1)
    page = re.sub(r'<meta name="description" content="[^"]*">',
                  '<meta name="description" content="Compare KeyTrail with other typing studios and see how a missed key becomes a focused drill and a next-day typing check.">',
                  page, count=1)
    page = page.replace('id="home-view" aria-labelledby="home-title">',
                        'id="home-view" aria-labelledby="home-title" hidden>', 1)
    page = page.replace('aria-labelledby="why-title" hidden>', 'aria-labelledby="why-title">', 1)
    return page


class FeedbackServer(ThreadingHTTPServer):
    def __init__(self, address, database, google=None):
        self.database = database
        self.recent = {}
        self.recent_lock = Lock()
        self.accounts = Accounts(LocalDatabase(database))
        super().__init__(address, KeyTrailHandler)
        self.google = google or GoogleSignIn(f"http://127.0.0.1:{self.server_port}")

    def allow_submission(self, client):
        cutoff = monotonic() - 600
        with self.recent_lock:
            for address, times in list(self.recent.items()):
                while times and times[0] <= cutoff:
                    times.popleft()
                if not times:
                    del self.recent[address]
            times = self.recent.setdefault(client, deque())
            if len(times) >= 20:
                return False
            times.append(monotonic())
            return True


class KeyTrailHandler(SimpleHTTPRequestHandler):
    server_version = "KeyTrail"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(PUBLIC), **kwargs)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(HTTPStatus.NOT_FOUND)
        return None

    def send_head(self):
        path = self.path.partition("?")[0]
        if path == "/why-keytrail/":
            self.write_reply(redirect("/why-keytrail", status=HTTPStatus.PERMANENT_REDIRECT))
            return None
        if path != "/why-keytrail":
            return super().send_head()
        try:
            page = (PUBLIC / "index.html").read_text(encoding="utf-8")
        except OSError:
            self.send_error(HTTPStatus.NOT_FOUND)
            return None
        content = why_page(page).encode("utf-8")
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        return BytesIO(content)

    def do_GET(self):
        path = self.path.partition("?")[0]
        if path.rstrip("/") in {"/account", "/leaderboard"}:
            self.write_reply(redirect("/#" + path.strip("/"), status=HTTPStatus.FOUND))
            return
        if path.startswith("/api/"):
            self.api_request()
            return
        super().do_GET()

    def do_POST(self):
        self.api_request()

    def api_request(self):
        path, _, query = self.path.partition("?")
        self.connection.settimeout(15)
        api = KeyTrailAPI(
            self.server.accounts, self.server.google, self.headers, self.rfile.read,
            lambda: self.server.allow_submission(self.client_address[0]),
        )
        self.write_reply(api.dispatch(self.command, path, query))

    def write_reply(self, response):
        self.send_response(response.status)
        for name, value in response.headers:
            self.send_header(name, value)
        self.send_header("Content-Length", str(len(response.body)))
        self.end_headers()
        self.wfile.write(response.body)

    def log_request(self, code="-", size="-"):
        if self.path.partition("?")[0] == CALLBACK:
            self.log_message('"GET %s" %s %s', CALLBACK, str(code), str(size))
        else:
            super().log_request(code, size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=4173)
    parser.add_argument("--database", type=Path, default=DEFAULT_DB)
    parser.add_argument("--export-feedback", action="store_true", help="Print feedback as JSON lines and exit.")
    args = parser.parse_args()
    database = args.database.resolve()
    if database.is_relative_to(PUBLIC.resolve()):
        parser.error("The feedback database must be outside the public dist directory.")
    prepare_database(database)
    if args.export_feedback:
        with closing(sqlite3.connect(database)) as db:
            db.row_factory = sqlite3.Row
            for row in db.execute("SELECT * FROM feedback ORDER BY created_at, id"):
                print(json.dumps(dict(row), ensure_ascii=True))
        return
    with FeedbackServer((args.bind, args.port), database) as server:
        try:
            server.google = GoogleSignIn.from_env(server.google.origin)
        except ValueError as error:
            parser.error(str(error))
        print(f"KeyTrail is available at http://{args.bind}:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
