"""Cálculos de ubicación sin base de datos: zona pública, distancias y límites del país.

La zona pública sale de una cuadrícula fija: el mismo lugar da siempre la misma zona, así que no
se puede promediar entre publicaciones para hallar el punto exacto. Las distancias se calculan
contra esa zona, nunca contra el punto exacto.
"""

from math import asin, cos, floor, radians, sin, sqrt

KM_POR_GRADO_LAT = 110.574
KM_POR_GRADO_LON = 111.320  # en el ecuador; se multiplica por cos(latitud)
RADIO_MAXIMO_KM = 5  # nadie ve en Inicio ni en Buscar nada más lejos

# Con barrio (zona urbana) cuadros de 1 km; sin barrio (rural), de 3 km.
CUADRO_URBANO_KM = 1.0
CUADRO_RURAL_KM = 3.0

# Rectángulo que contiene a Colombia, con San Andrés. Aproximado: roza a los países vecinos.
LATITUDES = (-4.3, 13.6)
LONGITUDES = (-81.9, -66.8)


def en_colombia(lat: float, lon: float) -> bool:
    return LATITUDES[0] <= lat <= LATITUDES[1] and LONGITUDES[0] <= lon <= LONGITUDES[1]


def cuadro_km(urbano: bool) -> float:
    return CUADRO_URBANO_KM if urbano else CUADRO_RURAL_KM


def radio_visible_m(urbano: bool) -> int:
    """Radio del círculo que se dibuja: cubre todo el cuadro, así el punto exacto siempre queda dentro."""
    return round(cuadro_km(urbano) * 1000 * sqrt(2) / 2)


def publica(lat: float, lon: float, urbano: bool = True) -> tuple[float, float]:
    """El centro del cuadro donde cae el punto."""
    lado = cuadro_km(urbano)
    paso_lat = lado / KM_POR_GRADO_LAT
    centro_lat = (floor(lat / paso_lat) + 0.5) * paso_lat
    paso_lon = lado / (KM_POR_GRADO_LON * cos(radians(centro_lat)))
    centro_lon = (floor(lon / paso_lon) + 0.5) * paso_lon
    return round(centro_lat, 6), round(centro_lon, 6)


def distancia_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distancia en línea recta (haversine)."""
    a = (
        sin(radians(lat2 - lat1) / 2) ** 2
        + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lon2 - lon1) / 2) ** 2
    )
    return 2 * 6371 * asin(sqrt(a))
