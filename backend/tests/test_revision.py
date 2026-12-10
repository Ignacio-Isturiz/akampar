"""Nada se publica sin que un administrador lo apruebe; el rechazo es definitivo."""

import pytest

from app.core.security import ahora
from app.identidad import limites
from app.identidad.modelos import Auditoria, Usuario
from app.publicaciones.modelos import Publicacion
from tests.conftest import ADMIN, BASE, PANEL, aprobar, autorizacion, cabecera_de, datos, publicar, subir_foto

CUENTA = "/api/v1/cuenta/publicaciones"
AVISOS = "/api/v1/cuenta/notificaciones"


@pytest.fixture
def equipo(panel):
    return autorizacion(panel)


@pytest.fixture
def enviada(cliente, r2, ana, catalogo, equipo, buzon):
    """Una publicación de Ana recién enviada, todavía sin revisar."""
    buzon.clear()
    fotos = [subir_foto(cliente, r2, ana) for _ in range(2)]
    creada = cliente.post(BASE, json=datos(catalogo, fotos), headers=cabecera_de(ana))
    assert creada.status_code == 201, creada.text
    return {"id": creada.json()["id"], "fotos": fotos}


def _cola(cliente, equipo) -> list[dict]:
    return cliente.get(f"{PANEL}/revision", headers=equipo).json()["items"]


def _decidir(cliente, equipo, publicacion_id, accion="aprobacion", **cuerpo):
    version = cuerpo.pop("version", None) or _cola(cliente, equipo)[0]["version"]
    ruta = f"{PANEL}/publicaciones/{publicacion_id}/{accion}"
    return cliente.post(ruta, json={"version": version, **cuerpo}, headers=equipo)


def _avisos(cliente, sesion) -> list[dict]:
    return cliente.get(AVISOS, headers=cabecera_de(sesion)).json()["items"]


def test_publicar_queda_en_revision_y_avisa_por_correo(cliente, ana, equipo, enviada, buzon):
    assert cliente.get(f"{BASE}/{enviada['id']}").status_code == 404
    assert cliente.get(BASE).json()["total"] == 0
    mia = cliente.get(CUENTA, headers=cabecera_de(ana)).json()[0]
    assert mia["situacion"] == "revision"

    correos = {destino: mensaje.asunto for destino, mensaje in buzon}
    assert correos == {
        "ana@correo.com": "Tu publicación está en revisión",
        ADMIN: "Hay una publicación por revisar en Akampar",
    }

    pendiente = _cola(cliente, equipo)[0]
    assert pendiente["id"] == enviada["id"]
    assert pendiente["esEdicion"] is False
    assert pendiente["categoria"] == "Ciclismo › Bicicletas"
    assert len(pendiente["fotos"]) == 2
    assert pendiente["vendedor"]["id"] == ana["id"]


def test_aprobar_la_publica_y_avisa_al_vendedor(cliente, ana, equipo, enviada, buzon, db):
    buzon.clear()
    assert _decidir(cliente, equipo, enviada["id"]).status_code == 204

    assert cliente.get(f"{BASE}/{enviada['id']}").status_code == 200
    assert _cola(cliente, equipo) == []
    aviso = _avisos(cliente, ana)[0]
    assert (aviso["tipo"], aviso["destino"]) == ("aprobada", f"/publicacion/{enviada['id']}")
    assert [(d, m.asunto) for d, m in buzon] == [("ana@correo.com", "Aprobamos tu publicación en Akampar")]
    assert db.query(Auditoria).filter_by(accion="aprobar_publicacion").count() == 1


def test_rechazar_es_definitivo_y_explica_por_que(cliente, ana, catalogo, equipo, enviada, buzon):
    buzon.clear()
    motivo = "Las fotos no muestran el artículo."
    assert _decidir(cliente, equipo, enviada["id"], "rechazo", motivo=motivo).status_code == 204

    mia = cliente.get(CUENTA, headers=cabecera_de(ana)).json()[0]
    assert (mia["situacion"], mia["motivoOcultacion"]) == ("rechazada", motivo)
    assert motivo in _avisos(cliente, ana)[0]["texto"]
    assert buzon[0][1].asunto == "Rechazamos tu publicación en Akampar"
    assert motivo in buzon[0][1].texto

    ruta = f"{CUENTA}/{enviada['id']}"
    cuerpo = datos(catalogo, enviada["fotos"])
    assert cliente.get(ruta, headers=cabecera_de(ana)).status_code == 403
    assert cliente.put(ruta, json=cuerpo, headers=cabecera_de(ana)).status_code == 403
    assert cliente.patch(ruta, json={"situacion": "activa"}, headers=cabecera_de(ana)).status_code == 403
    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 204


