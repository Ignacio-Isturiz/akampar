"""Chat, ofertas, acuerdo con reserva, entrega con código, bloqueo y reporte."""

from datetime import timedelta

import pytest
from sqlalchemy import select

from app.core.security import ahora
from app.mensajeria.modelos import Conversacion, Oferta
from app.publicaciones.modelos import Publicacion, Reporte
from tests.conftest import BASE, PANEL, autorizacion, cabecera_de, crear_cuenta, datos, publicar

CHATS = "/api/v1/conversaciones"
PRECIO = 1_200_000
MINIMO = 1_000_000


def _persona(cliente, buzon, nombre: str, **cambios) -> dict:
    sesion = crear_cuenta(cliente, buzon, nombre=nombre, correo=f"{nombre.lower()}@correo.com", **cambios)
    return autorizacion(sesion) | {"id": sesion["usuario"]["id"]}


@pytest.fixture
def beto(cliente, buzon, sin_pausas):
    return _persona(cliente, buzon, "Beto")


@pytest.fixture
def caro(cliente, buzon, sin_pausas):
    return _persona(cliente, buzon, "Caro")


@pytest.fixture
def bici(cliente, r2, ana, catalogo) -> str:
    """Publicación de Ana, ya aprobada."""
    return publicar(cliente, r2, ana, catalogo).json()["id"]


class Chat:
    def __init__(self, cliente, chat_id: str):
        self.cliente, self.id = cliente, chat_id

    def ver(self, quien) -> dict:
        respuesta = self.cliente.get(f"{CHATS}/{self.id}", headers=cabecera_de(quien))
        assert respuesta.status_code == 200, respuesta.text
        return respuesta.json()

    def ofertar(self, quien, monto: int):
        cuerpo = {"monto": monto}
        return self.cliente.post(f"{CHATS}/{self.id}/ofertas", json=cuerpo, headers=cabecera_de(quien))

    def escribir(self, quien, texto: str):
        cuerpo = {"texto": texto}
        return self.cliente.post(f"{CHATS}/{self.id}/mensajes", json=cuerpo, headers=cabecera_de(quien))

    def ofertas(self, quien) -> list[dict]:
        return [m["oferta"] for m in self.ver(quien)["mensajes"] if m["oferta"]]

    def responder(self, quien, accion: str, oferta_id: str | None = None):
        oferta_id = oferta_id or self.ofertas(quien)[-1]["id"]
        ruta = f"{CHATS}/{self.id}/ofertas/{oferta_id}/{accion}"
        return self.cliente.post(ruta, headers=cabecera_de(quien))

    def codigo(self, quien):
        return self.cliente.get(f"{CHATS}/{self.id}/entrega", headers=cabecera_de(quien))

    def confirmar(self, quien, codigo: str):
        cuerpo = {"codigo": codigo}
        return self.cliente.post(f"{CHATS}/{self.id}/entrega", json=cuerpo, headers=cabecera_de(quien))


def _iniciar(cliente, quien, publicacion_id: str, **cuerpo):
    cuerpo = {"publicacionId": publicacion_id} | (cuerpo or {"texto": "Hola, ¿sigue disponible?"})
    return cliente.post(CHATS, json=cuerpo, headers=cabecera_de(quien))


def _chat(cliente, quien, publicacion_id: str, **cuerpo) -> Chat:
    respuesta = _iniciar(cliente, quien, publicacion_id, **cuerpo)
    assert respuesta.status_code == 201, respuesta.text
    return Chat(cliente, respuesta.json()["id"])


def _sin_leer(cliente, quien) -> int:
    return cliente.get(f"{CHATS}/sin-leer", headers=cabecera_de(quien)).json()["total"]


def _detalle(cliente, publicacion_id: str) -> dict:
    return cliente.get(f"{BASE}/{publicacion_id}").json()


def _acuerdo(cliente, ana, quien, publicacion_id: str, monto: int = 1_100_000) -> Chat:
    chat = _chat(cliente, quien, publicacion_id, monto=monto)
    assert chat.responder(ana, "aceptar").status_code == 204
    return chat


# ------------------------------------- Conversar -------------------------------------


def test_hay_un_chat_por_publicacion_y_comprador_con_sus_sin_leer(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici)
    assert _chat(cliente, beto, bici, texto="¿Hola?").id == chat.id
    assert _sin_leer(cliente, ana) == 1
    assert _sin_leer(cliente, beto) == 0
    vista = chat.ver(ana)
    assert vista["soy"] == "vendedor"
    assert vista["con"]["nombre"] == "Beto"
    assert vista["producto"]["situacion"] == "disponible"
    assert not vista["puedeOfertar"]
    assert [m["texto"] for m in vista["mensajes"]] == ["Hola, ¿sigue disponible?", "¿Hola?"]
    assert _sin_leer(cliente, ana) == 0
    assert chat.escribir(ana, "Sí, claro").status_code == 204
    resumen = cliente.get(CHATS, headers=cabecera_de(beto)).json()
    assert resumen[0]["ultimo"] == "Sí, claro"
    assert resumen[0]["sinLeer"]
    assert resumen[0]["publicacionId"] == bici
    assert _sin_leer(cliente, beto) == 1


