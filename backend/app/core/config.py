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
    r2_cuenta: str = ""
    r2_acceso: str = ""
    r2_secreto: str = ""
    r2_bucket: str = ""
    r2_url_publica: str = ""
    recorte_clave: str = ""  # POOF_API_KEY
    recorte_tamano: str = "medium"
    groq_clave: str = ""  # GROQ_API_KEY: autorrelleno de «Publicar» con IA
    groq_modelo: str = "qwen/qwen3.8-27b"  # GROQ_MODEL: debe aceptar imágenes y modo JSON
    url_panel: str = ""  # PANEL_URL: enlace a los reportes en los correos a los administradores
    r2_region: str = "auto"  # R2_REGION: Cloudflare R2 usa siempre «auto»
    correo_soporte: str = "akampar@akampar.com"  # SUPPORT_EMAIL: a dónde escribir si una sanción es un error
    vapid_publica: str = ""  # VAPID_PUBLIC_KEY: notificaciones push (python -m app.notificaciones.claves)
    vapid_privada: str = ""  # VAPID_PRIVATE_KEY
    geo_url: str = "https://nominatim.openstreetmap.org"  # GEOCODER_URL: búsqueda de direcciones
    # GEOCODER_USER_AGENT: el servidor público exige identificar la aplicación.
    geo_agente: str = "marketplace-app/1.0"
    # Solo desarrollo: permite repetir flujos (recuperar contraseña, ingresar) sin chocar con los límites.
    limites_apagados: bool = False

    @property
    def r2_configurado(self) -> bool:
        return all((self.r2_cuenta, self.r2_acceso, self.r2_secreto, self.r2_bucket, self.r2_url_publica))

    @property
    def push_configurado(self) -> bool:
        return bool(self.vapid_publica and self.vapid_privada)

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
        r2_cuenta=os.getenv("R2_ACCOUNT_ID", ""),
        r2_acceso=os.getenv("R2_ACCESS_KEY_ID", ""),
        r2_secreto=os.getenv("R2_SECRET_ACCESS_KEY", ""),
        r2_bucket=os.getenv("R2_BUCKET", ""),
        r2_url_publica=os.getenv("R2_PUBLIC_URL", "").strip().rstrip("/"),
        recorte_clave=os.getenv("POOF_API_KEY", "").strip(),
        recorte_tamano=os.getenv("RECORTE_TAMANO", "medium").strip() or "medium",
        groq_clave=os.getenv("GROQ_API_KEY", "").strip(),
        groq_modelo=os.getenv("GROQ_MODEL", "").strip() or "qwen/qwen3.8-27b",
        url_panel=os.getenv("PANEL_URL", "").strip().rstrip("/"),
        r2_region=os.getenv("R2_REGION", "").strip() or "auto",
        correo_soporte=os.getenv("SUPPORT_EMAIL", "").strip() or "akampar@akampar.com",
        vapid_publica=os.getenv("VAPID_PUBLIC_KEY", "").strip(),
        vapid_privada=os.getenv("VAPID_PRIVATE_KEY", "").strip(),
        geo_url=os.getenv("GEOCODER_URL", "").strip().rstrip("/") or "https://nominatim.openstreetmap.org",
        geo_agente=os.getenv("GEOCODER_USER_AGENT", "").strip() or "marketplace-app/1.0",
        limites_apagados=os.getenv("LIMITES_APAGADOS") == "1" and os.getenv("APP_ENV", "development") != "production",
    )
