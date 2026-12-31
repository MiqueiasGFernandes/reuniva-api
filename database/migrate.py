"""Apply the repository migrations in order using one PostgreSQL transaction."""

import hashlib
import os
from pathlib import Path
import re
import subprocess
from urllib.parse import parse_qs, unquote, urlsplit


MIGRATIONS = Path(__file__).resolve().parent / "migrations"


def migration_sql():
    yield """
SET LOCAL lock_timeout = '15s';
SET LOCAL search_path TO public;
SELECT pg_advisory_xact_lock(81204803631537241);
CREATE TABLE IF NOT EXISTS public.reuniva_schema_migrations (
    filename text PRIMARY KEY,
    sha256 text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TEMP TABLE available_migrations (filename text PRIMARY KEY) ON COMMIT DROP;
"""
    migrations = sorted(MIGRATIONS.glob("*.sql"))
    if not migrations:
        raise ValueError("No SQL migrations found")
    for number, path in enumerate(migrations, start=1):
        if not re.fullmatch(rf"{number:03d}_[a-z0-9_]+\.sql", path.name):
            raise ValueError(f"Unexpected migration filename or gap: {path.name}")
        yield f"INSERT INTO available_migrations VALUES ('{path.name}');"
    yield """
DO $migration_check$
BEGIN
    IF EXISTS (
        SELECT filename FROM public.reuniva_schema_migrations
        EXCEPT SELECT filename FROM available_migrations
    ) THEN
        RAISE EXCEPTION 'Previously applied migrations are missing from this revision';
    END IF;
END
$migration_check$;
"""
    for path in migrations:
        source = path.read_bytes()
        checksum = hashlib.sha256(source).hexdigest()
        body = re.fullmatch(r"\s*BEGIN;\s*(.*?)\s*COMMIT;\s*", source.decode(), re.DOTALL)
        if not body or re.search(r"(?m)^\s*\\", body[1]):
            raise ValueError(f"Expected transactional SQL migration: {path.name}")
        yield rf"""
DO $migration_check$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.reuniva_schema_migrations
        WHERE filename = '{path.name}' AND sha256 <> '{checksum}'
    ) THEN
        RAISE EXCEPTION 'Applied migration changed: {path.name}';
    END IF;
END
$migration_check$;
SELECT NOT EXISTS (
    SELECT 1 FROM public.reuniva_schema_migrations WHERE filename = '{path.name}'
) AS pending \gset
\if :pending
\echo Applying {path.name}
{body[1]}
INSERT INTO public.reuniva_schema_migrations (filename, sha256)
VALUES ('{path.name}', '{checksum}');
\endif
"""


if __name__ == "__main__":
    connection = os.environ.get("DATABASE_URL")
    if not connection:
        raise SystemExit("DATABASE_URL is required")
    sql = "\n".join(migration_sql())
    # Pass credentials through libpq's environment and keep them out of command output.
    url = urlsplit(connection)
    if url.scheme not in {"postgres", "postgresql"} or not url.hostname or not url.path.strip("/"):
        raise SystemExit("DATABASE_URL must be a PostgreSQL URL with a host and database")
    options = parse_qs(url.query)
    environment = {
        **os.environ,
        "PGHOST": url.hostname,
        "PGPORT": str(url.port or 5432),
        "PGDATABASE": unquote(url.path.removeprefix("/")),
        "PGUSER": unquote(url.username or ""),
        "PGPASSWORD": unquote(url.password or ""),
        "PGSSLMODE": options.get("sslmode", ["require"])[0],
        "PGCHANNELBINDING": options.get("channel_binding", ["prefer"])[0],
        "PGCONNECT_TIMEOUT": "15",
    }
    result = subprocess.run(
        ["psql", "--no-psqlrc", "--set=ON_ERROR_STOP=1", "--single-transaction", "--file=-"],
        input=sql,
        text=True,
        env=environment,
        check=False,
    )
    raise SystemExit(result.returncode)
