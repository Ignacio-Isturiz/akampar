from datetime import timedelta

import pytest
from sqlalchemy import select

from app.identidad import sesiones
from app.identidad.modelos import Sesion, TokenRenovacion, Usuario
from tests.conftest import CLAVE, autorizacion, codigo_de, crear_cuenta

AUTH = "/api/v1/auth"
CUENTA = "/api/v1/cuenta"
WEB = {"X-Akampar-Cliente": "web"}


def _login(cliente, contrasena=CLAVE, cliente_tipo="app"):
    cuerpo = {"correo": "ana@correo.com", "contrasena": contrasena, "cliente": cliente_tipo}
    return cliente.post(f"{AUTH}/login", json=cuerpo)


def _renovar(cliente, token):
    return cliente.post(f"{AUTH}/renovar", json={"tokenRenovacion": token})


def test_la_web_usa_cookie_httponly_y_exige_cabecera(cliente, buzon):
    crear_cuenta(cliente, buzon)
    respuesta = _login(cliente, cliente_tipo="web")

    assert respuesta.json()["tokenRenovacion"] is None
    cookie = respuesta.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=strict" in cookie
    assert cliente.post(f"{AUTH}/renovar", json={}).json()["codigo"] == "csrf"
    assert cliente.post(f"{AUTH}/renovar", json={}, headers=WEB).status_code == 200
    assert cliente.post(f"{AUTH}/salir", json={}, headers=WEB).status_code == 204
    assert cliente.post(f"{AUTH}/renovar", json={}, headers=WEB).status_code == 401


def test_el_token_rota_y_reutilizarlo_cierra_todo(cliente, buzon, monkeypatch):
    primera = crear_cuenta(cliente, buzon)
    otro_equipo = _login(cliente).json()
    segunda = _renovar(cliente, primera["tokenRenovacion"]).json()
    tercera = _renovar(cliente, segunda["tokenRenovacion"]).json()
    assert segunda["tokenRenovacion"] != primera["tokenRenovacion"]
    monkeypatch.setattr(sesiones, "MARGEN_CONCURRENCIA", timedelta(0))

    assert _renovar(cliente, primera["tokenRenovacion"]).status_code == 401

    assert _renovar(cliente, tercera["tokenRenovacion"]).status_code == 401
    assert cliente.get(CUENTA, headers=autorizacion(otro_equipo)).status_code == 401


def test_una_respuesta_perdida_no_cierra_los_otros_dispositivos(cliente, buzon, monkeypatch):
    primera = crear_cuenta(cliente, buzon)
    otro_equipo = _login(cliente).json()
    perdida = _renovar(cliente, primera["tokenRenovacion"]).json()
    monkeypatch.setattr(sesiones, "MARGEN_CONCURRENCIA", timedelta(0))

    assert _renovar(cliente, primera["tokenRenovacion"]).status_code == 401

    assert _renovar(cliente, perdida["tokenRenovacion"]).status_code == 401
    assert cliente.get(CUENTA, headers=autorizacion(otro_equipo)).status_code == 200


def test_dos_renovaciones_casi_simultaneas_no_cierran_la_sesion(cliente, buzon):
    primera = crear_cuenta(cliente, buzon)
    segunda = _renovar(cliente, primera["tokenRenovacion"]).json()

    assert _renovar(cliente, primera["tokenRenovacion"]).status_code == 409
    assert _renovar(cliente, segunda["tokenRenovacion"]).status_code == 200


def test_los_tokens_se_guardan_como_hash(cliente, buzon, db):
    sesion = crear_cuenta(cliente, buzon)

    assert db.scalar(select(TokenRenovacion)).hash != sesion["tokenRenovacion"]


@pytest.mark.parametrize("cabecera", [{}, {"Authorization": "Bearer basura"}, {"Authorization": "Basic x"}])
def test_la_cuenta_exige_sesion(cliente, cabecera):
    assert cliente.get(CUENTA, headers=cabecera).status_code == 401


def test_salir_invalida_el_acceso_de_inmediato(cliente, buzon):
    sesion = crear_cuenta(cliente, buzon)

    cliente.post(f"{AUTH}/salir", json={"tokenRenovacion": sesion["tokenRenovacion"]})

    assert cliente.get(CUENTA, headers=autorizacion(sesion)).status_code == 401


def test_recuperar_contrasena(cliente, buzon, sin_pausas):
    anterior = crear_cuenta(cliente, buzon)
    assert cliente.post(f"{AUTH}/recuperar", json={"correo": "ana@correo.com"}).status_code == 202
    codigo = codigo_de(buzon)
    token = cliente.post(f"{AUTH}/recuperar/verificar", json={"correo": "ana@correo.com", "codigo": codigo}).json()
    nueva = {"token": token["token"], "contrasena": "Renovada456*"}

    assert cliente.post(f"{AUTH}/recuperar/nueva", json=nueva).status_code == 204

    assert cliente.post(f"{AUTH}/recuperar/nueva", json=nueva).json()["codigo"] == "token_invalido"
    assert cliente.get(CUENTA, headers=autorizacion(anterior)).status_code == 401
    assert _login(cliente).status_code == 401
    assert _login(cliente, "Renovada456*").status_code == 200


def test_recuperar_no_revela_cuentas(cliente, buzon):
    respuesta = cliente.post(f"{AUTH}/recuperar", json={"correo": "nadie@correo.com"})
    verificar = {"correo": "nadie@correo.com", "codigo": "123456"}

    assert respuesta.status_code == 202
    assert buzon == []
    assert cliente.post(f"{AUTH}/recuperar/verificar", json=verificar).json()["codigo"] == "codigo_invalido"


def test_codigo_de_recuperacion_equivocado(cliente, buzon, sin_pausas):
    crear_cuenta(cliente, buzon)
    cliente.post(f"{AUTH}/recuperar", json={"correo": "ana@correo.com"})
    malo = "000000" if codigo_de(buzon) != "000000" else "111111"

    cuerpo = {"correo": "ana@correo.com", "codigo": malo}

    assert cliente.post(f"{AUTH}/recuperar/verificar", json=cuerpo).status_code == 400


def test_cambiar_contrasena_cierra_las_demas_sesiones(cliente, buzon):
    actual = crear_cuenta(cliente, buzon)
    otra = _login(cliente).json()
    mal = {"actual": "Equivocada1", "nueva": "Renovada456*"}
    assert cliente.post(f"{CUENTA}/contrasena", json=mal, headers=autorizacion(actual)).status_code == 400
    bien = {"actual": CLAVE, "nueva": "Renovada456*"}

    assert cliente.post(f"{CUENTA}/contrasena", json=bien, headers=autorizacion(actual)).status_code == 204

    assert cliente.get(CUENTA, headers=autorizacion(actual)).status_code == 200
    assert cliente.get(CUENTA, headers=autorizacion(otra)).status_code == 401


def test_eliminar_cuenta_borra_todo(cliente, buzon, db):
    sesion = crear_cuenta(cliente, buzon)

    def borrar(contrasena):
        return cliente.request("DELETE", CUENTA, json={"contrasena": contrasena}, headers=autorizacion(sesion))

    assert borrar("Equivocada1").status_code == 400
    assert borrar(CLAVE).status_code == 204
    assert db.scalar(select(Usuario)) is None
    assert db.scalar(select(Sesion)) is None
    assert db.scalar(select(TokenRenovacion)) is None
    assert cliente.get(CUENTA, headers=autorizacion(sesion)).status_code == 401
