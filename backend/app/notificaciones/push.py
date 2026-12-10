"""Envío por Web Push (VAPID): navegadores de escritorio, Android e iPhone con la web instalada."""

import logging
from dataclasses import dataclass
from urllib.parse import urlsplit

from pywebpush import WebPushException, webpush

from app.core.config import ajustes

log = logging.getLogger("uvicorn.error")

# Si el teléfono está apagado, el servicio de push guarda el aviso hasta tres días.
SEGUNDOS_VIDA = 3 * 24 * 3600

# Solo se envía a servicios de push conocidos: la dirección la manda el navegador y el servidor le hace un
# POST, así que sin esta lista cualquiera podría hacer que el API llame a una URL suya (SSRF).
SERVICIOS = ("fcm.googleapis.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com")


@dataclass(frozen=True)
class Destino:
    id: str
    endpoint: str
    p256dh: str
    auth: str


def endpoint_permitido(url: str) -> bool:
    try:
        partes = urlsplit(url)
        puerto = partes.port
    except ValueError:
        return False
    host = (partes.hostname or "").lower()
    conocido = any(host == s or host.endswith(f".{s}") for s in SERVICIOS)
    return partes.scheme == "https" and puerto in (None, 443) and conocido


def _enviar(destino: Destino, carga: str) -> bool:
    """False si el navegador ya no tiene la suscripción (404/410) y hay que borrarla."""
    cfg = ajustes()
    try:
        webpush(
            subscription_info={"endpoint": destino.endpoint, "keys": {"p256dh": destino.p256dh, "auth": destino.auth}},
            data=carga,
            vapid_private_key=cfg.vapid_privada,
            vapid_claims={"sub": f"mailto:{cfg.correo_soporte}"},  # pywebpush modifica el diccionario
            ttl=SEGUNDOS_VIDA,
            timeout=10,
        )
    except WebPushException as error:
        estado = getattr(error.response, "status_code", None)
        if estado in (404, 410):
            return False
        # Sin la dirección en el registro: identifica el navegador de una persona.
        log.warning("No se pudo enviar un aviso push (estado %s).", estado)
    except (OSError, ValueError) as error:
        log.warning("No se pudo enviar un aviso push: %s", type(error).__name__)
    return True


def enviar(destinos: list[Destino], carga: str) -> list[str]:
    """Envía a todos y devuelve los ids de las suscripciones que ya no existen."""
    return [d.id for d in destinos if not _enviar(d, carga)]
