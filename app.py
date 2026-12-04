"""Vercel entry point for the KeyTrail frontend and its same-origin API."""

from functools import lru_cache
import os

from flask import Flask, Response, request, send_from_directory

from accounts import Accounts, GoogleSignIn
from keytrail_api import KeyTrailAPI, allow_hosted_feedback, json_reply, redirect
from serve import PUBLIC, why_page
from storage import PostgresDatabase


app = Flask(__name__, static_folder=None)


def public_origin():
    if os.environ.get("VERCEL_ENV") == "production":
        domain = os.environ.get("VERCEL_PROJECT_PRODUCTION_URL")
    else:
        domain = os.environ.get("VERCEL_BRANCH_URL") or os.environ.get("VERCEL_URL")
    return "https://" + domain if domain else "http://127.0.0.1:4180"


@lru_cache(maxsize=1)
def backend():
    dsn = os.environ.get("DATABASE_URL")
    if not dsn:
        raise ValueError("DATABASE_URL is required for the hosted API.")
    google = GoogleSignIn.from_env(public_origin())
    if os.environ.get("VERCEL") and not google.origin.startswith("https://"):
        raise ValueError("The hosted origin must use HTTPS.")
    return Accounts(PostgresDatabase(dsn, require_tls=bool(os.environ.get("VERCEL")))), google


def response_from(reply):
    return Response(reply.body, reply.status, reply.headers)


@app.after_request
def set_response_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.route("/api/<path:endpoint>", methods=["GET", "POST"])
def api(endpoint):
    try:
        accounts, google = backend()
    except ValueError:
        app.logger.warning("KeyTrail API environment is not configured.")
        return response_from(json_reply(503, {"message": "KeyTrail services are being configured."}))
    client = request.remote_addr
    if os.environ.get("VERCEL"):
        client = request.headers.get("X-Vercel-Forwarded-For") or client
    handler = KeyTrailAPI(
        accounts, google, request.headers, request.stream.read,
        lambda: allow_hosted_feedback(accounts.database, client or "unknown"),
    )
    return response_from(handler.dispatch(request.method, "/api/" + endpoint, request.query_string.decode("latin-1")))


@app.get("/")
def home():
    return send_from_directory(PUBLIC, "index.html")


@app.get("/why-keytrail", strict_slashes=False)
def why():
    if request.path.endswith("/"):
        return response_from(redirect("/why-keytrail", status=308))
    return Response(why_page((PUBLIC / "index.html").read_text(encoding="utf-8")), mimetype="text/html")


@app.get("/account", strict_slashes=False)
@app.get("/leaderboard", strict_slashes=False)
def app_page():
    return response_from(redirect("/#" + request.path.strip("/"), status=302))


@app.get("/<path:asset>")
def asset_file(asset):
    # Vercel's CDN serves the built public assets. This route also works for local previews.
    return send_from_directory(PUBLIC, asset)
