"""Caché HTTP de las lecturas públicas: ETag para revalidar barato y Cache-Control para el CDN y el navegador."""

import hashlib

from fastapi import Request, Response
from pydantic import BaseModel


def _etiquetas(cabecera: str) -> set[str]:
    """Valores de `If-None-Match`: varios separados por comas y, a veces, con prefijo débil `W/`."""
    return {v.strip().removeprefix("W/") for v in cabecera.split(",") if v.strip()}


def respuesta_cacheable(request: Request, cuerpo: BaseModel | list[BaseModel], segundos: int) -> Response:
    """JSON con ETag. Si el cliente ya tiene esa versión responde 304 sin cuerpo.

    Solo para datos iguales para todos: nunca para nada que dependa de quién pregunta.
    """
    if isinstance(cuerpo, list):
        contenido = "[" + ",".join(item.model_dump_json(by_alias=True) for item in cuerpo) + "]"
    else:
        contenido = cuerpo.model_dump_json(by_alias=True)
    etag = f'"{hashlib.sha256(contenido.encode()).hexdigest()[:32]}"'
    cabeceras = {"ETag": etag, "Cache-Control": f"public, max-age={segundos}, stale-while-revalidate={segundos}"}
    if etag in _etiquetas(request.headers.get("if-none-match", "")):
        return Response(status_code=304, headers=cabeceras)
    return Response(contenido, media_type="application/json", headers=cabeceras)
