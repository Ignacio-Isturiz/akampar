"""Base de datos limpia por prueba. SQLite por defecto; TEST_DATABASE_URL permite usar PostgreSQL."""

import os
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin_cli
from app.catalogo import modelos as catalogo  # noqa: F401
from app.core.config import ajustes
from app.core.database import Base, obtener_db
from app.identidad import correo, limites, modelos  # noqa: F401
from app.main import app
from app.publicaciones import modelos as publicaciones  # noqa: F401

CLAVE = "Segura123*"


def _motor():
    if url := os.getenv("TEST_DATABASE_URL"):
        return create_engine(url)
    motor = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    event.listen(motor, "connect", lambda conexion, _: conexion.execute("PRAGMA foreign_keys=ON"))
    return motor


@pytest.fixture
def motor():
    motor = _motor()
    Base.metadata.drop_all(motor)
    Base.metadata.create_all(motor)
    yield motor
    Base.metadata.drop_all(motor)
    motor.dispose()


@pytest.fixture
def db(motor):
    with Session(motor, expire_on_commit=False) as sesion:
        yield sesion


@pytest.fixture(autouse=True)
def entorno(monkeypatch):
    for nombre in (
        "APP_ENV",
        "LIMITES_APAGADOS",
        "SMTP_PASSWORD",
        "GOOGLE_CLIENT_IDS",
        "APPLE_CLIENT_IDS",
        "APPLE_TEAM_ID",
    ):
        monkeypatch.delenv(nombre, raising=False)
    ajustes.cache_clear()
    yield monkeypatch
    ajustes.cache_clear()


@pytest.fixture
def cliente(motor):
    def sesion():
        with Session(motor, expire_on_commit=False) as s:
            yield s

    app.dependency_overrides[obtener_db] = sesion
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def buzon(monkeypatch):
    enviados: list[tuple[str, correo.Mensaje]] = []
    monkeypatch.setattr(correo, "enviar", lambda destino, mensaje: enviados.append((destino, mensaje)))
    return enviados


@pytest.fixture
def sin_pausas(monkeypatch):
    """Quita las esperas entre envíos para probar flujos con varios correos seguidos."""
    libre = limites.Regla("envio-correo", 100, limites.ENVIO_SEGUIDO.ventana)
    monkeypatch.setattr(limites, "ENVIO_SEGUIDO", libre)


def codigo_de(buzon) -> str:
    return re.search(r"\d{6}", buzon[-1][1].asunto).group()


def datos_registro(**cambios):
    base = {
        "nombre": "Ana Pérez",
        "correo": "ana@correo.com",
        "telefono": "3001234567",
        "ciudad": "Bogotá",
        "contrasena": CLAVE,
        "aceptaTerminos": "2026-12-03T10:00:00Z",
    }
    return base | cambios


def crear_cuenta(cliente, buzon, **cambios) -> dict:
    datos = datos_registro(**cambios)
    registro = cliente.post("/api/v1/auth/registro", json=datos).json()
    cuerpo = {"registroId": registro["registroId"], "codigo": codigo_de(buzon), "cliente": "app"}
    return cliente.post("/api/v1/auth/verificar-correo", json=cuerpo).json()


def autorizacion(sesion: dict) -> dict:
    return {"Authorization": f"Bearer {sesion['token']}"}


PANEL = "/api/v1/admin"
ADMIN = "jefa@correo.com"


def nombrar(db, direccion: str) -> None:
    admin_cli.crear(db, direccion, None)


def entrar_admin(cliente, buzon, direccion: str = ADMIN) -> dict:
    paso = cliente.post(f"{PANEL}/auth/login", json={"correo": direccion, "contrasena": CLAVE})
    assert paso.status_code == 202, paso.text
    cuerpo = {"desafioId": paso.json()["desafioId"], "codigo": codigo_de(buzon)}
    return cliente.post(f"{PANEL}/auth/verificar", json=cuerpo).json()


@pytest.fixture
def panel(cliente, buzon, db, sin_pausas):
    """Sesión abierta en el panel por una administradora."""
    crear_cuenta(cliente, buzon, correo=ADMIN, nombre="Jefa")
    nombrar(db, ADMIN)
    return entrar_admin(cliente, buzon)
