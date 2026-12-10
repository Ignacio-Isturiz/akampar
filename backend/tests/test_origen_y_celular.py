"""El primer arranque: de dónde llega la gente (anónimo) y el celular que exige la cuenta."""

import pytest
from sqlalchemy import select

from app.identidad.modelos import Origen, Usuario
from tests.conftest import PANEL, autorizacion, cabecera_de

ORIGEN = "/api/v1/origen"
CELULAR = "/api/v1/cuenta/celular"


def test_la_respuesta_se_guarda_sin_identificar_a_nadie(cliente, db):
    assert cliente.post(ORIGEN, json={"canal": "tiktok", "plataforma": "ios"}).status_code == 204

    fila = db.scalar(select(Origen))
    assert (fila.canal, fila.plataforma) == ("tiktok", "ios")
    assert set(Origen.__table__.columns.keys()) == {"id", "canal", "plataforma", "creado_en"}


def test_solo_se_aceptan_los_canales_de_la_lista(cliente):
    assert cliente.post(ORIGEN, json={"canal": "radio", "plataforma": "ios"}).status_code == 422


def test_el_panel_cuenta_por_canal(cliente, panel):
    for canal in ["amigo", "instagram", "amigo"]:
        cliente.post(ORIGEN, json={"canal": canal, "plataforma": "android"})

    conteo = cliente.get(f"{PANEL}/origenes", headers=autorizacion(panel)).json()

    assert conteo == [{"canal": "amigo", "total": 2}, {"canal": "instagram", "total": 1}]
    assert cliente.get(f"{PANEL}/origenes").status_code == 401


def test_guardar_el_celular(cliente, ana, db):
    usuario = db.get(Usuario, ana["id"])
    usuario.telefono = None
    db.commit()

    respuesta = cliente.put(CELULAR, json={"telefono": "3109876543"}, headers=cabecera_de(ana))

    assert respuesta.json()["telefono"] == "3109876543"


@pytest.mark.parametrize("telefono", ["", "123", "2001234567"])
def test_un_celular_mal_escrito_se_rechaza(cliente, ana, telefono):
    assert cliente.put(CELULAR, json={"telefono": telefono}, headers=cabecera_de(ana)).status_code == 422
