"""Fotos en Cloudflare R2 (API compatible con S3).

Las fotos NO pasan por el API: el cliente las sube directo con una URL firmada de un solo uso, y el API
solo comprueba que el objeto exista y cumpla los límites antes de aceptarlo en una publicación.
"""

import logging
from functools import lru_cache

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from app.core.config import ajustes
from app.core.errors import ErrorApi

log = logging.getLogger(__name__)

TIPOS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
MAX_BYTES = 5 * 1024 * 1024
# La clave lleva un identificador aleatorio y nunca se reescribe: el navegador y el CDN pueden guardarla un año.
CACHE = "public, max-age=31536000, immutable"
VIGENCIA_FIRMA = 120  # segundos: corta, para que la clave no se pueda reescribir tras publicar


@lru_cache
def _cliente():
    cfg = ajustes()
    return boto3.client(
        "s3",
        endpoint_url=f"https://{cfg.r2_cuenta}.r2.cloudflarestorage.com",
        aws_access_key_id=cfg.r2_acceso,
        aws_secret_access_key=cfg.r2_secreto,
        region_name="auto",
        config=Config(signature_version="s3v4", retries={"max_attempts": 2}, connect_timeout=5, read_timeout=10),
    )


def _exigir_configurado() -> None:
    if not ajustes().r2_configurado:
        log.error("Almacenamiento de fotos sin configurar (R2_*).")
        raise ErrorApi(503, "Las fotos no están disponibles por ahora. Inténtalo más tarde.", "almacenamiento")


def firmar_subida(clave: str, tipo: str, tamano: int) -> dict:
    """URL firmada para un PUT que debe llevar exactamente este tipo y este tamaño."""
    _exigir_configurado()
    url = _cliente().generate_presigned_url(
        "put_object",
        Params={
            "Bucket": ajustes().r2_bucket,
            "Key": clave,
            "ContentType": tipo,
            "ContentLength": tamano,
            "CacheControl": CACHE,
        },
        ExpiresIn=VIGENCIA_FIRMA,
    )
    return {"url": url, "cabeceras": {"Content-Type": tipo, "Cache-Control": CACHE}}


def existe(clave: str) -> bool:
    """El objeto está subido, es una imagen permitida y no excede el tamaño máximo."""
    _exigir_configurado()
    try:
        cabecera = _cliente().head_object(Bucket=ajustes().r2_bucket, Key=clave)
    except ClientError:
        return False
    except BotoCoreError as error:
        log.error("No se pudo consultar R2: %s", type(error).__name__)
        raise ErrorApi(
            503, "Las fotos no están disponibles por ahora. Inténtalo más tarde.", "almacenamiento"
        ) from error
    return cabecera.get("ContentType") in TIPOS and 0 < cabecera.get("ContentLength", 0) <= MAX_BYTES


def leer(clave: str) -> bytes:
    """Contenido de un objeto ya subido (ya validado con `existe`)."""
    _exigir_configurado()
    try:
        return _cliente().get_object(Bucket=ajustes().r2_bucket, Key=clave)["Body"].read()
    except (BotoCoreError, ClientError) as error:
        log.error("No se pudo leer de R2: %s", type(error).__name__)
        raise ErrorApi(
            503, "Las fotos no están disponibles por ahora. Inténtalo más tarde.", "almacenamiento"
        ) from error


def guardar(clave: str, contenido: bytes, tipo: str) -> None:
    _exigir_configurado()
    try:
        _cliente().put_object(
            Bucket=ajustes().r2_bucket, Key=clave, Body=contenido, ContentType=tipo, CacheControl=CACHE
        )
    except (BotoCoreError, ClientError) as error:
        log.error("No se pudo guardar en R2: %s", type(error).__name__)
        raise ErrorApi(
            503, "Las fotos no están disponibles por ahora. Inténtalo más tarde.", "almacenamiento"
        ) from error


def borrar(claves: list[str]) -> None:
    """Quita las fotos. Un fallo no deshace lo ya hecho: quedan huérfanas, sin dato personal alguno."""
    if not claves or not ajustes().r2_configurado:
        return
    try:
        for i in range(0, len(claves), 1000):
            lote = [{"Key": c} for c in claves[i : i + 1000]]
            _cliente().delete_objects(Bucket=ajustes().r2_bucket, Delete={"Objects": lote, "Quiet": True})
    except (BotoCoreError, ClientError) as error:
        log.error("No se pudieron borrar fotos de R2: %s", type(error).__name__)


def url_publica(clave: str) -> str:
    return f"{ajustes().r2_url_publica}/{clave}"
