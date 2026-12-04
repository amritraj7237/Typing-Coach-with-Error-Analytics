"""Same-origin API shared by the local HTTP server and the Vercel app."""

from dataclasses import dataclass
from datetime import datetime, timezone
from hashlib import sha256
from hmac import compare_digest
from http.cookies import CookieError, SimpleCookie
import json
import logging
from time import time
from urllib.parse import parse_qs, urlsplit
from uuid import UUID

from accounts import AccountError, FLOW_SECONDS, SESSION_SECONDS, TOKEN
from feedback_inbox import (
    INBOX_PAGE_SIZE, TOPICS, inbox_csv, inbox_rows, is_feedback_owner, moderate_feedback, published_feedback,
)


MAX_BODY = 8192
SESSION_COOKIE = "keytrail_session"
FLOW_COOKIE = "keytrail_google_flow"
CALLBACK = "/api/auth/google/callback"


def validate_feedback(payload):
    key = payload.get("id")
    rating = payload.get("rating")
    topic = payload.get("topic")
    comparison = payload.get("comparison", "")
    message = payload.get("message")
    publish_consent = payload.get("publishConsent", False)
    if not all(isinstance(field, str) for field in (key, topic, comparison, message)):
        raise ValueError
    if (str(UUID(key)) != key or type(rating) is not int or not 1 <= rating <= 5
            or topic not in TOPICS or type(publish_consent) is not bool):
        raise ValueError
    comparison, message = comparison.strip(), message.strip()
    if len(comparison) > 80 or not 3 <= len(message) <= 1200 or "\0" in comparison or "\0" in message:
        raise ValueError
    comparison.encode("utf-8")
    message.encode("utf-8")
    return key, rating, topic, comparison, message, publish_consent


def record_feedback(database, entry):
    key, *fields = entry
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with database.connection() as db:
        db.execute(
            """INSERT INTO feedback (id, created_at, rating, topic, comparison, message, publish_consent)
            VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING""",
            (key, stamp, *fields),
        )
        saved = db.execute("""SELECT rating, topic, comparison, message, publish_consent
            FROM feedback WHERE id = ?""", (key,)).fetchone()
    return all(saved[field] == value for field, value in zip(saved.keys(), fields))


def allow_hosted_feedback(database, client):
    client_hash = sha256(client.encode()).hexdigest()
    now = int(time())
    with database.connection() as db:
        db.execute("DELETE FROM feedback_limits WHERE expires_at <= ?", (now,))
        row = db.execute("""
            INSERT INTO feedback_limits (client_hash, expires_at, attempts)
            VALUES (?, ?, 1)
            ON CONFLICT (client_hash) DO UPDATE SET attempts = feedback_limits.attempts + 1
            WHERE feedback_limits.attempts < 20
            RETURNING attempts
        """, (client_hash, now + 600)).fetchone()
    return row is not None


@dataclass
class Reply:
    status: int
    body: bytes
    headers: list


def json_reply(status, data, cookies=()):
    return Reply(status, json.dumps(data, ensure_ascii=False).encode("utf-8"), [
        ("Content-Type", "application/json; charset=utf-8"),
        ("Cache-Control", "no-store"),
        *(("Set-Cookie", cookie) for cookie in cookies),
    ])


def redirect(location, cookies=(), status=303):
    return Reply(status, b"", [
        ("Location", location),
        ("Cache-Control", "no-store"),
        ("Referrer-Policy", "no-referrer"),
        *(("Set-Cookie", cookie) for cookie in cookies),
    ])


