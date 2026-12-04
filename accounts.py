"""KeyTrail accounts, Google sign-in, and comparable 30-second scores."""

from base64 import urlsafe_b64encode
from dataclasses import dataclass, field
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
import re
import secrets
from time import time
from unicodedata import normalize
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from storage import LocalDatabase

ROUND_SECONDS = 30
ROUND_WINDOW = 75
FLOW_SECONDS = 600
SESSION_SECONDS = 7 * 24 * 60 * 60
HANDLE = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]{2,19}", re.ASCII)
TOKEN = re.compile(r"[A-Za-z0-9_-]{43}", re.ASCII)
WORDS = """about after again along apple around away back balance beach before begin below better
    blue board book bright bring brush build calm carry change clean close cloud cold color come
    could cover craft create dance dark day detail door down draw dream drive each early earth easy
    edge end even every face feel field find fine fire first floor flower follow form fresh friend
    front full game glass go gold good great green ground grow hand happy hard have hear heart help
    here high hill home hope house idea inside just keep kind know land large last late lead learn
    leave left light like line list little live long look make many mark mean meet might mind more
    most move much music near need next night north note now off often old open order other over
    page paper part path place plant play point press quick quiet raise reach read ready real rest
    right road room round route rule run safe same save scene sea second seed seem send shape short
    show side small soft some song soon sound south stand start stay step still stone story street
    take team tell than then there thing think time today tone touch town track trail tree true turn
    under until use value view voice wait walk want warm water way week well west what where while
    white whole wind with wood word work world write year young""".split()

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    google_subject TEXT NOT NULL UNIQUE,
    handle TEXT COLLATE NOCASE UNIQUE
);
CREATE TABLE IF NOT EXISTS feedback_owner (
    singleton INTEGER PRIMARY KEY DEFAULT 1 CHECK (singleton = 1),
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS google_flows (
    state TEXT PRIMARY KEY,
    verifier TEXT NOT NULL,
    expires_at REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS ranked_rounds (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    prompt TEXT NOT NULL,
    started_at REAL NOT NULL,
    finished_at REAL,
    wpm_tenths INTEGER,
    accuracy_tenths INTEGER
);
CREATE INDEX IF NOT EXISTS ranked_rounds_best ON ranked_rounds
    (user_id, wpm_tenths DESC, accuracy_tenths DESC, finished_at, id);
"""

RANKING = """
WITH best AS (
    SELECT user_id, wpm_tenths, accuracy_tenths, finished_at,
           ROW_NUMBER() OVER (
               PARTITION BY user_id ORDER BY wpm_tenths DESC, accuracy_tenths DESC, finished_at, id
           ) AS attempt_order
    FROM ranked_rounds WHERE finished_at IS NOT NULL
), ranked AS (
    SELECT users.id AS user_id, users.handle, wpm_tenths, accuracy_tenths, finished_at,
           ROW_NUMBER() OVER (ORDER BY wpm_tenths DESC, accuracy_tenths DESC, finished_at, users.id) AS rank
    FROM best JOIN users ON users.id = best.user_id
    WHERE attempt_order = 1 AND users.handle IS NOT NULL
)
"""


class AccountError(Exception):
    def __init__(self, status, message):
        self.status = status
        super().__init__(message)


@dataclass(frozen=True)
class GoogleSignIn:
    origin: str
    client_id: str = ""
    secret: str = field(default="", repr=False)

    @classmethod
    def from_env(cls, default_origin):
        return cls(
            (os.environ.get("KEYTRAIL_PUBLIC_ORIGIN") or default_origin).strip().rstrip("/"),
            os.environ.get("GOOGLE_CLIENT_ID", "").strip(),
            os.environ.get("GOOGLE_CLIENT_SECRET", "").strip(),
        )

    def __post_init__(self):
        url = urlsplit(self.origin)
        if (not url.hostname or url.username is not None or url.path or url.query or url.fragment
                or (url.scheme != "https" and not (
                    url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"}
                ))):
            raise ValueError("KEYTRAIL_PUBLIC_ORIGIN must be an HTTPS origin or a local HTTP origin.")

    @property
    def enabled(self):
        return bool(self.client_id and self.secret)

    @property
    def redirect_uri(self):
        return self.origin + "/api/auth/google/callback"

    def authorization_url(self, state, verifier):
        challenge = urlsafe_b64encode(sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode()
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode({
            "client_id": self.client_id,
            "redirect_uri": self.redirect_uri,
            "response_type": "code",
            "scope": "openid profile",
            "state": state,
            "code_challenge": challenge,
            "code_challenge_method": "S256",
        })

    def identity(self, code, verifier):
        token_request = Request("https://oauth2.googleapis.com/token", urlencode({
            "code": code,
            "code_verifier": verifier,
            "client_id": self.client_id,
            "client_secret": self.secret,
            "redirect_uri": self.redirect_uri,
            "grant_type": "authorization_code",
        }).encode(), {"Content-Type": "application/x-www-form-urlencoded"})
        with urlopen(token_request, timeout=8) as response:
            access_token = json.load(response)["access_token"]
        # Google’s subject identifies the account. Use the profile name only to suggest a handle.
        user_request = Request("https://openidconnect.googleapis.com/v1/userinfo", headers={
            "Authorization": "Bearer " + access_token,
        })
        with urlopen(user_request, timeout=8) as response:
            profile = json.load(response)
        subject = profile["sub"]
        if not isinstance(subject, str) or not 1 <= len(subject) <= 255:
            raise ValueError("Invalid Google subject")
        for claim in ("given_name", "name"):
            name = profile.get(claim)
            if isinstance(name, str) and name.strip():
                return subject, name.split()[0]
        return subject, ""


def public_score(row, *, prefix=""):
    return {
        "wpm": row[prefix + "wpm_tenths"] / 10,
        "accuracy": row[prefix + "accuracy_tenths"] / 10,
        "finishedAt": datetime.fromtimestamp(row[prefix + "finished_at"], timezone.utc).isoformat(),
    }


def score_prompt(prompt, keys):
    if not isinstance(keys, str) or not 1 <= len(keys) <= 1600:
        raise AccountError(422, "Type part of the prompt before submitting a ranked score.")
    typed = []
    correct_entries = entries = 0
    for key in keys:
        if key == "\b" and typed:
            typed.pop()
        elif not 32 <= ord(key) <= 126 or len(typed) == len(prompt):
            raise AccountError(422, "This round contained an unsupported typing action.")
        else:
            correct_entries += key == prompt[len(typed)]
            entries += 1
            typed.append(key)
    correct = sum(a == b for a, b in zip(typed, prompt))
    if not correct or correct > 750:
        raise AccountError(422, "This round did not qualify for the leaderboard.")
    return correct * 4, (correct_entries * 2000 + entries) // (2 * entries)


class Accounts:
    def __init__(self, database):
        self.database = database
        if isinstance(database, LocalDatabase):
            with database.connection() as db:
                db.executescript(SCHEMA)

    def connection(self, **options):
        return self.database.connection(**options)

    def new_google_flow(self):
        state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
        now = time()
        with self.connection() as db:
            db.execute("DELETE FROM google_flows WHERE expires_at <= ?", (now,))
            db.execute("INSERT INTO google_flows VALUES (?, ?, ?)", (state, verifier, now + FLOW_SECONDS))
        return state, verifier

    def consume_google_flow(self, state):
        with self.connection() as db:
            row = db.execute(
                "DELETE FROM google_flows WHERE state = ? AND expires_at > ? RETURNING verifier", (state, time())
            ).fetchone()
        return row["verifier"] if row else None

    def sign_in(self, google_subject, previous_token="", *, profile_name=""):
        token = secrets.token_urlsafe(32)
        now = time()
        with self.connection(lock_writes=True) as db:
            db.execute("INSERT INTO users (google_subject) VALUES (?) ON CONFLICT DO NOTHING", (google_subject,))
            user = db.execute(
                "SELECT id, handle FROM users WHERE google_subject = ?" + self.database.lock_row, (google_subject,)
            ).fetchone()
            if user["handle"] is None:
                self.assign_handle(db, user["id"], profile_name)
            db.execute("DELETE FROM sessions WHERE expires_at <= ? OR token_hash = ?", (now, self.token_hash(previous_token)))
            db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (self.token_hash(token), user["id"], now + SESSION_SECONDS))
        return token

    def assign_handle(self, db, user_id, profile_name):
        ascii_name = normalize("NFKD", profile_name).encode("ascii", "ignore").decode("ascii")
        base = re.sub(r"[^A-Za-z0-9]+", "-", ascii_name).strip("-")[:20].rstrip("-")
        fallback = base[:13].rstrip("-") or "Player"
        for attempt in range(8):
            handle = base
            if attempt or not HANDLE.fullmatch(handle):
                handle = f"{fallback}-{secrets.token_hex(3)}"
            # A concurrent registration can claim the same name. Let the unique index decide.
            db.execute("SAVEPOINT automatic_handle")
            try:
                db.execute("UPDATE users SET handle = ? WHERE id = ?", (handle, user_id))
            except self.database.unique_error:
                db.execute("ROLLBACK TO SAVEPOINT automatic_handle")
                db.execute("RELEASE SAVEPOINT automatic_handle")
            else:
                db.execute("RELEASE SAVEPOINT automatic_handle")
                return
        raise AccountError(503, "Could not assign a leaderboard handle. Please try signing in again.")

    @staticmethod
    def token_hash(token):
        return sha256(token.encode()).hexdigest()

    def session_user(self, token):
        if not TOKEN.fullmatch(token):
            return None
        with self.connection() as db:
            return db.execute("""
                SELECT users.id, users.handle FROM sessions JOIN users ON users.id = sessions.user_id
                WHERE token_hash = ? AND expires_at > ?
            """, (self.token_hash(token), time())).fetchone()

    def sign_out(self, token):
        if TOKEN.fullmatch(token):
            with self.connection() as db:
                db.execute("DELETE FROM sessions WHERE token_hash = ?", (self.token_hash(token),))

    def change_handle(self, user_id, handle):
        if not isinstance(handle, str) or not HANDLE.fullmatch(handle.strip()):
            raise AccountError(400, "Use 3–20 letters, numbers, underscores or hyphens for your handle.")
        try:
            with self.connection() as db:
                db.execute("UPDATE users SET handle = ? WHERE id = ?", (handle.strip(), user_id))
        except self.database.unique_error as error:
            raise AccountError(409, "That handle is already taken.") from error

    def new_round(self, user):
        if not user["handle"]:
            raise AccountError(409, "Set a public handle in your portal before starting a ranked test.")
        round_id = secrets.token_urlsafe(24)
        prompt = " ".join(secrets.choice(WORDS) for _ in range(200))
        with self.connection(lock_writes=True) as db:
            db.execute("SELECT id FROM users WHERE id = ?" + self.database.lock_row, (user["id"],)).fetchone()
            now = time()
            db.execute("DELETE FROM ranked_rounds WHERE finished_at IS NULL AND started_at < ?", (now - ROUND_WINDOW,))
            recent = db.execute("SELECT 1 FROM ranked_rounds WHERE user_id = ? AND started_at > ?", (user["id"], now - 2)).fetchone()
            if recent:
                raise AccountError(429, "Wait a moment before starting another round.")
            db.execute("INSERT INTO ranked_rounds (id, user_id, prompt, started_at) VALUES (?, ?, ?, ?)",
                       (round_id, user["id"], prompt, now))
        return {"id": round_id, "prompt": prompt, "seconds": ROUND_SECONDS}

    def finish_round(self, user_id, round_id, keys):
        if not isinstance(round_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{32}", round_id):
            raise AccountError(400, "Invalid ranked round.")
        with self.connection(lock_writes=True) as db:
            row = db.execute(
                "SELECT * FROM ranked_rounds WHERE id = ? AND user_id = ?" + self.database.lock_row,
                (round_id, user_id),
            ).fetchone()
            if not row:
                raise AccountError(404, "This ranked round is unavailable. Start a new test.")
            if row["finished_at"] is not None:
                return public_score(row)
            now = time()
            elapsed = now - row["started_at"]
            if elapsed < ROUND_SECONDS:
                raise AccountError(409, "Wait until the 30-second timer finishes.")
            if elapsed > ROUND_WINDOW:
                raise AccountError(410, "This round has expired. Start a new test.")
            wpm, accuracy = score_prompt(row["prompt"], keys)
            updated = db.execute("""
                UPDATE ranked_rounds SET finished_at = ?, wpm_tenths = ?, accuracy_tenths = ?, prompt = ''
                WHERE id = ? RETURNING finished_at, wpm_tenths, accuracy_tenths
            """, (now, wpm, accuracy, round_id)).fetchone()
            return public_score(updated)

    def ranking(self):
        with self.connection() as db:
            rows = db.execute(RANKING + "SELECT *, COUNT(*) OVER () AS total FROM ranked ORDER BY rank LIMIT 50").fetchall()
        return {
            "entries": [{**public_score(row), "rank": row["rank"], "handle": row["handle"]} for row in rows],
            "total": rows[0]["total"] if rows else 0,
            "seconds": ROUND_SECONDS,
        }

    def dashboard(self, token):
        if not TOKEN.fullmatch(token):
            return None
        with self.connection() as db:
            rows = db.execute(RANKING + """,
                signed_in AS (
                    SELECT users.id, users.handle,
                           EXISTS (SELECT 1 FROM feedback_owner WHERE user_id = users.id) AS feedback_owner
                    FROM sessions JOIN users ON users.id = sessions.user_id
                    WHERE token_hash = ? AND expires_at > ?
                ), recent AS (
                    SELECT ranked_rounds.id, wpm_tenths, accuracy_tenths, finished_at, COUNT(*) OVER () AS total
                    FROM ranked_rounds JOIN signed_in ON signed_in.id = ranked_rounds.user_id
                    WHERE finished_at IS NOT NULL ORDER BY finished_at DESC, ranked_rounds.id DESC LIMIT 5
                )
                SELECT signed_in.handle, signed_in.feedback_owner, ranked.rank AS best_rank,
                       ranked.wpm_tenths AS best_wpm_tenths, ranked.accuracy_tenths AS best_accuracy_tenths,
                       ranked.finished_at AS best_finished_at, recent.*
                FROM signed_in
                LEFT JOIN ranked ON ranked.user_id = signed_in.id
                LEFT JOIN recent ON TRUE
                ORDER BY recent.finished_at DESC, recent.id DESC
            """, (self.token_hash(token), time())).fetchall()
        if not rows:
            return None
        first = rows[0]
        dashboard = {
            "handle": first["handle"],
            "best": {**public_score(first, prefix="best_"), "rank": first["best_rank"]} if first["best_rank"] else None,
            "recent": [public_score(row) for row in rows if row["finished_at"] is not None],
            "totalRounds": first["total"] or 0,
        }
        if first["feedback_owner"]:
            dashboard["feedbackOwner"] = True
        return dashboard
