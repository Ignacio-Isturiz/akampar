"""Buscar direcciones y nombrar un punto con Nominatim (OpenStreetMap).

Las consultas salen del servidor, así el proveedor no ve la IP ni la cuenta de la persona. El servidor
público admite una petición por segundo: se espacian y se recuerdan. Con más tráfico hay que apuntar
`GEOCODER_URL` a un servicio de pago o propio.
"""

import logging
import re
import threading
import time

import httpx

from app.core import registro
from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.ubicacion import esquemas

log = logging.getLogger(__name__)

PAUSA_S = 1.0
MAX_RECUERDOS = 500
_candado = threading.Lock()
_ultima = 0.0
_recuerdos: dict[tuple, object] = {}


def vaciar() -> None:
    _recuerdos.clear()


def _pedir(ruta: str, parametros: dict) -> object:
    llave = (ruta, *sorted(parametros.items()))
    if llave in _recuerdos:
        return _recuerdos[llave]
    global _ultima
    with _candado:
        if (espera := _ultima + PAUSA_S - time.monotonic()) > 0:
            time.sleep(espera)
        _ultima = time.monotonic()
    comunes = {"format": "jsonv2", "addressdetails": 1, "accept-language": "es"}
    try:
        respuesta = httpx.get(
            f"{ajustes().geo_url}/{ruta}",
            params=comunes | parametros,
            headers={"User-Agent": ajustes().geo_agente},
            timeout=8,
        )
        respuesta.raise_for_status()
        datos = respuesta.json()
    except (httpx.HTTPError, ValueError) as error:
        registro.fallo(log, "Geocodificador: %s", error)
        mensaje = "No pudimos buscar la dirección. Mueve el mapa hasta el lugar."
        raise ErrorApi(503, mensaje, "geocodificador") from error
    if len(_recuerdos) >= MAX_RECUERDOS:
        _recuerdos.clear()
    _recuerdos[llave] = datos
    return datos


def _primero(direccion: dict, *claves: str) -> str | None:
    for clave in claves:
        if valor := str(direccion.get(clave) or "").strip():
            return valor[:80]
    return None


def _lugar(dato: dict) -> esquemas.Lugar | None:
    direccion = dato.get("address") or {}
    municipio = _primero(direccion, "city", "town", "municipality", "village", "county")
    # OpenStreetMap llama así al casco urbano de varias ciudades; la gente dice solo «Medellín».
    municipio = (municipio or "").removeprefix("Perímetro Urbano ")
    if len(municipio) < 2:
        return None
    barrio = _primero(direccion, "neighbourhood", "suburb", "quarter", "city_district", "hamlet")
    # «Comuna 10 - La Candelaria» → «La Candelaria»: el número no le dice nada a nadie.
    barrio = re.sub(r"^Comuna \d+ - ", "", barrio) if barrio else None
    if barrio and len(barrio) < 2:
        barrio = None
    departamento = _primero(direccion, "state")
    try:
        lat, lon = float(dato["lat"]), float(dato["lon"])
    except KeyError, TypeError, ValueError:
        return None
    nombre = str(dato.get("name") or "").strip()[:80] or barrio or municipio
    partes = [p for p in (barrio, municipio, departamento) if p and p != nombre]
    return esquemas.Lugar(
        lat=lat,
        lon=lon,
        nombre=nombre,
        detalle=", ".join(partes),
        via=_primero(direccion, "road", "pedestrian"),
        barrio=barrio,
        municipio=municipio,
        departamento=departamento,
    )


def buscar(texto: str) -> list[esquemas.Lugar]:
    # El mapa casi no conoce números de casa en Colombia: «Calle 10 # 43-20» se busca como «Calle 10».
    partes = (p.split("#")[0].rstrip() if "#" in p else p for p in texto.split(","))
    texto = ",".join(partes).strip()
    datos = _pedir("search", {"q": texto, "countrycodes": "co", "limit": 6})
    filas = datos if isinstance(datos, list) else []
    return [lugar for dato in filas if (lugar := _lugar(dato))]


def nombrar(lat: float, lon: float) -> esquemas.Lugar | None:
    """Calle, barrio y municipio de un punto. Se manda redondeado a unos 10 metros."""
    datos = _pedir("reverse", {"lat": round(lat, 4), "lon": round(lon, 4), "zoom": 18})
    lugar = _lugar(datos) if isinstance(datos, dict) else None
    if not lugar:
        return None
    # El nombre que interesa es el del barrio, no el del local o la calle que haya en ese punto.
    nombre = lugar.barrio or lugar.municipio
    partes = [p for p in (lugar.municipio, lugar.departamento) if p and p != nombre]
    return lugar.model_copy(update={"lat": lat, "lon": lon, "nombre": nombre, "detalle": ", ".join(partes)})