def test_rechazar_exige_motivo(cliente, equipo, enviada):
    assert _decidir(cliente, equipo, enviada["id"], "rechazo").status_code == 422
    assert _decidir(cliente, equipo, enviada["id"], "rechazo", motivo=" ").status_code == 422


def test_no_se_decide_dos_veces_ni_sobre_lo_que_no_existe(cliente, equipo, enviada):
    version = _cola(cliente, equipo)[0]["version"]
    assert _decidir(cliente, equipo, enviada["id"], version=version).status_code == 204
    assert _decidir(cliente, equipo, enviada["id"], version=version).json()["codigo"] == "ya_revisada"
    assert _decidir(cliente, equipo, "no-existe", version=version).status_code == 404


def test_si_el_vendedor_cambia_las_fotos_mientras_se_revisa_hay_que_mirar_otra_vez(
    cliente, r2, ana, catalogo, equipo, enviada
):
    vista = _cola(cliente, equipo)[0]["version"]
    otra = subir_foto(cliente, r2, ana)
    ruta = f"{CUENTA}/{enviada['id']}"
    assert cliente.put(ruta, json=datos(catalogo, [otra]), headers=cabecera_de(ana)).status_code == 200

    respuesta = _decidir(cliente, equipo, enviada["id"], version=vista)

    assert (respuesta.status_code, respuesta.json()["codigo"]) == (409, "cambio")
    assert _decidir(cliente, equipo, enviada["id"]).status_code == 204


def test_en_revision_no_se_puede_activar_ni_marcar_vendida(cliente, ana, enviada):
    ruta = f"{CUENTA}/{enviada['id']}"
    for situacion in ("activa", "pausada", "vendida"):
        respuesta = cliente.patch(ruta, json={"situacion": situacion}, headers=cabecera_de(ana))
        assert respuesta.json()["codigo"] == "en_revision"


@pytest.mark.parametrize(
    "cambios",
    [
        {"titulo": "Bicicleta distinta"},
        {"descripcion": "Ahora dice otra cosa completamente."},
    ],
)
def test_cambiar_el_texto_de_una_aprobada_la_devuelve_a_revision(
    cliente, ana, catalogo, equipo, enviada, buzon, cambios
):
    _decidir(cliente, equipo, enviada["id"])
    buzon.clear()
    ruta = f"{CUENTA}/{enviada['id']}"

    cliente.put(ruta, json=datos(catalogo, enviada["fotos"], **cambios), headers=cabecera_de(ana))

    assert cliente.get(f"{BASE}/{enviada['id']}").status_code == 404
    assert _cola(cliente, equipo)[0]["esEdicion"] is True
    assert {destino for destino, _ in buzon} == {"ana@correo.com", ADMIN}


def test_cambiar_fotos_o_marca_tambien_pide_revision(cliente, r2, ana, catalogo, equipo, enviada, db):
    ruta = f"{CUENTA}/{enviada['id']}"
    marca = {catalogo["atributos"]["Marca"]: "Otra marca", catalogo["atributos"]["Talla"]: "M"}
    for cambios in (
        datos(catalogo, enviada["fotos"], atributos=marca),
        datos(catalogo, [subir_foto(cliente, r2, ana)], atributos=marca),
    ):
        _decidir(cliente, equipo, enviada["id"])
        assert cliente.put(ruta, json=cambios, headers=cabecera_de(ana)).status_code == 200
        db.expire_all()
        assert db.get(Publicacion, enviada["id"]).situacion == "revision"


def test_precio_entrega_y_talla_se_guardan_sin_volver_a_revision(cliente, ana, catalogo, equipo, enviada, buzon):
    _decidir(cliente, equipo, enviada["id"])
    buzon.clear()
    talla = {catalogo["atributos"]["Marca"]: "GW", catalogo["atributos"]["Talla"]: "L"}
    cambios = datos(catalogo, enviada["fotos"], precio=900_000, precioMinimo=800_000, atributos=talla)

    cliente.put(f"{CUENTA}/{enviada['id']}", json=cambios, headers=cabecera_de(ana))

    assert cliente.get(f"{BASE}/{enviada['id']}").json()["precio"] == 900_000
    assert buzon == []


