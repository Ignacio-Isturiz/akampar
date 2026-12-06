"""Recorte del fondo de las fotos con poof.bg. La llave vive solo en el servidor."""

import logging

import httpx

from app.core.config import ajustes
from app.core.errors import ErrorApi

log = logging.getLogger(__name__)
URL = "https://api.poof.bg/v1/remove"
FORMATO = "webp"  # conserva la transparencia y pesa mucho menos que PNG
MAX_BYTES = 8 * 1024 * 1024


def configurado() -> bool:
    return bool(ajustes().recorte_clave)


def _fallo(motivo: str) -> ErrorApi:
    log.error("Recorte de fondo: %s", motivo)
    return ErrorApi(502, "No pudimos recortar la foto. Se usará la original.", "recorte")


def quitar_fondo(imagen: bytes) -> bytes:
    """WebP con el producto sobre fondo transparente."""
    if not configurado():
        raise ErrorApi(503, "El recorte de fondo no está disponible por ahora.", "recorte")
    try:
        respuesta = httpx.post(
            URL,
            headers={"x-api-key": ajustes().recorte_clave},
            files={"file": ("foto", imagen)},
            data={"format": FORMATO, "size": ajustes().recorte_tamano},
            timeout=30,
        )
    except httpx.HTTPError as error:
        raise _fallo(type(error).__name__) from error
    if respuesta.status_code != 200:
        # 401/403 llave o plan, 402 sin créditos del mes, 429 demasiadas por minuto, 422 imagen ilegible.
        raise _fallo(f"HTTP {respuesta.status_code}")
    tipo = respuesta.headers.get("content-type", "")
    if tipo != f"image/{FORMATO}" or not 0 < len(respuesta.content) <= MAX_BYTES:
        raise _fallo("respuesta inesperada")
    return respuesta.content
