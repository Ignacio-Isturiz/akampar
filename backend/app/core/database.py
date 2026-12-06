"""Motor y sesiones de SQLAlchemy."""

import os
from collections.abc import Iterator
from datetime import UTC, datetime
from functools import lru_cache

from sqlalchemy import DateTime, Engine, create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import DeclarativeBase, Session
from sqlalchemy.types import TypeDecorator


class Base(DeclarativeBase):
    pass


class FechaUTC(TypeDecorator):
    """Fechas siempre con zona UTC (SQLite, usado en pruebas, la pierde)."""

    impl = DateTime(timezone=True)
    cache_ok = True

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        if value is None or value.tzinfo:
            return value
        return value.replace(tzinfo=UTC)


def _con_controlador(url: str) -> str:
    """Neon y Render entregan `postgres://` o `postgresql://`; SQLAlchemy necesita el controlador psycopg."""
    for prefijo in ("postgres://", "postgresql://"):
        if url.startswith(prefijo):
            return "postgresql+psycopg://" + url.removeprefix(prefijo)
    return url


def url_base_de_datos() -> str | URL:
    if url := os.getenv("DATABASE_URL"):
        return _con_controlador(url.strip())
    return URL.create(
        "postgresql+psycopg",
        username=os.getenv("POSTGRES_USER", "akampar"),
        password=os.getenv("POSTGRES_PASSWORD"),
        host=os.getenv("POSTGRES_HOST", "localhost"),
        port=int(os.getenv("POSTGRES_PORT", "5432")),
        database=os.getenv("POSTGRES_DB", "akampar"),
    )


@lru_cache
def motor() -> Engine:
    return create_engine(url_base_de_datos(), pool_pre_ping=True)


def obtener_db() -> Iterator[Session]:
    """Dependencia de FastAPI. Los casos de uso deciden cuándo confirmar la transacción."""
    with Session(motor(), expire_on_commit=False) as db:
        yield db
