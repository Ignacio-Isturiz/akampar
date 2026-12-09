"""Reportes contra personas, perfil público del vendedor y avisos de moderación (correos y motivos)."""

from dataclasses import replace

import pytest

from app.core import config
from app.core.security import ahora
from app.identidad import avisos, limites
from app.identidad.modelos import Usuario
from app.publicaciones.modelos import Publicacion, Reporte
from tests.conftest import ADMIN, CLAVE, PANEL, autorizacion, cabecera_de, crear_cuenta, publicar

BASE = "/api/v1/publicaciones"
VENDEDORES = "/api/v1/vendedores"
AUTH = "/api/v1/auth"


@pytest.fixture
def luis(cliente, buzon):
    sesion = crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis")
    return autorizacion(sesion) | {"id": sesion["usuario"]["id"], "tokenRenovacion": sesion.get("tokenRenovacion")}


def _asuntos(buzon, desde: int) -> list[tuple[str, str]]:
    return [(destino, mensaje.asunto) for destino, mensaje in buzon[desde:]]


# ------------------------------ Perfil público ------------------------------


def test_perfil_publico_muestra_solo_lo_publico_y_lo_activo(cliente, r2, ana, catalogo, db):
    activa = publicar(cliente, r2, ana, catalogo, titulo="Raqueta Wilson").json()["id"]
    pausada = publicar(cliente, r2, ana, catalogo, titulo="Pesas 10 kg").json()["id"]
    cliente.patch(f"/api/v1/cuenta/publicaciones/{pausada}", json={"situacion": "pausada"}, headers=cabecera_de(ana))

    perfil = cliente.get(f"{VENDEDORES}/{ana['id']}").json()

    assert perfil["nombre"] == "Ana Pérez"
    assert perfil["ciudad"] == "Bogotá"
    assert perfil["desde"]
    assert [p["id"] for p in perfil["publicaciones"]] == [activa]
    assert not {"correo", "telefono"} & perfil.keys()
    assert cliente.get(f"{VENDEDORES}/no-existe").status_code == 404


def test_perfil_de_una_cuenta_suspendida_no_se_muestra(cliente, ana, db):
    db.get(Usuario, ana["id"]).suspendido_en = db.get(Usuario, ana["id"]).creado_en
    db.commit()
    assert cliente.get(f"{VENDEDORES}/{ana['id']}").status_code == 404


# ------------------------------ Reportar a una persona ------------------------------


def test_reportar_usuario_es_idempotente_y_no_vale_contra_uno_mismo(cliente, ana, luis, db):
    ruta = f"{VENDEDORES}/{ana['id']}/reportes"

    assert cliente.post(ruta, json={"motivo": "acoso"}).status_code == 401
    assert cliente.post(ruta, json={"motivo": "fraude"}, headers=cabecera_de(luis)).status_code == 422  # de publicación
    assert (
        cliente.post(ruta, json={"motivo": "acoso", "detalle": "x" * 301}, headers=cabecera_de(luis)).status_code == 422
    )
    propio = cliente.post(ruta, json={"motivo": "acoso"}, headers=cabecera_de(ana))
    assert propio.json()["codigo"] == "reporte_propio"
    for _ in range(2):
        cuerpo = {"motivo": "acoso", "detalle": "  Me insulta por chat  "}
        assert cliente.post(ruta, json=cuerpo, headers=cabecera_de(luis)).status_code == 204
    assert (
        cliente.post(f"{VENDEDORES}/nadie/reportes", json={"motivo": "spam"}, headers=cabecera_de(luis)).status_code
        == 404
    )

    reportes = db.query(Reporte).all()
    assert [(r.reportado_id, r.publicacion_id, r.detalle) for r in reportes] == [
        (ana["id"], None, "Me insulta por chat")
    ]


