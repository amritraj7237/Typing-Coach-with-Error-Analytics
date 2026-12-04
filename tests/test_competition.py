from http.client import HTTPConnection
from http.cookies import SimpleCookie
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit

from accounts import GoogleSignIn
from serve import FeedbackServer, prepare_database


class CompetitionTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / "test.sqlite3"
        prepare_database(path)
        self.server = FeedbackServer(("127.0.0.1", 0), path)
        self.origin = self.server.google.origin
        self.server.google = GoogleSignIn(self.origin, "test-client", "test-secret")
        self.addCleanup(self.server.server_close)
        thread = Thread(target=self.server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(thread.join)
        self.addCleanup(self.server.shutdown)

    def request(self, path, body=None, cookies=None, origin=None):
        conn = HTTPConnection("127.0.0.1", self.server.server_port, timeout=5)
        headers = {"Cookie": "; ".join(f"{name}={value}" for name, value in (cookies or {}).items())}
        if body is not None:
            headers.update({"Content-Type": "application/json", "Origin": origin or self.origin})
        try:
            conn.request("GET" if body is None else "POST", path, None if body is None else json.dumps(body), headers)
            response = conn.getresponse()
            data = response.read()
            if response.getheader("Content-Type", "").startswith("application/json"):
                data = json.loads(data)
            return response.status, response.getheaders(), data
        finally:
            conn.close()

    @staticmethod
    def cookies(headers):
        jar = SimpleCookie()
        for key, value in headers:
            if key.lower() == "set-cookie":
                jar.load(value)
        return {name: value.value for name, value in jar.items()}

    def google_login(self, subject, name="River"):
        status, headers, _ = self.request("/api/auth/google")
        self.assertEqual(status, 303)
        authorization = parse_qs(urlsplit(dict(headers)["Location"]).query)
        oauth_cookie = self.cookies(headers)
        self.assertEqual(authorization["code_challenge_method"], ["S256"])
        callback = "/api/auth/google/callback?" + urlencode({"state": authorization["state"][0], "code": "test-code"})
        with patch.object(GoogleSignIn, "identity", return_value=(subject, name)) as exchange:
            wrong = self.request(callback)
            self.assertIn("auth=expired", dict(wrong[1])["Location"])
            response = self.request(callback, cookies=oauth_cookie)
            self.assertEqual(dict(response[1])["Location"], "/#account")
            cookies = self.cookies(response[1])
            self.assertTrue(cookies["keytrail_session"])
            replay = self.request(callback, cookies=oauth_cookie)
            self.assertIn("auth=expired", dict(replay[1])["Location"])
            exchange.assert_called_once()
        return cookies

    def submit_round(self, cookies, char_count, errors=""):
        status, _, round_data = self.request("/api/ranked/start", {}, cookies)
        self.assertEqual(status, 201)
        round_id = round_data["id"]
        submission = {"id": round_id, "keys": errors + round_data["prompt"][:char_count], "wpm": 300}
        self.assertEqual(self.request("/api/ranked/finish", submission, cookies)[0], 409)
        with self.server.accounts.connection() as db:
            db.execute("UPDATE ranked_rounds SET started_at = started_at - 31 WHERE id = ?", (round_id,))
        status, _, score = self.request("/api/ranked/finish", submission, cookies)
        self.assertEqual(status, 200)
        self.assertEqual(self.request("/api/ranked/finish", submission, cookies)[2], score)
        self.assertEqual(score["wpm"], char_count * .4)
        return round_id, score

    def test_guest_ranking_and_google_sessions(self):
        self.assertEqual(self.request("/api/account")[2], {"googleEnabled": True, "user": None})
        self.assertEqual(self.request("/api/ranked/start", {})[0], 401)
        self.assertEqual(self.request("/api/leaderboard")[2]["entries"], [])
        first = self.google_login("test-first")
        self.assertEqual(self.request("/api/account", cookies=first)[2]["user"]["handle"], "River")
        self.assertEqual(self.request("/api/account/profile", {"handle": "River"}, first, "https://example.com")[0], 403)
        self.assertEqual(self.request("/api/account/profile", {"handle": "River"}, first)[0], 200)
        first_id, score = self.submit_round(first, 50, "!\b")
        self.assertEqual(score["accuracy"], 98.0)
        self.submit_round(first, 35)

        second = self.google_login("test-second", "river")
        self.assertRegex(self.request("/api/account", cookies=second)[2]["user"]["handle"], r"^river-[a-f0-9]{6}$")
        self.assertEqual(self.request("/api/account/profile", {"handle": "river"}, second)[0], 409)
        self.assertEqual(self.request("/api/account/profile", {"handle": "Swift"}, second)[0], 200)
        self.assertEqual(self.request("/api/ranked/finish", {"id": first_id, "keys": "abc"}, second)[0], 404)
        self.submit_round(second, 70)

        board = self.request("/api/leaderboard")[2]
        self.assertEqual([(row["rank"], row["handle"], row["wpm"]) for row in board["entries"]], [(1, "Swift", 28), (2, "River", 20)])
        self.assertEqual(set(board["entries"][0]), {"rank", "handle", "wpm", "accuracy", "finishedAt"})
        account = self.request("/api/account", cookies=first)[2]["user"]
        self.assertEqual(account["totalRounds"], 2)
        self.assertEqual(account["best"]["rank"], 2)
        self.assertEqual(self.request("/api/auth/logout", {}, first)[0], 200)
        self.assertIsNone(self.request("/api/account", cookies=first)[2]["user"])

        returning = self.google_login("test-second", "Newname")
        self.assertEqual(self.request("/api/account", cookies=returning)[2]["user"]["handle"], "Swift")

        with self.server.accounts.connection() as db:
            db.execute("INSERT INTO users (google_subject) VALUES (?)", ("legacy-account",))
        legacy = self.google_login("legacy-account", "")
        self.assertRegex(self.request("/api/account", cookies=legacy)[2]["user"]["handle"], r"^Player-[a-f0-9]{6}$")


if __name__ == "__main__":
    unittest.main()