class KeyTrailAPI:
    def __init__(self, accounts, google, headers, read_body, allow_feedback):
        self.accounts = accounts
        self.database = accounts.database
        self.google = google
        self.headers = headers
        self.read_body = read_body
        self.allow_feedback = allow_feedback

    def dispatch(self, method, path, query):
        try:
            if (method, path) == ("GET", "/api/health"):
                with self.database.connection() as db:
                    db.execute("SELECT 1 FROM users LIMIT 1")
                return json_reply(200, {"status": "ok"})
            if path == "/api/leaderboard" and method == "GET":
                return json_reply(200, self.accounts.ranking())
            if path == "/api/account" and method == "GET":
                return self.account_summary()
            if path == "/api/feedback/published" and method == "GET":
                return json_reply(200, published_feedback(self.database, parse_qs(query)))
            if path in {"/api/feedback/inbox", "/api/feedback/inbox.csv"} and method == "GET":
                return self.feedback_inbox(parse_qs(query), export=path.endswith(".csv"))
            if path == "/api/auth/google" and method == "GET":
                return self.google_start()
            if path == CALLBACK and method == "GET":
                return self.google_callback(parse_qs(query))

            posts = {
                "/api/feedback": self.feedback,
                "/api/feedback/inbox/moderate": self.feedback_moderation,
                "/api/auth/logout": self.logout,
                "/api/account/profile": self.update_profile,
                "/api/ranked/start": self.start_ranked,
                "/api/ranked/finish": self.finish_ranked,
            }
            if method == "POST" and path in posts:
                origin = self.headers.get("Origin", "")
                if path == "/api/feedback":
                    try:
                        parsed = urlsplit(origin)
                    except ValueError as error:
                        raise AccountError(403, "Send requests from the KeyTrail page.") from error
                    same_origin = parsed.scheme in {"http", "https"} and parsed.netloc.lower() == self.headers.get("Host", "").lower()
                else:
                    same_origin = origin == self.google.origin
                if not same_origin:
                    raise AccountError(403, "Send requests from the KeyTrail page.")
                return posts[path](self.read_json())
            raise AccountError(404, "This endpoint is unavailable.")
        except AccountError as error:
            return json_reply(error.status, {"message": str(error)})
        except self.database.error as error:
            logging.getLogger(__name__).warning("KeyTrail database request failed (%s).", type(error).__name__)
            return json_reply(503, {"message": "KeyTrail services are temporarily unavailable."})

    def read_json(self):
        content_type = self.headers.get("Content-Type", "").split(";", 1)[0].strip().lower()
        if content_type != "application/json":
            raise AccountError(415, "Expected a JSON request.")
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BODY:
            raise AccountError(413, "The request could not be accepted.")
        try:
            value = json.loads(self.read_body(size))
        except (ValueError, TimeoutError) as error:
            raise AccountError(400, "Invalid JSON request.") from error
        if not isinstance(value, dict):
            raise AccountError(400, "Invalid JSON request.")
        return value

    def feedback(self, payload):
        if not self.allow_feedback():
            raise AccountError(429, "Too many requests. Try again in a few minutes.")
        try:
            entry = validate_feedback(payload)
        except ValueError as error:
            raise AccountError(400, "Choose a rating and topic, and enter a comment of 3–1,200 characters.") from error
        if not record_feedback(self.database, entry):
            raise AccountError(409, "This submission ID is already in use. Edit your message before retrying.")
        return json_reply(200, {"message": "Feedback received. Thank you for helping improve KeyTrail."})

    def cookie_value(self, name):
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get(name)
        except CookieError:
            return ""
        return cookie.value if cookie else ""

    def cookie_header(self, name, value, age, path="/"):
        secure = "; Secure" if self.google.origin.startswith("https://") else ""
        return f"{name}={value}; Path={path}; Max-Age={age}; HttpOnly; SameSite=Lax{secure}"

    def canonical_host(self):
        return self.headers.get("Host", "").lower() == urlsplit(self.google.origin).netloc.lower()

    def google_start(self):
        if not self.google.enabled:
            return redirect("/?auth=setup#account")
        if not self.canonical_host():
            return redirect(self.google.origin + "/#account")
        state, verifier = self.accounts.new_google_flow()
        flow_cookie = self.cookie_header(FLOW_COOKIE, state, FLOW_SECONDS, CALLBACK)
        return redirect(self.google.authorization_url(state, verifier), (flow_cookie,))

    def google_callback(self, query):
        if not self.canonical_host():
            return redirect(self.google.origin + "/?auth=expired#account")
        state = query.get("state", [""])[0]
        cookie = self.cookie_value(FLOW_COOKIE)
        if not TOKEN.fullmatch(state) or not TOKEN.fullmatch(cookie) or not compare_digest(state, cookie):
            return redirect("/?auth=expired#account")
        cleared = self.cookie_header(FLOW_COOKIE, "", 0, CALLBACK)
        verifier = self.accounts.consume_google_flow(state)
        if not verifier:
            return redirect("/?auth=expired#account", (cleared,))
        code = query.get("code", [""])[0]
        if "error" in query or not code or not self.google.enabled:
            return redirect("/?auth=cancelled#account", (cleared,))
        try:
            subject, profile_name = self.google.identity(code, verifier)
        except (OSError, ValueError, TypeError, KeyError):
            return redirect("/?auth=failed#account", (cleared,))
        token = self.accounts.sign_in(subject, self.cookie_value(SESSION_COOKIE), profile_name=profile_name)
        return redirect("/#account", (cleared, self.cookie_header(SESSION_COOKIE, token, SESSION_SECONDS)))

    def account_summary(self):
        user = self.accounts.dashboard(self.cookie_value(SESSION_COOKIE))
        return json_reply(200, {"googleEnabled": self.google.enabled, "user": user})

    def require_feedback_owner(self):
        user = self.require_user()
        if not is_feedback_owner(self.database, user["id"]):
            raise AccountError(403, "The feedback inbox is available to the KeyTrail owner.")

    def feedback_inbox(self, query, *, export):
        self.require_feedback_owner()
        rows = inbox_rows(self.database, query, export=export)
        if export:
            return Reply(200, inbox_csv(rows), [
                ("Content-Type", "text/csv; charset=utf-8"),
                ("Content-Disposition", 'attachment; filename="keytrail-feedback.csv"'),
                ("Cache-Control", "no-store"),
            ])
        return json_reply(200, {"entries": rows[:INBOX_PAGE_SIZE], "more": len(rows) > INBOX_PAGE_SIZE})

    def feedback_moderation(self, payload):
        self.require_feedback_owner()
        return json_reply(200, {"updated": moderate_feedback(self.database, payload)})

    def require_user(self):
        user = self.accounts.session_user(self.cookie_value(SESSION_COOKIE))
        if not user:
            raise AccountError(401, "Sign in to continue.")
        return user

    def logout(self, _payload):
        self.accounts.sign_out(self.cookie_value(SESSION_COOKIE))
        return json_reply(200, {"signedOut": True}, (self.cookie_header(SESSION_COOKIE, "", 0),))

    def update_profile(self, payload):
        user = self.require_user()
        self.accounts.change_handle(user["id"], payload.get("handle"))
        return self.account_summary()

    def start_ranked(self, _payload):
        return json_reply(201, self.accounts.new_round(self.require_user()))

    def finish_ranked(self, payload):
        user = self.require_user()
        return json_reply(200, self.accounts.finish_round(user["id"], payload.get("id"), payload.get("keys")))