def test_cada_reporte_avisa_a_los_administradores_activos(cliente, buzon, panel, ana, luis, db):
    otro = crear_cuenta(cliente, buzon, correo="otro@correo.com", nombre="Otro admin")
    db.get(Usuario, otro["usuario"]["id"]).rol = "admin"
    db.get(Usuario, otro["usuario"]["id"]).suspendido_en = None
    suspendido = crear_cuenta(cliente, buzon, correo="viejo@correo.com", nombre="Admin suspendido")
    viejo = db.get(Usuario, suspendido["usuario"]["id"])
    viejo.rol, viejo.suspendido_en = "admin", viejo.creado_en
    db.commit()
    enviados = len(buzon)

    cliente.post(f"{VENDEDORES}/{ana['id']}/reportes", json={"motivo": "estafa"}, headers=cabecera_de(luis))
    # Repetirlo no vuelve a avisar
    cliente.post(f"{VENDEDORES}/{ana['id']}/reportes", json={"motivo": "estafa"}, headers=cabecera_de(luis))

    assert _asuntos(buzon, enviados) == [
        (ADMIN, "Nuevo reporte en Akampar: Intento de estafa"),
        ("otro@correo.com", "Nuevo reporte en Akampar: Intento de estafa"),
    ]
    texto = buzon[-1][1].texto
    assert "al usuario Ana Pérez" in texto
    assert "Sin detalle" in texto


def test_reportar_una_publicacion_avisa_con_el_texto_del_usuario(cliente, buzon, r2, ana, catalogo, panel, luis):
    pid = publicar(cliente, r2, ana, catalogo, titulo="Guantes de boxeo").json()["id"]
    enviados = len(buzon)
    cuerpo = {"motivo": "falsificado", "detalle": "Son réplica"}
    cliente.post(f"{BASE}/{pid}/reportes", json=cuerpo, headers=cabecera_de(luis))

    assert _asuntos(buzon, enviados) == [(ADMIN, "Nuevo reporte en Akampar: Falsificación o réplica")]
    texto = buzon[-1][1].texto
    assert "la publicación «Guantes de boxeo» de Ana Pérez" in texto
    assert "Son réplica" in texto


def test_sin_cupo_de_correos_el_reporte_se_guarda_igual(cliente, buzon, ana, luis, panel, db, monkeypatch):
    monkeypatch.setattr(limites, "reservar_envio_diario", lambda *_: False)
    enviados = len(buzon)
    ruta = f"{VENDEDORES}/{ana['id']}/reportes"
    assert cliente.post(ruta, json={"motivo": "spam"}, headers=cabecera_de(luis)).status_code == 204
    assert len(buzon) == enviados
    assert db.query(Reporte).count() == 1


def test_el_enlace_al_panel_va_en_el_correo_si_esta_configurado(monkeypatch, db, buzon):
    con_panel = replace(config.ajustes(), url_panel="https://panel.x")
    monkeypatch.setattr(avisos, "ajustes", lambda: con_panel)
    db.add(Usuario(correo="a@x.com", nombre="A", acepto_terminos_en=ahora(), rol="admin"))
    db.commit()

    class Tareas:
        def add_task(self, funcion, *argumentos):
            funcion(*argumentos)

    avisos.nuevo_reporte(db, Tareas(), "algo", "inventado", None)

    assert "https://panel.x/reportes" in buzon[-1][1].texto
    assert buzon[-1][1].asunto.endswith("inventado")  # un motivo desconocido se muestra tal cual


# ------------------------------ Resolver reportes de personas ------------------------------


def _reporte_de_usuario(cliente, panel, ana, luis) -> tuple[dict, str]:
    cuerpo = {"motivo": "acoso", "detalle": "Me amenazó"}
    cliente.post(f"{VENDEDORES}/{ana['id']}/reportes", json=cuerpo, headers=cabecera_de(luis))
    reporte = cliente.get(f"{PANEL}/reportes", headers=autorizacion(panel)).json()["items"][0]
    return reporte, f"{PANEL}/reportes/{reporte['id']}/resolucion"


def test_el_panel_lista_reportes_de_usuarios(cliente, panel, ana, luis):
    reporte, _ = _reporte_de_usuario(cliente, panel, ana, luis)

    assert reporte["tipo"] == "usuario"
    assert reporte["publicacion"] is None
    assert reporte["vendedor"] == {"id": ana["id"], "nombre": "Ana Pérez"}
    assert reporte["reportante"]["nombre"] == "Luis"
    assert reporte["detalle"] == "Me amenazó"


def test_a_un_usuario_no_se_le_oculta_y_descartar_no_lo_toca(cliente, panel, ana, luis, db):
    _, ruta = _reporte_de_usuario(cliente, panel, ana, luis)
    cabecera = autorizacion(panel)

    oculto = cliente.post(ruta, json={"accion": "ocultar", "motivo": "No aplica"}, headers=cabecera)
    assert oculto.json()["codigo"] == "accion_invalida"
    assert cliente.post(ruta, json={"accion": "descartar"}, headers=cabecera).status_code == 204
    assert db.get(Usuario, ana["id"]).suspendido_en is None


