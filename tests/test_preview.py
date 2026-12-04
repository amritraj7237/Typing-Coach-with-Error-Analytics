from importlib.util import find_spec
import csv
from io import BytesIO
from io import StringIO
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit
from uuid import uuid4

from accounts import Accounts, GoogleSignIn
from serve import prepare_database
from storage import LocalDatabase, PostgresDatabase


@unittest.skipUnless(find_spec("flask"), "Install requirements.txt to test the Vercel entry point")
class HostedPreviewTest(unittest.TestCase):
    def test_google_session_rank_and_feedback_over_https(self):
        from app import app

        origin = "https://preview.example.org"
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        dsn = os.environ.get("KEYTRAIL_TEST_DATABASE_URL")
        if dsn:
            # Use a fresh, disposable database. The migration refuses to replace an existing schema.
            database = PostgresDatabase(dsn)
            migrations = Path(__file__).resolve().parents[1] / "supabase/migrations"
            with database.connect(dsn, autocommit=True) as db:
                for migration in sorted(migrations.glob("*.sql")):
                    db.execute(migration.read_text(encoding="utf-8"))
        else:
            path = Path(directory.name) / "test.sqlite3"
            prepare_database(path)
            database = LocalDatabase(path)
        accounts = Accounts(database)
        google = GoogleSignIn(origin, "test-client", "test-secret")
        patcher = patch("app.backend", return_value=(accounts, google))
        patcher.start()
        self.addCleanup(patcher.stop)
        client = app.test_client()

        def get(path):
            return client.get(path, base_url=origin)

        def post(path, data, request_origin=origin):
            return client.post(path, base_url=origin, json=data, headers={"Origin": request_origin})

        self.assertEqual(get("/api/health").json, {"status": "ok"})
        self.assertEqual(get("/account").location, "/#account")
        self.assertEqual(get("/why-keytrail").status_code, 200)
        with get("/studio.css") as stylesheet:
            self.assertEqual(stylesheet.status_code, 200)
        self.assertEqual(get("/api/account").json, {"googleEnabled": True, "user": None})
        self.assertEqual(post("/api/ranked/start", {}).status_code, 401)

        start = get("/api/auth/google")
        self.assertEqual(start.status_code, 303)
        self.assertIn("Secure", start.headers.getlist("Set-Cookie")[0])
        query = parse_qs(urlsplit(start.location).query)
        self.assertEqual(query["redirect_uri"], [origin + "/api/auth/google/callback"])
        self.assertEqual(query["scope"], ["openid profile"])
        callback = "/api/auth/google/callback?" + urlencode({"state": query["state"][0], "code": "test-code"})
        provider_responses = [
            BytesIO(b'{"access_token":"test-access-token"}'),
            BytesIO('{"sub":"preview-test-subject","given_name":"Élodie","email":"private@example.org"}'.encode()),
        ]
        with patch("accounts.urlopen", side_effect=provider_responses) as exchange:
            result = get(callback)
            self.assertEqual(result.location, "/#account")
            self.assertIn("HttpOnly; SameSite=Lax; Secure", result.headers.getlist("Set-Cookie")[1])
            self.assertIn("expired", get(callback).location)
            self.assertEqual(exchange.call_count, 2)

        self.assertEqual(get("/api/account").json["user"]["handle"], "Elodie")
        round_data = post("/api/ranked/start", {}).json
        submitted = {"id": round_data["id"], "keys": round_data["prompt"][:50]}
        self.assertEqual(post("/api/ranked/finish", submitted).status_code, 409)
        with accounts.connection() as db:
            db.execute("UPDATE ranked_rounds SET started_at = started_at - 31 WHERE id = ?", (round_data["id"],))
        result = post("/api/ranked/finish", submitted)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(post("/api/ranked/finish", submitted).json, result.json)
        self.assertEqual(get("/api/leaderboard").json["entries"][0]["handle"], "Elodie")
        self.assertEqual(get("/api/account").json["user"]["totalRounds"], 1)
        self.assertEqual(post("/api/auth/logout", {}).status_code, 200)
        self.assertIsNone(get("/api/account").json["user"])

        feedback = {"id": str(uuid4()), "rating": 5, "topic": "worked", "message": "Disposable preview test"}
        publishable = {**feedback, "id": str(uuid4()), "message": "=Opted-in preview test", "publishConsent": True}
        # Hosted feedback uses a shared Postgres limiter, whereas the local server
        # uses its existing in-memory limiter.
        def allow_local_feedback(*_args):
            return True

        from app import allow_hosted_feedback
        with patch("app.allow_hosted_feedback", allow_hosted_feedback if dsn else allow_local_feedback):
            self.assertEqual(post("/api/feedback", feedback, "[").status_code, 403)
            self.assertEqual(post("/api/feedback", feedback).status_code, 200)
            self.assertEqual(post("/api/feedback", feedback).status_code, 200)
            self.assertEqual(post("/api/feedback", {**feedback, "rating": 4}).status_code, 409)
            self.assertEqual(post("/api/feedback", publishable).status_code, 200)
        with accounts.connection() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) AS total FROM feedback").fetchone()["total"], 2)
            db.execute("INSERT INTO feedback_owner (user_id) SELECT id FROM users WHERE google_subject = ?",
                       ("preview-test-subject",))

        inbox = "/api/feedback/inbox"
        self.assertEqual(get(inbox).status_code, 401)
        self.assertEqual(get(inbox + ".csv").status_code, 401)
        self.assertEqual(get("/api/feedback/published").json, {"entries": [], "more": False})

        other = accounts.sign_in("another-google-account")
        client.set_cookie("keytrail_session", other, domain="preview.example.org")
        self.assertNotIn("feedbackOwner", get("/api/account").json["user"])
        self.assertEqual(get(inbox).status_code, 403)
        self.assertEqual(get(inbox + ".csv").status_code, 403)
        self.assertEqual(post(inbox + "/moderate", {"action": "publish", "ids": [publishable["id"]]}).status_code, 403)
        self.assertEqual(post(inbox + "/moderate", {"action": "delete", "ids": [publishable["id"]]}).status_code, 403)
        self.assertEqual(get(f"{inbox}?folder=trash").status_code, 403)

        owner = accounts.sign_in("preview-test-subject")
        client.set_cookie("keytrail_session", owner, domain="preview.example.org")
        self.assertTrue(get("/api/account").json["user"]["feedbackOwner"])
        self.assertEqual(len(get(f"{inbox}?rating=5&topic=worked&status=new").json["entries"]), 2)
        self.assertEqual(get(f"{inbox}?status=eligible").json["entries"][0]["id"], publishable["id"])
        self.assertEqual(get(f"{inbox}?topic=different").json["entries"], [])
        self.assertEqual(get(f"{inbox}?rating=15").status_code, 400)
        exported = get(f"{inbox}.csv?status=eligible")
        self.assertIn("attachment", exported.headers["Content-Disposition"])
        csv_rows = list(csv.DictReader(StringIO(exported.data.decode("utf-8-sig"))))
        self.assertEqual([row["message"] for row in csv_rows], ["'=Opted-in preview test"])

        review = {"action": "review", "ids": [feedback["id"]]}
        self.assertEqual(post(inbox + "/moderate", review, "https://example.com").status_code, 403)
        self.assertEqual(post(inbox + "/moderate", review).json, {"updated": 1})
        self.assertEqual(get(f"{inbox}?status=reviewed").json["entries"][0]["id"], feedback["id"])
        mixed_bulk = {"action": "publish", "ids": [publishable["id"], feedback["id"]]}
        self.assertEqual(post(inbox + "/moderate", mixed_bulk).status_code, 409)
        self.assertEqual(get("/api/feedback/published").json["entries"], [])
        self.assertEqual(post(inbox + "/moderate", {"action": "publish", "ids": [publishable["id"]]}).json, {"updated": 1})
        self.assertEqual(post("/api/auth/logout", {}).status_code, 200)
        self.assertEqual(get("/api/feedback/published").json["entries"], [{"rating": 5, "message": publishable["message"]}])

        client.set_cookie("keytrail_session", accounts.sign_in("preview-test-subject"), domain="preview.example.org")
        moderate = inbox + "/moderate"
        deletion = {"action": "delete", "ids": [publishable["id"]]}
        self.assertEqual(post(moderate, deletion).json, {"updated": 1})
        self.assertEqual(post(moderate, deletion).json, {"updated": 1})
        self.assertEqual(get("/api/feedback/published").json["entries"], [])
        self.assertEqual([row["id"] for row in get(inbox).json["entries"]], [feedback["id"]])
        self.assertEqual(len(list(csv.DictReader(StringIO(get(inbox + ".csv").data.decode("utf-8-sig"))))), 1)
        trashed = get(f"{inbox}?folder=trash").json["entries"]
        self.assertEqual([row["id"] for row in trashed], [publishable["id"]])
        self.assertTrue(trashed[0]["deleted_at"])
        self.assertEqual(get(f"{inbox}.csv?folder=trash").status_code, 400)
        self.assertEqual(post(moderate, {"action": "publish", "ids": [publishable["id"]]}).status_code, 409)
        self.assertEqual(post(moderate, {"action": "restore", "ids": [publishable["id"]]}).json, {"updated": 1})
        self.assertEqual(get(f"{inbox}?folder=trash").json["entries"], [])
        self.assertEqual(get("/api/feedback/published").json["entries"], [])
        self.assertEqual(len(get(inbox).json["entries"]), 2)
