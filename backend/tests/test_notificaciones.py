"""La lista de avisos, los navegadores suscritos y el envío por Web Push."""

import json

import pytest
from pywebpush import WebPushException

from app.core.config import ajustes
from app.notificaciones import claves, push, servicio
from app.notificaciones.modelos import Notificacion, SuscripcionPush
from tests.conftest import (
    CLAVE,
    PANEL,
    autorizacion,
    cabecera_de,
    crear_cuenta,
    publicar,
)

AVISOS = "/api/v1/cuenta/notificaciones"
PUSH = "/api/v1/cuenta/push"
NAVEGADOR = "https://fcm.googleapis.com/fcm/send/abc"


def _suscripcion(endpoint=NAVEGADOR) -> dict:
    return {"endpoint": endpoint, "keys": {"p256dh": "clave-publica", "auth": "secreto"}}


@pytest.fixture
def enviados(monkeypatch, entorno):
    """Push configurado y capturado: nada sale a internet."""
    entorno.setenv("VAPID_PUBLIC_KEY", "publica")
    entorno.setenv("VAPID_PRIVATE_KEY", "privada")
    ajustes.cache_clear()
    salidos: list[dict] = []
    monkeypatch.setattr(push, "webpush", lambda **datos: salidos.append(datos))
    return salidos


def _cambiar_clave(cliente, sesion):
    cuerpo = {"actual": CLAVE, "nueva": "OtraSegura456*"}
    return cliente.post("/api/v1/cuenta/contrasena", json=cuerpo, headers=cabecera_de(sesion))


def test_al_registrarse_hay_una_bienvenida_y_se_marca_como_leida(cliente, ana):
    pagina = cliente.get(AVISOS, headers=cabecera_de(ana)).json()
    assert (pagina["total"], pagina["sinLeer"]) == (1, 1)
    assert pagina["items"][0]["destino"] == "/publicar"

    cuerpo = {"ids": [pagina["items"][0]["id"]]}
    assert cliente.post(f"{AVISOS}/leidas", json=cuerpo, headers=cabecera_de(ana)).status_code == 204

    assert cliente.get(f"{AVISOS}/sin-leer", headers=cabecera_de(ana)).json() == {"sinLeer": 0}
    assert cliente.get(AVISOS, headers=cabecera_de(ana)).json()["items"][0]["leida"] is True


def test_cada_quien_ve_y_marca_solo_lo_suyo(cliente, ana, buzon):
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    de_ana = cliente.get(AVISOS, headers=cabecera_de(ana)).json()["items"][0]["id"]

    cliente.post(f"{AVISOS}/leidas", json={"ids": [de_ana]}, headers=luis)
    cliente.post(f"{AVISOS}/leidas", json={}, headers=luis)

    assert cliente.get(f"{AVISOS}/sin-leer", headers=cabecera_de(ana)).json() == {"sinLeer": 1}
    assert cliente.get(AVISOS).status_code == 401


def test_cada_quien_elimina_solo_lo_suyo(cliente, ana, buzon):
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    ruta = f"{AVISOS}/{cliente.get(AVISOS, headers=cabecera_de(ana)).json()['items'][0]['id']}"

    assert cliente.delete(ruta).status_code == 401
    assert cliente.delete(ruta, headers=luis).status_code == 204
    assert cliente.get(AVISOS, headers=cabecera_de(ana)).json()["total"] == 1

    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 204
    assert cliente.get(AVISOS, headers=cabecera_de(ana)).json()["total"] == 0
    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 204


def test_la_clave_publica_solo_se_entrega_si_hay_push(cliente, entorno):
    assert cliente.get("/api/v1/push/clave").json() == {"clave": None}
    entorno.setenv("VAPID_PUBLIC_KEY", "publica")
    entorno.setenv("VAPID_PRIVATE_KEY", "privada")
    ajustes.cache_clear()
    assert cliente.get("/api/v1/push/clave").json() == {"clave": "publica"}


def test_el_aviso_llega_por_push_al_navegador_suscrito(cliente, ana, enviados):
    assert cliente.put(PUSH, json=_suscripcion(), headers=cabecera_de(ana)).status_code == 204

    assert _cambiar_clave(cliente, ana).status_code == 204

    assert enviados[0]["subscription_info"]["endpoint"] == NAVEGADOR
    carga = json.loads(enviados[0]["data"])
    assert (carga["title"], carga["url"]) == ("Cambiaste tu contraseña", "/perfil/ajustes")


