"""Reseñas tras la venta: quién califica, qué ve cada quien y cómo se modera."""

from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.security import ahora
from app.mensajeria.modelos import Oferta
from app.publicaciones.modelos import Reporte
from app.resenas.modelos import Resena
from tests.conftest import PANEL, autorizacion, cabecera_de
from tests.test_chat import CHATS, _acuerdo, beto, bici, caro  # noqa: F401

PERFILES = "/api/v1/vendedores"


@pytest.fixture
def venta(cliente, ana, beto, bici):  # noqa: F811
    """Ana le vendió la bicicleta a Beto y la entrega quedó confirmada."""
    chat = _acuerdo(cliente, ana, beto, bici)
    assert chat.confirmar(beto, chat.codigo(ana).json()["codigo"]).status_code == 204
    return chat


def _calificar(cliente, chat, quien, estrellas, texto=None):
    cuerpo = {"estrellas": estrellas, "texto": texto}
    return cliente.post(f"{CHATS}/{chat.id}/resenas", json=cuerpo, headers=cabecera_de(quien))


def _resenas(cliente, usuario_id, quien):
    return cliente.get(f"{PERFILES}/{usuario_id}/resenas", headers=cabecera_de(quien))


def _reputacion(cliente, quien) -> dict:
    return cliente.get("/api/v1/cuenta/reputacion", headers=cabecera_de(quien)).json()


def _reportar(cliente, resena_id, quien):
    cuerpo = {"motivo": "acoso"}
    return cliente.post(f"/api/v1/resenas/{resena_id}/reportes", json=cuerpo, headers=cabecera_de(quien))


def test_las_dos_partes_califican_una_vez(cliente, ana, beto, venta):  # noqa: F811
    assert venta.ver(beto)["resena"]["estado"] == "pendiente"
    assert _calificar(cliente, venta, beto, 4.5, "  Muy cumplida.  ").status_code == 204
    assert venta.ver(beto)["resena"]["estado"] == "enviada"
    assert venta.ver(ana)["resena"]["estado"] == "pendiente"
    assert _calificar(cliente, venta, beto, 1).json()["codigo"] == "ya_calificada"
    assert _calificar(cliente, venta, ana, 0).status_code == 204
    assert _reputacion(cliente, ana) == {"promedio": 4.5, "total": 1}
    assert _reputacion(cliente, beto) == {"promedio": 0.0, "total": 1}


@pytest.mark.parametrize("estrellas", [-0.5, 5.5, 4.3, None])
def test_solo_de_cero_a_cinco_en_medias(cliente, beto, venta, estrellas):  # noqa: F811
    assert _calificar(cliente, venta, beto, estrellas).status_code == 422


def test_sin_venta_confirmada_no_se_califica(cliente, ana, beto, caro, bici):  # noqa: F811
    chat = _acuerdo(cliente, ana, beto, bici)
    assert chat.ver(beto)["resena"] is None
    assert _calificar(cliente, chat, beto, 5).json()["codigo"] == "sin_venta"
    assert _calificar(cliente, chat, caro, 5).status_code == 404


def test_el_plazo_es_de_catorce_dias(cliente, beto, venta, db):  # noqa: F811
    oferta = db.scalar(select(Oferta).where(Oferta.completada_en.is_not(None)))
    oferta.completada_en = ahora() - timedelta(days=15)
    db.commit()
    assert venta.ver(beto)["resena"] is None
    assert _calificar(cliente, venta, beto, 5).json()["codigo"] == "plazo_vencido"


def test_el_comentario_prohibido_no_entra(cliente, beto, venta):  # noqa: F811
    respuesta = _calificar(cliente, venta, beto, 1, "Me ofreció una pistola")
    assert respuesta.json()["codigo"] == "contenido_prohibido"


def test_quien_la_recibe_solo_ve_el_promedio_y_nadie_ve_el_autor(cliente, ana, beto, caro, venta):  # noqa: F811
    ana_id = venta.ver(beto)["con"]["id"]
    _calificar(cliente, venta, beto, 3.5, "Llegó tarde")
    assert _resenas(cliente, ana_id, ana).json()["codigo"] == "resenas_propias"
    assert cliente.get(f"{PERFILES}/{ana_id}/resenas").status_code == 401
    (resena,) = _resenas(cliente, ana_id, caro).json()
    assert set(resena) == {"id", "estrellas", "texto", "mes"}
    assert (resena["estrellas"], resena["texto"]) == (3.5, "Llegó tarde")
    publico = cliente.get(f"{PERFILES}/{ana_id}").json()
    assert publico["reputacion"] == {"promedio": 3.5, "total": 1}
    assert "Llegó tarde" not in str(publico)


def test_se_reporta_y_el_equipo_oculta_el_comentario(cliente, ana, beto, caro, venta, panel, db):  # noqa: F811
    ana_id = venta.ver(beto)["con"]["id"]
    _calificar(cliente, venta, beto, 2, "Comentario ofensivo")
    resena_id = db.scalar(select(Resena.id))
    assert _reportar(cliente, resena_id, ana).status_code == 404
    assert _reportar(cliente, resena_id, beto).json()["codigo"] == "reporte_propio"
    assert _reportar(cliente, resena_id, caro).status_code == 204
    assert _reportar(cliente, resena_id, caro).status_code == 204
    cabecera = autorizacion(panel)
    (reporte,) = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["items"]
    assert (reporte["tipo"], reporte["vendedor"]["nombre"]) == ("resena", "Beto")
    assert reporte["resena"]["texto"] == "Comentario ofensivo"
    cuerpo = {"accion": "ocultar", "motivo": "Insulta"}
    ruta = f"{PANEL}/reportes/{reporte['id']}/resolucion"
    assert cliente.post(ruta, json=cuerpo, headers=cabecera).status_code == 204
    (resena,) = _resenas(cliente, ana_id, caro).json()
    assert (resena["texto"], resena["estrellas"]) == (None, 2.0)
    auditoria = cliente.get(f"{PANEL}/auditoria?tema=reportes", headers=cabecera).json()["items"]
    assert {"ocultar_resena", "reporte_oculta"} <= {a["accion"] for a in auditoria}


def test_borrar_la_cuenta_borra_sus_resenas(cliente, ana, beto, caro, venta, db):  # noqa: F811
    _calificar(cliente, venta, beto, 5)
    _calificar(cliente, venta, ana, 4)
    _reportar(cliente, db.scalar(select(Resena.id).where(Resena.medios == 10)), caro)
    respuesta = cliente.request(
        "DELETE", "/api/v1/cuenta", json={"contrasena": "Segura123*"}, headers=cabecera_de(beto)
    )
    assert respuesta.status_code == 204, respuesta.text
    assert db.scalar(select(Resena)) is None
    assert db.scalar(select(Reporte)) is None
