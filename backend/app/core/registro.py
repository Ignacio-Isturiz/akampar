"""Registro de fallos de servicios externos."""

import logging


def fallo(log: logging.Logger, mensaje: str, error: Exception, *datos: object) -> None:
    """Anota solo el tipo de error. La traza completa puede llevar datos personales (p. ej. el
    correo de un destinatario rechazado), así que no se usa `log.exception`. `mensaje` termina en %s."""
    log.error(mensaje, *datos, type(error).__name__)
