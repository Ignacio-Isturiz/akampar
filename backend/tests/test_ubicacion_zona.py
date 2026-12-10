"""Zona pública, distancias y búsqueda de direcciones (sin salir a internet)."""

import httpx
import pytest

from app.core.errors import ErrorApi
from app.ubicacion import geocodificador, zona

LAURELES = (6.2447, -75.5910)


@pytest.mark.parametrize("urbano", [True, False])
def test_el_punto_exacto_queda_dentro_del_circulo_publico(urbano):
    radio_km = zona.radio_visible_m(urbano) / 1000
    for paso in range(50):
        lat, lon = LAURELES[0] + paso * 0.0013, LAURELES[1] - paso * 0.0017
        centro = zona.publica(lat, lon, urbano)
        assert zona.distancia_km(lat, lon, *centro) <= radio_km + 0.01


def test_el_mismo_lugar_da_siempre_la_misma_zona():
    centro = zona.publica(*LAURELES)
    assert zona.publica(*centro) == centro
    vecino = (centro[0] + 0.001, centro[1] + 0.001)  # unos 150 m
    assert zona.publica(*vecino) == centro
    assert centro != LAURELES


def test_distancia_en_linea_recta():
    assert zona.distancia_km(4.6097, -74.0817, 6.2442, -75.5812) == pytest.approx(246, abs=5)


@pytest.mark.parametrize(
    ("lat", "lon", "dentro"),
    [(4.61, -74.08, True), (12.58, -81.70, True), (-4.21, -69.94, True), (40.4, -3.7, False), (37.3, -122.0, False)],
)
def test_limites_del_pais(lat, lon, dentro):
    assert zona.en_colombia(lat, lon) is dentro


# ------------------------------- Direcciones -------------------------------

DATO = {
    "lat": "6.2447",
    "lon": "-75.5910",
    "name": "Parque de Laureles",
    "address": {"neighbourhood": "Laureles", "city": "Medellín", "state": "Antioquia"},
}


@pytest.fixture
def proveedor(monkeypatch):
    """Sustituye la salida a internet y anota lo que se habría pedido."""
    pedidos: list[tuple[str, dict]] = []
    respuesta = {"json": [DATO], "status": 200}

    def get(url, **opciones):
        pedidos.append((url, opciones["params"]))
        return httpx.Response(respuesta["status"], json=respuesta["json"], request=httpx.Request("GET", url))

    monkeypatch.setattr(geocodificador.httpx, "get", get)
    monkeypatch.setattr(geocodificador, "PAUSA_S", 0)
    geocodificador.vaciar()
    return pedidos, respuesta


def test_buscar_solo_en_colombia_y_recordar(proveedor):
    pedidos, _ = proveedor
    lugares = geocodificador.buscar("laureles")
    geocodificador.buscar("laureles")
    assert len(pedidos) == 1
    assert pedidos[0][1]["countrycodes"] == "co"
    assert lugares[0].nombre == "Parque de Laureles"
    assert (lugares[0].barrio, lugares[0].municipio, lugares[0].departamento) == ("Laureles", "Medellín", "Antioquia")
    assert lugares[0].detalle == "Laureles, Medellín, Antioquia"


def test_nombrar_un_punto_usa_el_barrio_y_manda_coordenadas_redondeadas(proveedor):
    pedidos, respuesta = proveedor
    respuesta["json"] = DATO
    lugar = geocodificador.nombrar(6.244712345, -75.591054321)
    assert (lugar.nombre, lugar.detalle) == ("Laureles", "Medellín, Antioquia")
    assert (lugar.lat, lugar.lon) == (6.244712345, -75.591054321)
    assert (pedidos[0][1]["lat"], pedidos[0][1]["lon"]) == (6.2447, -75.5911)


def test_se_descartan_resultados_sin_municipio_o_sin_coordenadas(proveedor):
    _, respuesta = proveedor
    respuesta["json"] = [{"lat": "1", "lon": "1", "address": {}}, {"address": {"city": "Cali"}}]
    assert geocodificador.buscar("nada util") == []


def test_si_el_proveedor_falla_se_explica_que_hacer(proveedor):
    _, respuesta = proveedor
    respuesta["status"] = 503
    with pytest.raises(ErrorApi) as error:
        geocodificador.buscar("laureles")
    assert error.value.status == 503
