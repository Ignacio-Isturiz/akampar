"""Entrar con Google o Apple: el backend verifica el token que entrega cada uno."""

import logging
from datetime import timedelta
from functools import lru_cache

import httpx
import jwt
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import registro
from app.core import security as seg
from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.identidad import esquemas, limites, sesiones
from app.identidad.modelos import Identidad, Usuario
from app.notificaciones.servicio import dar_bienvenida

log = logging.getLogger("uvicorn.error")

APPLE = "https://appleid.apple.com"
PROVEEDORES = {
    "google": ("https://www.googleapis.com/oauth2/v3/certs", ["https://accounts.google.com", "accounts.google.com"]),
    "apple": (f"{APPLE}/auth/keys", [APPLE]),
}


@lru_cache
def _claves(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url)


def _clave_publica(url: str, token: str):
    return _claves(url).get_signing_key_from_jwt(token).key


def _audiencias(proveedor: str) -> tuple[str, ...]:
    cfg = ajustes()
    ids = cfg.google_client_ids if proveedor == "google" else cfg.apple_client_ids
    if not ids:
        raise ErrorApi(503, "Esta forma de ingreso todavía no está disponible.", "proveedor_no_configurado")
    return ids


def _invalido() -> ErrorApi:
    return ErrorApi(401, "No pudimos validar tu cuenta. Inténtalo de nuevo.", "token_social_invalido")


def verificar_token(proveedor: str, token: str, nonce: str | None) -> dict:
    audiencias = _audiencias(proveedor)
    url, emisores = PROVEEDORES[proveedor]
    try:
        datos = jwt.decode(
            token,
            _clave_publica(url, token),
            algorithms=["RS256"],
            audience=list(audiencias),
            issuer=emisores,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.PyJWTError as error:
        raise _invalido() from error
    if nonce and datos.get("nonce") != nonce:
        raise _invalido()
    return datos


def _correo_verificado(datos: dict) -> str:
    # Apple envía `email_verified` como texto.
    if not datos.get("email") or str(datos.get("email_verified")).lower() != "true":
        raise _invalido()
    return str(datos["email"]).lower()


def _usuario_para(db: Session, datos: dict, peticion: esquemas.Social) -> Usuario:
    direccion = _correo_verificado(datos)
    usuario = db.scalar(select(Usuario).where(Usuario.correo == direccion))
    if usuario:
        return usuario
    nombre = peticion.nombre or str(datos.get("name") or direccion.split("@")[0])[:60]
    usuario = Usuario(correo=direccion, nombre=nombre, acepto_terminos_en=seg.ahora())
    db.add(usuario)
    db.flush()
    dar_bienvenida(db, usuario.id)
    return usuario


def entrar(db: Session, proveedor: str, peticion: esquemas.Social, ip: str) -> sesiones.Credenciales:
    limites.consumir(db, (limites.PETICION_IP, ip))
    datos = verificar_token(proveedor, peticion.id_token, peticion.nonce)
    consulta = select(Identidad).where(Identidad.proveedor == proveedor, Identidad.sujeto == datos["sub"])
    identidad = db.scalar(consulta)
    if identidad:
        usuario = db.get(Usuario, identidad.usuario_id)
    else:
        usuario = _usuario_para(db, datos, peticion)
        identidad = Identidad(usuario_id=usuario.id, proveedor=proveedor, sujeto=datos["sub"])
        db.add(identidad)
    if proveedor == "apple" and peticion.codigo_autorizacion:
        guardar_token_apple(identidad, peticion.codigo_autorizacion, str(datos["aud"]))
    return sesiones.abrir(db, usuario)


def _credenciales_apple(client_id: str) -> dict[str, str] | None:
    cfg = ajustes()
    if not (cfg.apple_team_id and cfg.apple_key_id and cfg.apple_clave_privada):
        return None
    emitido = seg.ahora()
    datos = {
        "iss": cfg.apple_team_id,
        "iat": emitido,
        "exp": emitido + timedelta(minutes=5),
        "aud": APPLE,
        "sub": client_id,
    }
    firmado = jwt.encode(datos, cfg.apple_clave_privada, algorithm="ES256", headers={"kid": cfg.apple_key_id})
    return {"client_id": client_id, "client_secret": firmado}


def _llamar_apple(ruta: str, datos: dict[str, str]) -> httpx.Response | None:
    try:
        respuesta = httpx.post(f"{APPLE}/auth/{ruta}", data=datos, timeout=10)
        respuesta.raise_for_status()
    except httpx.HTTPError as error:
        registro.fallo(log, "Apple no respondió a %s: %s", error, ruta)
        return None
    return respuesta


def guardar_token_apple(identidad: Identidad, codigo: str, client_id: str) -> None:
    """Cambia el código de autorización por el token que luego permite revocar el acceso."""
    credenciales = _credenciales_apple(client_id)
    if not credenciales:
        return
    respuesta = _llamar_apple("token", {**credenciales, "code": codigo, "grant_type": "authorization_code"})
    if respuesta and (renovacion := respuesta.json().get("refresh_token")):
        identidad.token_revocacion = seg.cifrar(f"{client_id}\n{renovacion}")


def revocar(identidad: Identidad) -> None:
    """Apple exige revocar el token al borrar la cuenta."""
    if identidad.proveedor != "apple" or not identidad.token_revocacion:
        return
    client_id, renovacion = seg.descifrar(identidad.token_revocacion).split("\n", 1)
    credenciales = _credenciales_apple(client_id)
    datos = {**(credenciales or {}), "token": renovacion, "token_type_hint": "refresh_token"}
    if not credenciales or not _llamar_apple("revoke", datos):
        mensaje = "No pudimos desvincular tu cuenta de Apple. Inténtalo en unos minutos."
        raise ErrorApi(502, mensaje, "apple_no_revocado")
