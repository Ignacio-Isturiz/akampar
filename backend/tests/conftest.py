"""Base de datos limpia por prueba. SQLite por defecto; TEST_DATABASE_URL permite usar PostgreSQL."""

import os
import re

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app import admin_cli
from app.catalogo.modelos import Atributo, Categoria
from app.core import almacenamiento
from app.core.config import ajustes
from app.core.database import Base, obtener_db
from app.core.security import ahora
from app.identidad import correo, limites, modelos  # noqa: F401
from app.main import app
from app.mensajeria import modelos as mensajeria  # noqa: F401
from app.notificaciones import modelos as notificaciones  # noqa: F401
from app.publicaciones import busqueda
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
    busqueda.vaciar_vocabulario()  # cada prueba tiene su propia base de datos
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


# ---------------------- Fotos y catálogo para publicar ----------------------

BASE = "/api/v1/publicaciones"
UBICACION = {
    "lat": 4.6097,
    "lon": -74.0817,
    "barrio": "La Candelaria",
    "municipio": "Bogotá",
    "departamento": "Bogotá D.C.",
}


class FakeR2:
    def __init__(self):
        self.subidas: set[str] = set()
        self.borradas: list[str] = []


@pytest.fixture
def r2(monkeypatch):
    fake = FakeR2()
    for nombre, valor in {
        "R2_ACCOUNT_ID": "cuenta",
        "R2_ACCESS_KEY_ID": "acceso",
        "R2_SECRET_ACCESS_KEY": "secreto",
        "R2_BUCKET": "fotos",
        "R2_PUBLIC_URL": "https://fotos.test/",
    }.items():
        monkeypatch.setenv(nombre, valor)
    ajustes.cache_clear()
    monkeypatch.setattr(
        almacenamiento,
        "firmar_subida",
        lambda clave, tipo, tamano: {"url": f"https://r2.test/{clave}", "cabeceras": {}},
    )
    monkeypatch.setattr(almacenamiento, "existe", lambda clave: clave in fake.subidas)
    monkeypatch.setattr(almacenamiento, "borrar", lambda claves: fake.borradas.extend(claves))
    return fake


@pytest.fixture
def catalogo(db):
    ciclismo = Categoria(nombre="Ciclismo", slug="ciclismo", orden=1)
    db.add(ciclismo)
    db.flush()
    bicis = Categoria(nombre="Bicicletas", slug="ciclismo-bicicletas", padre_id=ciclismo.id, orden=1)
    db.add(bicis)
    db.flush()
    db.add_all(
        [
            Atributo(categoria_id=ciclismo.id, nombre="Marca", clave="marca", tipo="texto", obligatorio=True, orden=1),
            Atributo(
                categoria_id=bicis.id, nombre="Talla", clave="talla", tipo="lista", opciones=["S", "M", "L"], orden=1
            ),
            Atributo(categoria_id=bicis.id, nombre="Eléctrica", clave="electrica", tipo="si_no", orden=2),
            Atributo(categoria_id=bicis.id, nombre="Rodado", clave="rodado", tipo="numero", orden=3),
        ]
    )
    db.commit()
    atributos = {a.nombre: a.id for a in db.query(Atributo)}
    return {"principal": ciclismo, "sub": bicis, "atributos": atributos}


@pytest.fixture
def ana(cliente, buzon, sin_pausas):
    sesion = crear_cuenta(cliente, buzon)
    return autorizacion(sesion) | {"id": sesion["usuario"]["id"]}


def cabecera_de(sesion: dict) -> dict:
    return {"Authorization": sesion["Authorization"]}


def subir_foto(cliente, r2, sesion, tipo="image/webp", tamano=1000) -> str:
    respuesta = cliente.post(f"{BASE}/fotos", json={"tipo": tipo, "tamano": tamano}, headers=cabecera_de(sesion))
    assert respuesta.status_code == 201, respuesta.text
    clave = respuesta.json()["clave"]
    r2.subidas.add(clave)
    return clave


def datos(catalogo, fotos, **cambios) -> dict:
    atributos = catalogo["atributos"]
    base = {
        "titulo": "Bicicleta MTB GW Zeta",
        "descripcion": "Muy bien cuidada, con mantenimiento al día.",
        "estado": "Buen estado",
        "categoria": "ciclismo",
        "subcategoria": "ciclismo-bicicletas",
        "atributos": {atributos["Marca"]: "GW", atributos["Talla"]: "M"},
        "precio": 1_200_000,
        "aceptaOfertas": True,
        "precioMinimo": 1_000_000,
        "fotos": fotos,
        "ubicacion": UBICACION,
    }
    return base | cambios


def aprobar(publicacion_id: str) -> None:
    """Lo que hace el panel al aprobar, sin pasar por él: casi todas las pruebas parten de algo ya visible."""
    for db in app.dependency_overrides[obtener_db]():
        p = db.get(publicaciones.Publicacion, publicacion_id)
        p.situacion, p.aprobada_en = "activa", ahora()
        db.commit()


def publicar(cliente, r2, sesion, catalogo, n_fotos=1, aprobada=True, **cambios):
    fotos = [subir_foto(cliente, r2, sesion) for _ in range(n_fotos)]
    respuesta = cliente.post(BASE, json=datos(catalogo, fotos, **cambios), headers=cabecera_de(sesion))
    if aprobada and respuesta.status_code == 201:
        aprobar(respuesta.json()["id"])
    return respuesta
