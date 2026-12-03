"""Hash de contraseñas, códigos y tokens. Solo librerías probadas: nada de criptografía propia."""

import base64
import hashlib
import hmac
import secrets
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.fernet import Fernet

from app.core.config import ajustes

DURACION_ACCESO = timedelta(minutes=15)

_hasher = PasswordHasher()  # Argon2id con los parámetros recomendados por la librería
# Se verifica contra este hash cuando la cuenta no existe, para que el tiempo de respuesta no lo revele.
_HASH_FICTICIO = _hasher.hash(secrets.token_urlsafe(32))


def ahora() -> datetime:
    return datetime.now(UTC)


def hash_contrasena(contrasena: str) -> str:
    return _hasher.hash(contrasena)


def verificar_contrasena(hash_guardado: str | None, contrasena: str) -> bool:
    try:
        _hasher.verify(hash_guardado or _HASH_FICTICIO, contrasena)
    except (VerificationError, InvalidHashError):
        return False
    return hash_guardado is not None


def nuevo_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Para tokens aleatorios de 256 bits basta SHA-256: no se pueden adivinar por fuerza bruta."""
    return hashlib.sha256(token.encode()).hexdigest()


def nuevo_codigo() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_codigo(codigo: str, contexto: str) -> str:
    """HMAC con secreto del servidor: 6 dígitos sin secreto se romperían al instante si se filtra la base."""
    clave = ajustes().codigo_secreto.encode()
    return hmac.new(clave, f"{contexto}:{codigo}".encode(), hashlib.sha256).hexdigest()


def codigo_coincide(esperado: str, codigo: str, contexto: str) -> bool:
    return hmac.compare_digest(esperado, hash_codigo(codigo, contexto))


def crear_token_acceso(usuario_id: str, sesion_id: str) -> str:
    emitido = ahora()
    datos = {"sub": usuario_id, "sid": sesion_id, "iat": emitido, "exp": emitido + DURACION_ACCESO}
    return jwt.encode(datos, ajustes().jwt_secreto, algorithm="HS256")


def leer_token_acceso(token: str) -> tuple[str, str] | None:
    try:
        datos = jwt.decode(
            token, ajustes().jwt_secreto, algorithms=["HS256"], options={"require": ["sub", "sid", "exp"]}
        )
    except jwt.InvalidTokenError:
        return None
    return datos["sub"], datos["sid"]


def _cifrador() -> Fernet:
    clave = hashlib.sha256(f"cifrado:{ajustes().jwt_secreto}".encode()).digest()
    return Fernet(base64.urlsafe_b64encode(clave))


def cifrar(texto: str) -> str:
    """Para lo que hay que poder recuperar (token de revocación de Apple)."""
    return _cifrador().encrypt(texto.encode()).decode()


def descifrar(texto: str) -> str:
    return _cifrador().decrypt(texto.encode()).decode()
