"""Envío de correos por SMTP con TLS. En desarrollo, sin credenciales, el mensaje sale en la consola."""

import logging
import smtplib
import ssl
from dataclasses import dataclass
from email.message import EmailMessage

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.core import registro
from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.identidad import limites

log = logging.getLogger("uvicorn.error")


@dataclass(frozen=True)
class Mensaje:
    asunto: str
    texto: str


def mensaje_codigo(codigo: str, para_que: str) -> Mensaje:
    return Mensaje(
        f"{codigo} es tu código de Akampar",
        f"Tu código para {para_que} es: {codigo}\n\nVence en 10 minutos. No lo compartas con nadie.\n"
        "Si no lo pediste, puedes ignorar este mensaje.",
    )


CUENTA_EXISTENTE = Mensaje(
    "Ya tienes una cuenta en Akampar",
    "Alguien intentó crear una cuenta con este correo, pero ya tienes una.\n\n"
    "Si fuiste tú, inicia sesión o usa «¿Olvidaste tu contraseña?». Si no, ignora este mensaje.",
)


ACCESO_AL_PANEL = Mensaje(
    "Tienes acceso al panel de Akampar",
    "Te dieron acceso de administrador al panel de Akampar.\n\n"
    "Para crear tu contraseña, abre Akampar, entra a «Ingresar», toca «¿Olvidaste tu contraseña?» "
    "y escribe este correo. Con esa contraseña podrás entrar al panel.\n\n"
    "Si no esperabas este mensaje, ignóralo.",
)


def enviar(destino: str, mensaje: Mensaje) -> None:
    cfg = ajustes()
    if not cfg.smtp_contrasena:
        if cfg.produccion:
            log.error("Correo sin enviar: falta SMTP_PASSWORD.")
        else:
            log.warning("[correo simulado] para %s\n%s\n%s", destino, mensaje.asunto, mensaje.texto)
        return
    correo = EmailMessage()
    correo["Subject"] = mensaje.asunto
    correo["From"] = f"Akampar <{cfg.correo_remitente}>"
    correo["To"] = destino
    correo.set_content(mensaje.texto)
    try:
        with smtplib.SMTP(cfg.smtp_host, cfg.smtp_puerto, timeout=20) as smtp:
            contexto = ssl.create_default_context()
            # Explícito: sin certificado válido para ese servidor no se envían credenciales.
            contexto.check_hostname = True
            contexto.verify_mode = ssl.CERT_REQUIRED
            smtp.starttls(context=contexto)
            smtp.login(cfg.smtp_usuario, cfg.smtp_contrasena)
            smtp.send_message(correo)
    except (OSError, smtplib.SMTPException) as error:
        # Sin dirección ni contenido en el registro: son datos personales.
        registro.fallo(log, "No se pudo enviar un correo: %s", error)


def reservar(db: Session) -> None:
    """Se llama antes de saber si la cuenta existe, para responder igual en ambos casos."""
    if not limites.reservar_envio_diario(db, ajustes().correos_max_dia):
        raise ErrorApi(503, "No podemos enviar más correos por hoy. Inténtalo mañana.", "limite_correos")


def programar(tareas: BackgroundTasks, destino: str, mensaje: Mensaje) -> None:
    """Se envía después de responder: el tiempo de respuesta no revela si hubo envío."""
    tareas.add_task(enviar, destino, mensaje)
