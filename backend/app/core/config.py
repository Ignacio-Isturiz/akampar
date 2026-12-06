"""Configuración leída de variables de entorno (ver `.env.example`)."""

import os
from dataclasses import dataclass
from functools import lru_cache

# Solo para desarrollo local y pruebas; en producción `validar` obliga a definir secretos propios.
_VALOR_DEV = "solo-desarrollo-cambiar-en-produccion"


def _lista(nombre: str) -> tuple[str, ...]:
    return tuple(v.strip() for v in os.getenv(nombre, "").split(",") if v.strip())


@dataclass(frozen=True)
class Ajustes:
    entorno: str
    jwt_secreto: str
    codigo_secreto: str
    smtp_host: str
    smtp_puerto: int
    smtp_usuario: str
    smtp_contrasena: str
    correo_remitente: str
    correos_max_dia: int
    google_client_ids: tuple[str, ...]
    apple_client_ids: tuple[str, ...]
    apple_team_id: str
    apple_key_id: str
    apple_clave_privada: str
    origenes_extra: tuple[str, ...] = ()

    @property
    def produccion(self) -> bool:
        return self.entorno == "production"

    def validar(self) -> None:
        """Impide arrancar en producción con valores de desarrollo."""
        if not self.produccion:
            return
        secretos = (self.jwt_secreto, self.codigo_secreto)
        if any(s == _VALOR_DEV or len(s) < 32 for s in secretos):
            raise RuntimeError("Define JWT_SECRET y CODE_SECRET (32 caracteres o más) en producción.")
        if not (self.smtp_usuario and self.smtp_contrasena):
            raise RuntimeError("Define SMTP_USER y SMTP_PASSWORD en producción.")


@lru_cache
def ajustes() -> Ajustes:
    usuario_smtp = os.getenv("SMTP_USER", "")
    return Ajustes(
        entorno=os.getenv("APP_ENV", "development"),
        jwt_secreto=os.getenv("JWT_SECRET") or _VALOR_DEV,
        codigo_secreto=os.getenv("CODE_SECRET") or _VALOR_DEV,
        smtp_host=os.getenv("SMTP_HOST", "smtp.gmail.com"),
        smtp_puerto=int(os.getenv("SMTP_PORT", "587")),
        smtp_usuario=usuario_smtp,
        # Google muestra la contraseña de aplicación en bloques separados por espacios.
        smtp_contrasena=os.getenv("SMTP_PASSWORD", "").replace(" ", ""),
        correo_remitente=os.getenv("MAIL_FROM") or usuario_smtp,
        correos_max_dia=int(os.getenv("MAIL_DAILY_LIMIT", "400")),
        google_client_ids=_lista("GOOGLE_CLIENT_IDS"),
        apple_client_ids=_lista("APPLE_CLIENT_IDS"),
        apple_team_id=os.getenv("APPLE_TEAM_ID", ""),
        apple_key_id=os.getenv("APPLE_KEY_ID", ""),
        apple_clave_privada=os.getenv("APPLE_PRIVATE_KEY", "").replace("\\n", "\n"),
        origenes_extra=tuple(o.rstrip("/") for o in _lista("CORS_ORIGINS")),
    )
