import smtplib
from datetime import timedelta
from unittest.mock import MagicMock

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.core.config import ajustes
from app.core.security import ahora
from app.identidad import correo, social
from app.identidad.modelos import Identidad, Usuario
from app.main import app
from tests.conftest import autorizacion, crear_cuenta

LLAVE = rsa.generate_private_key(public_exponent=65537, key_size=2048)
LLAVE_APPLE = (
    ec.generate_private_key(ec.SECP256R1())
    .private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    .decode()
)


@pytest.fixture
def proveedores(entorno):
    entorno.setenv("GOOGLE_CLIENT_IDS", "cliente-google")
    entorno.setenv("APPLE_CLIENT_IDS", "com.akampar.app")
    entorno.setenv("APPLE_TEAM_ID", "EQUIPO")
    entorno.setenv("APPLE_KEY_ID", "LLAVE")
    entorno.setenv("APPLE_PRIVATE_KEY", LLAVE_APPLE)
    entorno.setattr(social, "_clave_publica", lambda *_: LLAVE.public_key())


def _id_token(proveedor="google", **cambios):
    emisor = "https://accounts.google.com" if proveedor == "google" else social.APPLE
    audiencia = "cliente-google" if proveedor == "google" else "com.akampar.app"
    datos = {
        "iss": emisor,
        "aud": audiencia,
        "sub": "123",
        "email": "ana@correo.com",
        "email_verified": True,
        "name": "Ana",
        "exp": ahora() + timedelta(minutes=5),
    }
    return jwt.encode(datos | cambios, LLAVE, algorithm="RS256")


def _entrar(cliente, proveedor="google", token=None, **extra):
    cuerpo = {"idToken": token or _id_token(proveedor), "aceptaTerminos": "2026-12-03T10:00:00Z", "cliente": "app"}
    return cliente.post(f"/api/v1/auth/social/{proveedor}", json=cuerpo | extra)


def test_proveedor_sin_configurar(cliente):
    assert _entrar(cliente, token="x" * 40).json()["codigo"] == "proveedor_no_configurado"


def test_entrar_con_google_crea_una_sola_cuenta(cliente, proveedores, db):
    primera = _entrar(cliente).json()
    segunda = _entrar(cliente).json()

    assert primera["usuario"]["proveedor"] == "google"
    assert primera["usuario"]["id"] == segunda["usuario"]["id"]
    assert len(list(db.scalars(select(Usuario)))) == 1


def test_google_se_enlaza_a_la_cuenta_con_el_mismo_correo(cliente, buzon, proveedores):
    existente = crear_cuenta(cliente, buzon)

    assert _entrar(cliente).json()["usuario"]["id"] == existente["usuario"]["id"]


@pytest.mark.parametrize("cambios", [{"aud": "otra-app"}, {"iss": "https://falso.example"}, {"email_verified": False}])
def test_rechaza_tokens_no_validos(cliente, proveedores, cambios):
    assert _entrar(cliente, token=_id_token(**cambios)).status_code == 401


def test_rechaza_un_nonce_distinto(cliente, proveedores):
    assert _entrar(cliente, nonce="esperado").status_code == 401


def test_apple_guarda_y_revoca_el_token_al_borrar(cliente, proveedores, entorno, db):
    llamadas = []

    def post(url, data, timeout):
        llamadas.append(url)
        return httpx.Response(200, json={"refresh_token": "de-apple"}, request=httpx.Request("POST", url))

    entorno.setattr(httpx, "post", post)
    sesion = _entrar(cliente, "apple", codigoAutorizacion="codigo").json()
    assert "de-apple" not in db.scalar(select(Identidad)).token_revocacion

    respuesta = cliente.request("DELETE", "/api/v1/cuenta", json={}, headers=autorizacion(sesion))

    assert respuesta.status_code == 204
    assert [u.rsplit("/", 1)[1] for u in llamadas] == ["token", "revoke"]


def test_si_apple_no_revoca_la_cuenta_no_se_borra(cliente, proveedores, entorno, db):
    def post(url, data, timeout):
        estado = 200 if url.endswith("token") else 500
        return httpx.Response(estado, json={"refresh_token": "r"}, request=httpx.Request("POST", url))

    entorno.setattr(httpx, "post", post)
    sesion = _entrar(cliente, "apple", codigoAutorizacion="codigo").json()

    respuesta = cliente.request("DELETE", "/api/v1/cuenta", json={}, headers=autorizacion(sesion))

    assert respuesta.json()["codigo"] == "apple_no_revocado"
    assert db.scalar(select(Usuario))


def test_sin_credenciales_de_apple_no_se_llama_a_apple(entorno):
    identidad = Identidad(proveedor="apple", sujeto="1")

    social.guardar_token_apple(identidad, "codigo", "com.akampar.app")

    assert identidad.token_revocacion is None


def test_correo_en_desarrollo_sale_en_consola(caplog):
    correo.enviar("ana@correo.com", correo.mensaje_codigo("123456", "probar"))

    assert "123456" in caplog.text


def test_correo_usa_tls_y_no_registra_datos_al_fallar(entorno, caplog):
    entorno.setenv("SMTP_USER", "origen@correo.com")
    entorno.setenv("SMTP_PASSWORD", "abcd efgh")
    servidor = MagicMock()
    entorno.setattr(smtplib, "SMTP", lambda *a, **k: servidor)

    correo.enviar("ana@correo.com", correo.CUENTA_EXISTENTE)

    smtp = servidor.__enter__.return_value
    smtp.starttls.assert_called_once()
    smtp.login.assert_called_once_with("origen@correo.com", "abcdefgh")
    smtp.send_message.side_effect = smtplib.SMTPException("no")
    correo.enviar("ana@correo.com", correo.CUENTA_EXISTENTE)
    assert "ana@correo.com" not in caplog.text


def test_produccion_no_registra_codigos(entorno, caplog):
    entorno.setenv("APP_ENV", "production")

    correo.enviar("ana@correo.com", correo.mensaje_codigo("654321", "probar"))

    assert "654321" not in caplog.text


def test_produccion_exige_secretos_y_smtp(entorno):
    entorno.setenv("APP_ENV", "production")
    entorno.delenv("JWT_SECRET", raising=False)
    sin_secretos = ajustes()
    with pytest.raises(RuntimeError, match="JWT_SECRET"):
        sin_secretos.validar()

    entorno.setenv("JWT_SECRET", "a" * 40)
    entorno.setenv("CODE_SECRET", "b" * 40)
    ajustes.cache_clear()
    sin_smtp = ajustes()
    with pytest.raises(RuntimeError, match="SMTP"):
        sin_smtp.validar()


def test_arranque_y_cabeceras_de_seguridad():
    with TestClient(app) as cliente:
        respuesta = cliente.get("/api/v1/cuenta")

    assert respuesta.headers["cache-control"] == "no-store"
    assert respuesta.headers["x-content-type-options"] == "nosniff"
