import os

import psycopg


def conninfo() -> str:
    if url := os.getenv("DATABASE_URL"):  # Neon / Render: libpq acepta postgres:// y postgresql://
        return url.strip()
    return psycopg.conninfo.make_conninfo(
        host=os.getenv("POSTGRES_HOST", "localhost"),
        port=os.getenv("POSTGRES_PORT", "5432"),
        user=os.getenv("POSTGRES_USER", "akampar"),
        password=os.getenv("POSTGRES_PASSWORD", "akampar_dev"),
        dbname=os.getenv("POSTGRES_DB", "akampar"),
    )


def ping() -> bool:
    try:
        with psycopg.connect(conninfo(), connect_timeout=3) as conn:
            conn.execute("SELECT 1")
        return True
    except psycopg.Error:
        return False