def test_al_cerrar_sesion_deja_de_recibir(cliente, buzon, sin_pausas, enviados, db):
    sesion = crear_cuenta(cliente, buzon)
    cliente.put(PUSH, json=_suscripcion(), headers=autorizacion(sesion))
    cliente.post("/api/v1/auth/salir", json={"tokenRenovacion": sesion["tokenRenovacion"]})
    assert db.query(SuscripcionPush).count() == 0

    servicio.notificar(db, _Tareas(), sesion["usuario"]["id"], "cuenta", "Hola", "Texto")

    assert enviados == []


class _Tareas:
    def add_task(self, funcion, *argumentos):
        funcion(*argumentos)


def test_la_suscripcion_que_ya_no_existe_se_borra(cliente, ana, enviados, monkeypatch, db):
    class Respuesta:
        status_code = 410

    def caducada(**_):
        raise WebPushException("ya no está", response=Respuesta())

    monkeypatch.setattr(push, "webpush", caducada)
    cliente.put(PUSH, json=_suscripcion(), headers=cabecera_de(ana))

    _cambiar_clave(cliente, ana)

    assert db.query(SuscripcionPush).count() == 0


@pytest.mark.parametrize("error", [WebPushException("fallo"), OSError("sin red"), ValueError("clave mala")])
def test_un_fallo_del_servicio_no_rompe_la_accion_ni_borra(cliente, ana, enviados, monkeypatch, db, error):
    def falla(**_):
        raise error

    monkeypatch.setattr(push, "webpush", falla)
    cliente.put(PUSH, json=_suscripcion(), headers=cabecera_de(ana))

    assert _cambiar_clave(cliente, ana).status_code == 204
    assert db.query(SuscripcionPush).count() == 1


@pytest.mark.parametrize(
    "endpoint",
    [
        "https://atacante.com/robar",
        "http://fcm.googleapis.com/send",
        "https://fcm.googleapis.com.atacante.com/send",
        "https://fcm.googleapis.com:8443/send",
        "https://fcm.googleapis.com:puerto/send",
        "https://169.254.169.254/latest",
    ],
)
def test_solo_se_aceptan_servicios_de_push_conocidos(cliente, ana, endpoint):
    respuesta = cliente.put(PUSH, json=_suscripcion(endpoint), headers=cabecera_de(ana))
    assert (respuesta.status_code, respuesta.json()["codigo"]) == (422, "push_desconocido")


