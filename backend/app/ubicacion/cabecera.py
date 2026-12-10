"""La zona de quien busca: «latitud,longitud» en una cabecera, para que no quede en URLs ni registros.

El servidor no la guarda.
"""

from typing import Annotated

from fastapi import Depends, Header, Response

from app.core.errors import ErrorApi

CABECERA = "X-Akampar-Zona"
Desde = tuple[float, float] | None


def zona_de_busqueda(x_akampar_zona: Annotated[str, Header(max_length=60)] = "") -> Desde:
    if not x_akampar_zona:
        return None
    texto_lat, _, texto_lon = x_akampar_zona.partition(",")
    try:
        lat, lon = float(texto_lat), float(texto_lon)
    except ValueError:
        lat = lon = float("nan")
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):  # NaN tampoco pasa
        raise ErrorApi(422, "La zona de búsqueda no es válida.", "zona_invalida")
    return lat, lon


ZonaDeBusqueda = Annotated[Desde, Depends(zona_de_busqueda)]


def segun_zona(respuesta: Response, desde: Desde, segundos: int) -> Response:
    """Con zona, la respuesta es de quien pregunta: no la guarda una caché compartida."""
    respuesta.headers["Vary"] = CABECERA
    if desde:
        respuesta.headers["Cache-Control"] = f"private, max-age={segundos}"
    return respuesta
