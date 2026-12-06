from contextlib import nullcontext
from unittest.mock import MagicMock

import psycopg
import pytest

from app import db
from app.core.database import url_base_de_datos


def test_conninfo_usa_las_variables_de_entorno(monkeypatch):
    monkeypatch.setenv("POSTGRES_HOST", "servidor")
    monkeypatch.setenv("POSTGRES_DB", "pruebas")

    datos = psycopg.conninfo.conninfo_to_dict(db.conninfo())

    assert datos["host"] == "servidor"
    assert datos["dbname"] == "pruebas"


def test_conninfo_prefiere_database_url(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@neon.tech/prod?sslmode=require")

    datos = psycopg.conninfo.conninfo_to_dict(db.conninfo())

    assert datos["host"] == "neon.tech"
    assert datos["sslmode"] == "require"


@pytest.mark.parametrize(
    ("entrada", "esperada"),
    [
        ("postgres://u:p@h/d", "postgresql+psycopg://u:p@h/d"),
        ("postgresql://u:p@h/d?sslmode=require", "postgresql+psycopg://u:p@h/d?sslmode=require"),
        ("postgresql+psycopg://u:p@h/d", "postgresql+psycopg://u:p@h/d"),
        ("sqlite://", "sqlite://"),
    ],
)
def test_url_de_base_de_datos_usa_el_controlador_psycopg(monkeypatch, entrada, esperada):
    monkeypatch.setenv("DATABASE_URL", f"  {entrada}\n")

    assert url_base_de_datos() == esperada


def test_conninfo_tiene_valores_por_defecto(monkeypatch):
    monkeypatch.delenv("POSTGRES_HOST", raising=False)
    monkeypatch.delenv("POSTGRES_PORT", raising=False)

    datos = psycopg.conninfo.conninfo_to_dict(db.conninfo())

    assert datos["host"] == "localhost"
    assert datos["port"] == "5432"


def test_ping_responde_verdadero_si_la_base_contesta(monkeypatch):
    conexion = MagicMock()
    monkeypatch.setattr(psycopg, "connect", lambda *_a, **_k: nullcontext(conexion))

    assert db.ping() is True
    conexion.execute.assert_called_once_with("SELECT 1")


def test_ping_responde_falso_si_no_hay_conexion(monkeypatch):
    def falla(*_a, **_k):
        raise psycopg.OperationalError("sin conexión")

    monkeypatch.setattr(psycopg, "connect", falla)

    assert db.ping() is False