@pytest.mark.parametrize(
    "endpoint",
    [
        "https://web.push.apple.com/abc",
        "https://updates.push.services.mozilla.com/wpush/v2/abc",
        "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ],
)
def test_servicios_de_apple_mozilla_y_windows(endpoint):
    assert push.endpoint_permitido(endpoint)


def test_el_navegador_pasa_a_la_cuenta_que_esta_ahora_y_se_puede_quitar(cliente, ana, buzon, db):
    cliente.put(PUSH, json=_suscripcion(), headers=cabecera_de(ana))
    sesion = crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis")
    luis = autorizacion(sesion)
    cliente.put(PUSH, json=_suscripcion(), headers=luis)
    assert [s.usuario_id for s in db.query(SuscripcionPush)] == [sesion["usuario"]["id"]]

    # Ana ya no es la dueña: no puede quitarla.
    cliente.request("DELETE", PUSH, json={"endpoint": NAVEGADOR}, headers=cabecera_de(ana))
    assert db.query(SuscripcionPush).count() == 1
    cliente.request("DELETE", PUSH, json={"endpoint": NAVEGADOR}, headers=luis)
    db.expire_all()
    assert db.query(SuscripcionPush).count() == 0


def test_se_guardan_como_mucho_diez_navegadores(cliente, ana, db):
    for n in range(servicio.MAX_SUSCRIPCIONES + 2):
        cliente.put(PUSH, json=_suscripcion(f"{NAVEGADOR}-{n}"), headers=cabecera_de(ana))

    endpoints = {s.endpoint for s in db.query(SuscripcionPush)}
    assert len(endpoints) == servicio.MAX_SUSCRIPCIONES
    assert f"{NAVEGADOR}-{servicio.MAX_SUSCRIPCIONES + 1}" in endpoints


def test_los_textos_largos_se_recortan(ana, db, cliente):
    servicio.notificar(db, None, ana["id"], "cuenta", "t" * 150, "x" * 600)
    db.commit()
    aviso = db.query(Notificacion).filter_by(tipo="cuenta", destino="").one()
    assert (len(aviso.titulo), len(aviso.texto)) == (100, 500)


def test_quien_reporta_y_quien_es_sancionado_se_enteran(cliente, r2, ana, catalogo, panel, buzon):
    equipo = autorizacion(panel)
    publicacion_id = publicar(cliente, r2, ana, catalogo).json()["id"]
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    cliente.post(f"/api/v1/publicaciones/{publicacion_id}/reportes", json={"motivo": "fraude"}, headers=luis)
    reporte = cliente.get(f"{PANEL}/reportes", headers=equipo).json()["items"][0]["id"]

    cuerpo = {"accion": "ocultar", "motivo": "Precio engañoso"}
    assert cliente.post(f"{PANEL}/reportes/{reporte}/resolucion", json=cuerpo, headers=equipo).status_code == 204

    assert cliente.get(AVISOS, headers=luis).json()["items"][0]["titulo"] == "Revisamos tu reporte"
    suyo = cliente.get(AVISOS, headers=cabecera_de(ana)).json()["items"][0]
    assert suyo["titulo"] == "Ocultamos tu publicación"
    assert "Precio engañoso" in suyo["texto"]


def test_cambios_del_equipo_avisan_al_vendedor(cliente, r2, ana, catalogo, panel):
    equipo = autorizacion(panel)
    publicacion_id = publicar(cliente, r2, ana, catalogo).json()["id"]
    ruta = f"{PANEL}/publicaciones/{publicacion_id}"

    cliente.patch(ruta, json={"titulo": "Título corregido"}, headers=equipo)
    cliente.post(f"{ruta}/ocultar", json={"motivo": "Revisión"}, headers=equipo)
    cliente.delete(f"{ruta}/ocultar", headers=equipo)
    cliente.delete(ruta, headers=equipo)

    titulos = {a["titulo"] for a in cliente.get(AVISOS, headers=cabecera_de(ana)).json()["items"]}
    assert titulos >= {
        "Editamos tu publicación",
        "Ocultamos tu publicación",
        "Tu publicación vuelve a verse",
        "Eliminamos tu publicación",
    }


def test_las_claves_vapid_tienen_el_formato_del_navegador(capsys):
    publica, privada = claves.generar()
    assert len(publica) == 87
    assert len(privada) == 43
    claves.main()
    salida = capsys.readouterr().out
    assert "VAPID_PUBLIC_KEY=" in salida
    assert "VAPID_PRIVATE_KEY=" in salida


@pytest.mark.parametrize(
    "endpoint",
    [
        "https://atacante.example\\@fcm.googleapis.com/x",
        "https://atacante.example@fcm.googleapis.com/x",
        "https://fcm.googleapis.com /x",
        "https://fcm.googleapis.com\t/x",
    ],
)
def test_no_se_cuela_otra_direccion_con_trucos(endpoint):
    assert not push.endpoint_permitido(endpoint)


def test_no_sigue_redirecciones_ni_llama_a_una_direccion_que_ya_no_se_admite(enviados):
    permitida = push.Destino("1", "https://fcm.googleapis.com/x", "p", "a")
    vieja = push.Destino("2", "https://atacante.example/x", "p", "a")

    assert push.enviar([permitida, vieja], "{}") == ["2"]

    assert len(enviados) == 1
    assert enviados[0]["requests_session"].max_redirects == 0


def test_dos_pestanas_suscribiendo_a_la_vez_no_fallan(cliente, ana, db, monkeypatch):
    cliente.put(PUSH, json=_suscripcion(), headers=cabecera_de(ana))
    fila = db.query(SuscripcionPush).one()
    usuario_id, sesion_id = fila.usuario_id, fila.sesion_id
    datos = servicio.esquemas.Suscripcion.model_validate(_suscripcion())
    buscar, veces = db.scalar, []

    def sin_verla_la_primera_vez(consulta, *args, **kwargs):
        veces.append(1)
        return None if len(veces) == 1 else buscar(consulta, *args, **kwargs)

    monkeypatch.setattr(db, "scalar", sin_verla_la_primera_vez)

    servicio.suscribir(db, usuario_id, sesion_id, datos)

    assert db.query(SuscripcionPush).count() == 1