def test_nadie_ajeno_ve_ni_escribe_en_el_chat(cliente, ana, beto, caro, bici):
    chat = _chat(cliente, beto, bici)
    assert cliente.get(f"{CHATS}/{chat.id}", headers=cabecera_de(caro)).status_code == 404
    assert chat.escribir(caro, "Me meto").status_code == 404
    assert cliente.get(CHATS, headers=cabecera_de(caro)).json() == []
    assert cliente.get(CHATS).status_code == 401


@pytest.mark.parametrize(
    ("cuerpo", "codigo"),
    [({"texto": "Vendo marihuana"}, "contenido_prohibido"), ({}, "datos_invalidos")],
)
def test_no_se_empieza_con_contenido_prohibido_ni_vacio(cliente, ana, beto, bici, cuerpo, codigo):
    respuesta = cliente.post(CHATS, json={"publicacionId": bici} | cuerpo, headers=cabecera_de(beto))
    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == codigo


def test_no_hay_chat_sobre_lo_propio_ni_sobre_lo_que_no_se_ve(cliente, ana, beto, bici):
    assert _iniciar(cliente, ana, bici).json()["codigo"] == "publicacion_propia"
    assert _iniciar(cliente, beto, "no-existe").status_code == 404


# --------------------------------------- Ofertas ---------------------------------------


def test_contraofertar_cierra_la_anterior_y_aceptar_reserva(cliente, ana, beto, caro, bici):
    chat = _chat(cliente, beto, bici, monto=1_050_000, texto="¿Te sirve?")
    otro = _chat(cliente, caro, bici, monto=1_100_000)
    assert chat.ofertar(beto, 1_100_000).json()["codigo"] == "oferta_pendiente"
    assert chat.ofertar(ana, 1_150_000).status_code == 204
    assert [(o["monto"], o["estado"]) for o in chat.ofertas(beto)] == [
        (1_050_000, "contraofertada"),
        (1_150_000, "pendiente"),
    ]
    assert chat.responder(ana, "aceptar").json()["codigo"] == "oferta_cambio"
    assert chat.responder(beto, "aceptar").status_code == 204
    vista = chat.ver(beto)
    assert vista["acuerdo"]["monto"] == 1_150_000
    assert vista["producto"]["situacion"] == "reservado"
    assert not vista["puedeOfertar"]
    assert _detalle(cliente, bici)["reservada"]
    assert otro.ofertas(caro)[0]["estado"] == "anulada"
    assert otro.ofertar(caro, 1_200_000).json()["codigo"] == "reservado"


def test_rechazar_y_retirar_dejan_ofertar_de_nuevo(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici, monto=1_050_000)
    assert chat.responder(beto, "rechazar").json()["codigo"] == "oferta_cambio"
    assert chat.responder(ana, "rechazar").status_code == 204
    assert chat.ofertar(ana, 1_100_000).json()["codigo"] == "sin_oferta"
    assert chat.ofertar(beto, 1_060_000).status_code == 204
    assert chat.responder(beto, "retirar").status_code == 204
    assert [o["estado"] for o in chat.ofertas(beto)] == ["rechazada", "retirada"]
    assert chat.responder(beto, "retirar", "no-existe").status_code == 404


def test_por_debajo_del_minimo_se_rechaza_sola_y_no_toca_la_contraoferta(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici, monto=MINIMO)
    assert chat.ofertar(ana, 1_150_000).status_code == 204
    assert chat.ofertar(beto, MINIMO - 1).status_code == 204
    assert [o["estado"] for o in chat.ofertas(beto)] == ["contraofertada", "pendiente", "rechazada"]
    assert "automáticamente" in chat.ver(beto)["mensajes"][-1]["texto"]


@pytest.mark.parametrize(
    ("cambios", "monto", "codigo"),
    [({}, PRECIO + 1, "monto_invalido"), ({"aceptaOfertas": False}, PRECIO, "sin_ofertas")],
)
def test_ofertas_no_validas_no_dejan_chat(cliente, r2, ana, beto, catalogo, cambios, monto, codigo):
    publicacion = publicar(cliente, r2, ana, catalogo, **cambios).json()["id"]
    assert _iniciar(cliente, beto, publicacion, monto=monto).json()["codigo"] == codigo
    assert cliente.get(CHATS, headers=cabecera_de(beto)).json() == []


