from contextlib import nullcontext
from unittest.mock import MagicMock

import psycopg

from app import db


def test_conninfo_usa_las_variables_de_entorno(monkeypatch):
    monkeypatch.setenv("POSTGRES_HOST", "servidor")
    monkeypatch.setenv("POSTGRES_DB", "pruebas")

    datos = psycopg.conninfo.conninfo_to_dict(db.conninfo())

    assert datos["host"] == "servidor"
    assert datos["dbname"] == "pruebas"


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