def test_suspender_desde_un_reporte_de_usuario(cliente, buzon, surtido_simple, panel, ana, luis, db):
    reporte, ruta = _reporte_de_usuario(cliente, panel, ana, luis)
    cabecera = autorizacion(panel)
    # Otro reporte pendiente contra su publicación no se toca: es otro asunto.
    cliente.post(f"{BASE}/{surtido_simple}/reportes", json={"motivo": "spam"}, headers=cabecera_de(luis))
    enviados = len(buzon)

    assert cliente.post(ruta, json={"accion": "suspender"}, headers=cabecera).json()["codigo"] == "motivo_faltante"
    assert cliente.post(ruta, json={"accion": "suspender", "motivo": "Amenazas"}, headers=cabecera).status_code == 204

    assert db.get(Usuario, ana["id"]).motivo_suspension == "Amenazas"
    assert _asuntos(buzon, enviados) == [("ana@correo.com", "Suspendimos tu cuenta de Akampar")]
    assert "Amenazas" in buzon[-1][1].texto
    pendientes = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["items"]
    assert [p["tipo"] for p in pendientes] == ["publicacion"]
    todos = cliente.get(f"{PANEL}/auditoria?tema=reportes", headers=cabecera).json()["items"]
    assert todos[0]["accion"] == "reporte_suspendido"
    assert todos[0]["titulo"] == "Ana Pérez"


def test_suspender_desde_una_publicacion_oculta_sin_doble_correo(cliente, buzon, surtido_simple, panel, ana, luis, db):
    cliente.post(f"{VENDEDORES}/{ana['id']}/reportes", json={"motivo": "estafa"}, headers=cabecera_de(luis))
    cliente.post(f"{BASE}/{surtido_simple}/reportes", json={"motivo": "fraude"}, headers=cabecera_de(luis))
    cabecera = autorizacion(panel)
    pendientes = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["items"]
    del_articulo = next(p for p in pendientes if p["tipo"] == "publicacion")
    enviados = len(buzon)

    cuerpo = {"accion": "suspender", "motivo": "Estafas repetidas"}
    assert (
        cliente.post(f"{PANEL}/reportes/{del_articulo['id']}/resolucion", json=cuerpo, headers=cabecera).status_code
        == 204
    )

    p = db.get(Publicacion, surtido_simple)
    assert (p.situacion, p.motivo_ocultacion) == ("oculta", "Estafas repetidas")
    assert _asuntos(buzon, enviados) == [("ana@correo.com", "Suspendimos tu cuenta de Akampar")]
    # Al suspenderla se cierran también los reportes contra la persona
    assert cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["total"] == 0


@pytest.fixture
def surtido_simple(cliente, r2, ana, catalogo):
    return publicar(cliente, r2, ana, catalogo, titulo="Bicicleta de ruta").json()["id"]


# ------------------------------ La persona suspendida se entera del motivo ------------------------------


def test_al_ingresar_una_cuenta_suspendida_ve_el_motivo(cliente, panel, luis):
    ruta = f"{PANEL}/usuarios/{luis['id']}/suspension"
    cliente.post(ruta, json={"motivo": "Publicó armas"}, headers=autorizacion(panel))

    respuesta = cliente.post(f"{AUTH}/login", json={"correo": "luis@correo.com", "contrasena": CLAVE})

    assert respuesta.status_code == 423
    assert respuesta.json()["motivo"] == "Publicó armas"
    assert respuesta.json()["soporte"]
    # Con la contraseña equivocada no se revela nada
    errada = cliente.post(f"{AUTH}/login", json={"correo": "luis@correo.com", "contrasena": "Otra12345"})
    assert errada.status_code == 401
    assert "motivo" not in errada.json()


def test_al_renovar_la_sesion_cerrada_por_suspension_ve_el_motivo(cliente, panel, luis):
    assert luis["tokenRenovacion"], "la app recibe el token de renovación en el cuerpo"
    cliente.post(f"{PANEL}/usuarios/{luis['id']}/suspension", json={"motivo": "Spam"}, headers=autorizacion(panel))

    respuesta = cliente.post(f"{AUTH}/renovar", json={"tokenRenovacion": luis["tokenRenovacion"]})

    assert respuesta.status_code == 423
    assert respuesta.json()["motivo"] == "Spam"
    assert cliente.post(f"{AUTH}/renovar", json={"tokenRenovacion": "inventado"}).status_code == 401
