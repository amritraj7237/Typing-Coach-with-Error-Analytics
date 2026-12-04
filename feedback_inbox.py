"""Owner moderation and public feedback for KeyTrail."""

import csv
from datetime import datetime, timezone
from io import StringIO
from uuid import UUID

from accounts import AccountError


TOPICS = {"worked", "different", "improve", "other"}
INBOX_PAGE_SIZE = 50
PUBLIC_PAGE_SIZE = 12
INBOX_FIELDS = ("id", "created_at", "rating", "topic", "comparison", "message",
                "publish_consent", "reviewed_at", "published_at")


def is_feedback_owner(database, user_id):
    with database.connection() as db:
        return db.execute("SELECT 1 FROM feedback_owner WHERE user_id = ?", (user_id,)).fetchone() is not None


def feedback_page(query, size):
    value = query.get("page", ["1"])[0]
    if not value.isascii() or not value.isdecimal() or len(value) > 6 or int(value) < 1:
        raise AccountError(400, "Invalid feedback page.")
    return (int(value) - 1) * size


def inbox_rows(database, query, *, export=False):
    topic = query.get("topic", [""])[0]
    rating = query.get("rating", [""])[0]
    status = query.get("status", [""])[0]
    folder = query.get("folder", ["inbox"])[0]
    status_rules = {
        "": "1 = 1",
        "new": "reviewed_at IS NULL",
        "reviewed": "reviewed_at IS NOT NULL",
        "published": "published_at IS NOT NULL",
        "eligible": "publish_consent = TRUE AND published_at IS NULL",
        "private": "publish_consent = FALSE",
    }
    if ((topic and topic not in TOPICS) or rating not in {"", "1", "2", "3", "4", "5"}
            or status not in status_rules or folder not in {"inbox", "trash"}):
        raise AccountError(400, "Invalid feedback filter.")
    if export and folder == "trash":
        raise AccountError(400, "Restore feedback before exporting it.")
    where = ["deleted_at IS NOT NULL"] if folder == "trash" else ["deleted_at IS NULL", status_rules[status]]
    params = []
    if topic:
        where.append("topic = ?")
        params.append(topic)
    if rating:
        where.append("rating = ?")
        params.append(int(rating))
    sort = "deleted_at" if folder == "trash" else "created_at"
    statement = f"SELECT {', '.join(INBOX_FIELDS)}, deleted_at FROM feedback WHERE {' AND '.join(where)} ORDER BY {sort} DESC, id DESC"
    if not export:
        statement += " LIMIT ? OFFSET ?"
        params.extend((INBOX_PAGE_SIZE + 1, feedback_page(query, INBOX_PAGE_SIZE)))
    with database.connection() as db:
        return [dict(row, id=str(row["id"]), publish_consent=bool(row["publish_consent"]))
                for row in db.execute(statement, params).fetchall()]


def inbox_csv(rows):
    output = StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(INBOX_FIELDS)
    for row in rows:
        cells = []
        for field in INBOX_FIELDS:
            value = row[field]
            # Spreadsheet apps can interpret visitor text as formulas when opening a CSV.
            if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "＝", "＋", "－", "＠")):
                value = "'" + value
            cells.append(value)
        writer.writerow(cells)
    return output.getvalue().encode("utf-8-sig")


def moderate_feedback(database, payload):
    action, ids = payload.get("action"), payload.get("ids")
    statements = {
        "review": "reviewed_at = COALESCE(reviewed_at, ?)",
        "publish": "reviewed_at = COALESCE(reviewed_at, ?), published_at = COALESCE(published_at, ?)",
        "unpublish": "published_at = NULL",
        "delete": "deleted_at = COALESCE(deleted_at, ?), published_at = NULL",
        "restore": "deleted_at = NULL",
    }
    if not isinstance(action, str) or action not in statements or not isinstance(ids, list) or not 1 <= len(ids) <= INBOX_PAGE_SIZE:
        raise AccountError(400, "Choose feedback and a moderation action.")
    try:
        if any(not isinstance(value, str) or str(UUID(value)) != value for value in ids) or len(set(ids)) != len(ids):
            raise ValueError
    except ValueError as error:
        raise AccountError(400, "Invalid feedback selection.") from error

    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    params = [stamp] * statements[action].count("?")
    placeholders = ", ".join("?" for _ in ids)
    statement = f"UPDATE feedback SET {statements[action]} WHERE id IN ({placeholders})"
    if action in {"review", "publish", "unpublish"}:
        statement += " AND deleted_at IS NULL"
    if action == "publish":
        statement += " AND publish_consent = TRUE"
    with database.connection() as db:
        updated = db.execute(statement + " RETURNING id", (*params, *ids)).fetchall()
        if len(updated) != len(ids):
            if action == "publish":
                raise AccountError(409, "Select only existing responses with permission to publish.")
            raise AccountError(409, "Some feedback is no longer available. Refresh and try again.")
    return len(updated)


def published_feedback(database, query):
    offset = feedback_page(query, PUBLIC_PAGE_SIZE)
    with database.connection() as db:
        rows = db.execute("""
            SELECT rating, message FROM feedback
            WHERE publish_consent = TRUE AND reviewed_at IS NOT NULL AND published_at IS NOT NULL AND deleted_at IS NULL
            ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?
        """, (PUBLIC_PAGE_SIZE + 1, offset)).fetchall()
    return {"entries": [dict(row) for row in rows[:PUBLIC_PAGE_SIZE]], "more": len(rows) > PUBLIC_PAGE_SIZE}