def test_hay_tope_de_ofertas_por_publicacion(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici, monto=1)
    for _ in range(7):
        assert chat.ofertar(beto, 1).status_code == 204
    assert chat.ofertar(beto, 1).status_code == 429


def _atrasar(db, estado: str) -> None:
    oferta = db.scalar(select(Oferta).where(Oferta.estado == estado))
    oferta.vence_en = ahora() - timedelta(minutes=1)
    db.commit()


def test_la_oferta_sin_respuesta_vence(cliente, ana, beto, bici, db):
    chat = _chat(cliente, beto, bici, monto=1_100_000)
    _atrasar(db, "pendiente")
    assert chat.responder(ana, "aceptar", chat.ofertas(beto)[0]["id"]).json()["codigo"] == "oferta_cambio"
    assert chat.ofertas(beto)[0]["estado"] == "vencida"


def test_el_acuerdo_vence_a_las_24_horas_y_se_empieza_de_cero(cliente, ana, beto, bici, db):
    chat = _acuerdo(cliente, ana, beto, bici)
    acuerdo = chat.ver(beto)["acuerdo"]
    _atrasar(db, "aceptada")
    assert not _detalle(cliente, bici)["reservada"]
    vista = chat.ver(beto)
    assert vista["acuerdo"] is None
    assert vista["puedeOfertar"]
    assert "venció" in vista["mensajes"][-1]["texto"]
    assert chat.codigo(ana).json()["codigo"] == "sin_acuerdo"
    assert chat.ofertar(beto, 1_100_000).status_code == 204
    assert chat.responder(ana, "aceptar").status_code == 204
    assert chat.ver(beto)["acuerdo"]["id"] != acuerdo["id"]