def test_aprobar_cambios_de_una_pausada_la_deja_en_pausa(cliente, r2, ana, catalogo, equipo, db):
    publicacion_id = publicar(cliente, r2, ana, catalogo).json()["id"]
    ruta = f"{CUENTA}/{publicacion_id}"
    cliente.patch(ruta, json={"situacion": "pausada"}, headers=cabecera_de(ana))
    fotos = [f["clave"] for f in cliente.get(ruta, headers=cabecera_de(ana)).json()["fotos"]]
    cliente.put(ruta, json=datos(catalogo, fotos, titulo="Bicicleta renovada"), headers=cabecera_de(ana))

    assert _decidir(cliente, equipo, publicacion_id).status_code == 204

    assert db.get(Publicacion, publicacion_id).situacion == "pausada"
    assert _avisos(cliente, ana)[0]["destino"] == "/perfil"


def test_solo_el_equipo_revisa(cliente, ana, enviada):
    assert cliente.get(f"{PANEL}/revision", headers=cabecera_de(ana)).status_code in (401, 403)
    ruta = f"{PANEL}/publicaciones/{enviada['id']}/aprobacion"
    cuerpo = {"version": "2026-12-09T10:00:00Z"}
    assert cliente.post(ruta, json=cuerpo, headers=cabecera_de(ana)).status_code in (401, 403)


def test_la_imagen_de_las_tarjetas_tambien_se_revisa(cliente, r2, ana, catalogo, equipo):
    foto, recorte = subir_foto(cliente, r2, ana), subir_foto(cliente, r2, ana)
    cliente.post(BASE, json=datos(catalogo, [foto], recorte=recorte), headers=cabecera_de(ana))

    pendiente = _cola(cliente, equipo)[0]

    assert pendiente["recorte"].endswith(recorte)
    assert [url.endswith(foto) for url in pendiente["fotos"]] == [True]


def test_si_la_aprueban_mientras_se_edita_los_cambios_vuelven_a_revision(
    cliente, r2, ana, catalogo, enviada, monkeypatch
):
    """La carrera: el panel aprueba entre que el servidor lee la publicación y guarda la edición."""
    consumir = limites.consumir

    def consumir_y_aprobar(*args):
        consumir(*args)
        aprobar(enviada["id"])

    monkeypatch.setattr(limites, "consumir", consumir_y_aprobar)
    cambios = datos(catalogo, enviada["fotos"], titulo="Otra cosa distinta")

    respuesta = cliente.put(f"{CUENTA}/{enviada['id']}", json=cambios, headers=cabecera_de(ana))

    assert respuesta.json() == {"situacion": "revision"}
    assert cliente.get(f"{BASE}/{enviada['id']}").status_code == 404


def test_ocultar_no_revive_lo_rechazado_ni_publica_lo_que_falta_revisar(cliente, r2, ana, catalogo, equipo, db):
    def ocultar_y_mostrar(publicacion_id):
        ruta = f"{PANEL}/publicaciones/{publicacion_id}"
        cliente.post(f"{ruta}/ocultar", json={"motivo": "Reportada"}, headers=equipo)
        assert cliente.delete(f"{ruta}/ocultar", headers=equipo).status_code == 204
        db.expire_all()
        return db.get(Publicacion, publicacion_id).situacion

    def nueva():
        fotos = [subir_foto(cliente, r2, ana)]
        return cliente.post(BASE, json=datos(catalogo, fotos), headers=cabecera_de(ana)).json()["id"]

    pendiente = nueva()
    assert ocultar_y_mostrar(pendiente) == "revision"

    assert _decidir(cliente, equipo, pendiente, "rechazo", motivo="No cumple").status_code == 204
    assert ocultar_y_mostrar(pendiente) == "rechazada"

    aprobada = nueva()
    assert _decidir(cliente, equipo, aprobada).status_code == 204
    assert ocultar_y_mostrar(aprobada) == "activa"


def test_la_cola_no_muestra_a_quien_esta_suspendido(cliente, equipo, enviada, ana, db):
    db.get(Usuario, ana["id"]).suspendido_en = ahora()
    db.commit()

    assert _cola(cliente, equipo) == []


def test_desde_el_panel_se_ve_cualquier_publicacion_y_se_puede_aprobar(cliente, ana, equipo, enviada):
    ruta = f"{PANEL}/publicaciones/{enviada['id']}/vista"

    vista = cliente.get(ruta, headers=equipo).json()
    assert vista["id"] == enviada["id"]
    assert len(vista["fotos"]) == 2

    assert _decidir(cliente, equipo, enviada["id"], version=vista["version"]).status_code == 204
    # Ya aprobada se sigue pudiendo mirar.
    assert cliente.get(ruta, headers=equipo).status_code == 200
    assert cliente.get(f"{PANEL}/publicaciones/no-existe/vista", headers=equipo).status_code == 404
    assert cliente.get(ruta, headers=cabecera_de(ana)).status_code in (401, 403)

