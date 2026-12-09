"""Errores de negocio con formato único: `{"detail": "...", "codigo": "..."}`."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class ErrorApi(Exception):
    def __init__(self, status: int, mensaje: str, codigo: str | None = None, **extra: str | int | None):
        super().__init__(mensaje)
        self.status = status
        self.cuerpo = {"detail": mensaje, "codigo": codigo, **extra}
        self.cabeceras = {"Retry-After": str(extra["reintentarEn"])} if "reintentarEn" in extra else None


def _error_api(_: Request, error: ErrorApi) -> JSONResponse:
    return JSONResponse(error.cuerpo, status_code=error.status, headers=error.cabeceras)


def _error_validacion(_: Request, error: RequestValidationError) -> JSONResponse:
    # No se devuelve la entrada recibida: podría contener contraseñas.
    campos = sorted({str(e["loc"][-1]) for e in error.errors()})
    return JSONResponse(
        {"detail": "Revisa los datos enviados.", "codigo": "datos_invalidos", "campos": campos}, status_code=422
    )


def registrar_errores(app: FastAPI) -> None:
    app.add_exception_handler(ErrorApi, _error_api)
    app.add_exception_handler(RequestValidationError, _error_validacion)