def test_cualquiera_cancela_el_acuerdo(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    assert chat.responder(beto, "cancelar", chat.ver(beto)["acuerdo"]["id"]).status_code == 204
    assert not _detalle(cliente, bici)["reservada"]


@pytest.mark.parametrize("situacion", ["pausada", "vendida"])
def test_si_deja_de_estar_a_la_venta_se_cierra_el_acuerdo(cliente, ana, beto, bici, situacion):
    chat = _acuerdo(cliente, ana, beto, bici)
    ruta = f"/api/v1/cuenta/publicaciones/{bici}"
    assert cliente.patch(ruta, json={"situacion": situacion}, headers=cabecera_de(ana)).status_code == 204
    assert chat.ofertas(beto)[0]["estado"] == "cancelada"
    assert chat.ofertar(beto, 1_100_000).json()["codigo"] == "no_disponible"


def test_reservada_no_se_edita(cliente, r2, ana, beto, catalogo, bici):
    _acuerdo(cliente, ana, beto, bici)
    ruta = f"/api/v1/cuenta/publicaciones/{bici}"
    fotos = [f["clave"] for f in cliente.get(ruta, headers=cabecera_de(ana)).json()["fotos"]]
    respuesta = cliente.put(ruta, json=datos(catalogo, fotos), headers=cabecera_de(ana))
    assert respuesta.json()["codigo"] == "reservada"


def test_cambiar_el_precio_anula_la_oferta_pendiente(cliente, ana, beto, bici, db):
    chat = _chat(cliente, beto, bici, monto=1_100_000)
    db.get(Publicacion, bici).precio = 1_300_000
    db.commit()
    assert chat.ofertas(beto)[0]["estado"] == "anulada"


def test_borrar_la_publicacion_conserva_el_chat(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    assert cliente.delete(f"/api/v1/cuenta/publicaciones/{bici}", headers=cabecera_de(ana)).status_code == 204
    vista = chat.ver(beto)
    assert vista["producto"] == {
        "id": None,
        "titulo": "Bicicleta MTB GW Zeta",
        "precio": None,
        "foto": None,
        "situacion": "no_disponible",
        "aceptaOfertas": False,
    }
    assert vista["acuerdo"] is None


# ------------------------------------ Entrega con código ------------------------------------


def test_el_codigo_lo_muestra_quien_vende_y_lo_confirma_quien_compra(cliente, ana, beto, bici, db):
    chat = _acuerdo(cliente, ana, beto, bici)
    assert chat.codigo(beto).status_code == 403
    codigo = chat.codigo(ana).json()["codigo"]
    assert len(codigo) == 6
    assert chat.confirmar(ana, codigo).status_code == 403
    otro = f"{(int(codigo) + 1) % 1_000_000:06d}"
    assert chat.confirmar(beto, otro).json()["codigo"] == "codigo_invalido"
    assert chat.confirmar(beto, codigo).status_code == 204
    assert db.get(Publicacion, bici).situacion == "vendida"
    vista = chat.ver(ana)
    assert vista["producto"]["situacion"] == "vendido"
    assert vista["acuerdo"] is None
    assert "Venta confirmada" in vista["mensajes"][-1]["texto"]
    assert chat.confirmar(beto, codigo).json()["codigo"] == "no_disponible"


def test_el_codigo_no_se_puede_adivinar_a_fuerza_de_intentos(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    codigo = chat.codigo(ana).json()["codigo"]
    malo = f"{(int(codigo) + 1) % 1_000_000:06d}"
    for _ in range(8):
        assert chat.confirmar(beto, malo).status_code == 422
    assert chat.confirmar(beto, codigo).status_code == 429


# ----------------------------------------- Seguridad -----------------------------------------


def test_bloquear_corta_el_trato_y_se_puede_deshacer(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    ruta = f"/api/v1/cuenta/bloqueos/{beto['id']}"
    assert cliente.put(ruta, headers=cabecera_de(ana)).status_code == 204
    assert cliente.put(ruta, headers=cabecera_de(ana)).status_code == 204
    assert chat.ver(ana)["bloqueada"]
    vista = chat.ver(beto)
    assert not vista["bloqueada"]
    assert not vista["puedeEscribir"]
    assert vista["acuerdo"] is None
    assert chat.escribir(beto, "¿Por qué?").json()["codigo"] == "bloqueado"
    assert chat.ofertar(beto, 1_100_000).json()["codigo"] == "bloqueado"
    assert _iniciar(cliente, beto, bici).json()["codigo"] == "bloqueado"
    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 204
    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 204
    assert chat.escribir(beto, "Gracias").status_code == 204


def test_no_me_bloqueo_a_mi_mismo(cliente, ana):
    respuesta = cliente.put(f"/api/v1/cuenta/bloqueos/{ana['id']}", headers=cabecera_de(ana))
    assert respuesta.status_code == 404


def _reportar(cliente, chat, quien, motivo="acoso"):
    cuerpo = {"motivo": motivo, "detalle": "Me insulta"}
    return cliente.post(f"{CHATS}/{chat.id}/reportes", json=cuerpo, headers=cabecera_de(quien))


def test_reportar_adjunta_el_chat_y_el_equipo_puede_leerlo(cliente, ana, beto, bici, panel, db):
    chat = _chat(cliente, beto, bici)
    assert _reportar(cliente, chat, ana).status_code == 204
    reporte = db.scalar(select(Reporte))
    assert (reporte.reportado_id, reporte.conversacion_id) == (beto["id"], chat.id)
    admin = autorizacion(panel)
    listado = cliente.get(f"{PANEL}/reportes", headers=admin).json()["items"]
    assert listado[0]["conConversacion"]
    leido = cliente.get(f"{PANEL}/reportes/{reporte.id}/conversacion", headers=admin).json()
    assert [(m["autor"], m["texto"]) for m in leido] == [("Beto", "Hola, ¿sigue disponible?")]
    assert cliente.get(f"{PANEL}/reportes/no-existe/conversacion", headers=admin).status_code == 404
    auditoria = cliente.get(f"{PANEL}/auditoria", headers=admin).json()["items"]
    assert "ver_conversacion" in [a["accion"] for a in auditoria]


def test_un_segundo_reporte_vuelve_a_la_cola(cliente, ana, beto, bici, panel, db):
    chat = _chat(cliente, beto, bici)
    assert _reportar(cliente, chat, ana).status_code == 204
    reporte = db.scalar(select(Reporte))
    cuerpo = {"accion": "descartar"}
    cliente.post(f"{PANEL}/reportes/{reporte.id}/resolucion", json=cuerpo, headers=autorizacion(panel))
    assert _reportar(cliente, chat, ana, "estafa").status_code == 204
    db.refresh(reporte)
    assert (reporte.motivo, reporte.resuelto_en) == ("estafa", None)


def test_borrar_la_cuenta_borra_sus_chats(cliente, ana, beto, bici, db):
    _acuerdo(cliente, ana, beto, bici)
    respuesta = cliente.request(
        "DELETE", "/api/v1/cuenta", json={"contrasena": "Segura123*"}, headers=cabecera_de(beto)
    )
    assert respuesta.status_code == 204, respuesta.text
    assert db.scalar(select(Conversacion)) is None
    assert db.scalar(select(Oferta)) is None
    assert not _detalle(cliente, bici)["reservada"]


def test_con_una_oferta_pendiente_no_se_ofrece_empezar_otra(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici)
    assert chat.ver(beto)["puedeOfertar"]
    assert chat.ofertar(beto, MINIMO).status_code == 204
    assert not chat.ver(beto)["puedeOfertar"]
    assert chat.responder(ana, "rechazar").status_code == 204
    assert chat.ver(beto)["puedeOfertar"]
