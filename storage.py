"""Database connections shared by KeyTrail's local and hosted backends."""

from contextlib import closing, contextmanager
import sqlite3


class LocalDatabase:
    error = sqlite3.Error
    unique_error = sqlite3.IntegrityError
    lock_row = ""

    def __init__(self, path):
        self.path = path

    @contextmanager
    def connection(self, *, lock_writes=False):
        with closing(sqlite3.connect(self.path, timeout=5)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA foreign_keys = ON")
            if lock_writes:
                db.execute("BEGIN IMMEDIATE")
            yield db


class PostgresConnection:
    def __init__(self, db):
        self.db = db

    def execute(self, statement, params=()):
        # Shared queries use qmark placeholders and bind values separately.
        return self.db.execute(statement.replace("?", "%s"), params)


class PostgresDatabase:
    lock_row = " FOR UPDATE"

    def __init__(self, dsn, *, require_tls=False):
        import psycopg
        from psycopg.conninfo import conninfo_to_dict, make_conninfo
        from psycopg.rows import dict_row

        if require_tls:
            mode = conninfo_to_dict(dsn).get("sslmode", "require")
            if mode not in {"require", "verify-ca", "verify-full"}:
                raise ValueError("The hosted database connection must require TLS.")
            dsn = make_conninfo(dsn, sslmode=mode)
        self.dsn = dsn
        self.connect = psycopg.connect
        self.row_factory = dict_row
        self.error = psycopg.Error
        self.unique_error = psycopg.errors.UniqueViolation

    @contextmanager
    def connection(self, *, lock_writes=False):
        # Supabase's transaction pooler requires prepared statements to be disabled.
        with self.connect(
            self.dsn, row_factory=self.row_factory, prepare_threshold=None, connect_timeout=5,
        ) as db:
            db.execute("SET LOCAL search_path TO keytrail, pg_catalog; SET LOCAL statement_timeout = '5s'")
            yield PostgresConnection(db)
