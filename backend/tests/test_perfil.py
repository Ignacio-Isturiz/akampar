"""Editar el perfil (nombre, ciudad, teléfono) y la foto de perfil, que es pública y moderable."""

import pytest

from app.identidad import limites
from app.identidad.modelos import Auditoria, Usuario
from tests.conftest import BASE, CLAVE, PANEL, aprobar, autorizacion, cabecera_de, crear_cuenta, datos, subir_foto

CUENTA = "/api/v1/cuenta"


def subir_avatar(cliente, r2, sesion, tipo="image/webp", tamano=1000) -> str:
    respuesta = cliente.post(f"{CUENTA}/foto/firma", json={"tipo": tipo, "tamano": tamano}, headers=cabecera_de(sesion))
    assert respuesta.status_code == 201, respuesta.text
    clave = respuesta.json()["clave"]
    r2.subidas.add(clave)
    return clave


def test_editar_nombre_ciudad_y_telefono(cliente, ana, db):
    cambios = {"nombre": "Ana María Pérez", "ciudad": "Medellín", "telefono": "3109876543"}

    respuesta = cliente.patch(CUENTA, json=cambios, headers=cabecera_de(ana))

    assert respuesta.status_code == 200
    assert respuesta.json() | cambios == respuesta.json()
    assert respuesta.json()["correo"] == "ana@correo.com"
    assert cliente.get(CUENTA, headers=cabecera_de(ana)).json()["nombre"] == "Ana María Pérez"


@pytest.mark.parametrize(
    "cambios",
    [
        {"nombre": "A", "ciudad": "Cali", "telefono": "3001234567"},
        {"nombre": "Ana 123", "ciudad": "Cali", "telefono": "3001234567"},
        {"nombre": "Ana", "ciudad": "  ", "telefono": "3001234567"},
        {"nombre": "Ana", "ciudad": "Cali"},
        {"nombre": "Ana", "ciudad": "Cali", "telefono": None},
        {"nombre": "Ana", "ciudad": "Cali", "telefono": "12345"},
        {"nombre": "Ana", "ciudad": "Cali", "telefono": "3001234567", "correo": "otra@correo.com"},
    ],
)
def test_editar_perfil_valida_los_datos(cliente, ana, cambios):
    assert cliente.patch(CUENTA, json=cambios, headers=cabecera_de(ana)).status_code == 422


def test_editar_perfil_exige_sesion(cliente):
    assert cliente.patch(CUENTA, json={"nombre": "Ana", "ciudad": "Cali"}).status_code == 401
    assert cliente.post(f"{CUENTA}/foto/firma", json={"tipo": "image/webp", "tamano": 10}).status_code == 401
    assert cliente.put(f"{CUENTA}/foto", json={"clave": "x"}).status_code == 401


def test_poner_cambiar_y_quitar_la_foto(cliente, r2, ana, db):
    primera = subir_avatar(cliente, r2, ana)
    assert primera.startswith(f"perfiles/{ana['id']}/")

    puesta = cliente.put(f"{CUENTA}/foto", json={"clave": primera}, headers=cabecera_de(ana))
    assert puesta.status_code == 200
    assert puesta.json()["foto"] == f"https://fotos.test/{primera}"

    segunda = subir_avatar(cliente, r2, ana)
    cliente.put(f"{CUENTA}/foto", json={"clave": segunda}, headers=cabecera_de(ana))
    assert r2.borradas == [primera]

    quitada = cliente.delete(f"{CUENTA}/foto", headers=cabecera_de(ana))
    assert quitada.json()["foto"] is None
    assert r2.borradas == [primera, segunda]


def test_firmar_la_foto_valida_tipo_tamano_y_limite(cliente, r2, ana, monkeypatch):
    ruta = f"{CUENTA}/foto/firma"
    assert cliente.post(ruta, json={"tipo": "image/gif", "tamano": 10}, headers=cabecera_de(ana)).status_code == 422
    assert cliente.post(ruta, json={"tipo": "image/webp", "tamano": 10**9}, headers=cabecera_de(ana)).status_code == 422
    monkeypatch.setattr(limites, "FIRMA_FOTO", limites.Regla("firma-foto", 1, limites.FIRMA_FOTO.ventana))
    subir_avatar(cliente, r2, ana)
    assert cliente.post(ruta, json={"tipo": "image/webp", "tamano": 10}, headers=cabecera_de(ana)).status_code == 429


def test_solo_acepta_una_foto_de_perfil_propia_y_subida(cliente, r2, ana, buzon):
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    ajena = subir_avatar(cliente, r2, luis)
    de_publicacion = subir_foto(cliente, r2, ana)
    sin_subir = f"perfiles/{ana['id']}/{'b' * 32}.webp"

    for clave, codigo in ((ajena, "foto_invalida"), (de_publicacion, "foto_invalida"), (sin_subir, "foto_no_subida")):
        respuesta = cliente.put(f"{CUENTA}/foto", json={"clave": clave}, headers=cabecera_de(ana))
        assert respuesta.status_code == 422
        assert respuesta.json()["codigo"] == codigo


def test_la_foto_se_ve_junto_al_vendedor(cliente, r2, ana, catalogo):
    clave = subir_avatar(cliente, r2, ana)
    cliente.put(f"{CUENTA}/foto", json={"clave": clave}, headers=cabecera_de(ana))
    creada = cliente.post(BASE, json=datos(catalogo, [subir_foto(cliente, r2, ana)]), headers=cabecera_de(ana)).json()

    assert creada["vendedor"]["foto"] == f"https://fotos.test/{clave}"
    aprobar(creada["id"])
    assert cliente.get(f"{BASE}/{creada['id']}").json()["vendedor"]["foto"] == f"https://fotos.test/{clave}"


def test_eliminar_la_cuenta_borra_la_foto_de_perfil(cliente, r2, ana, db):
    clave = subir_avatar(cliente, r2, ana)
    cliente.put(f"{CUENTA}/foto", json={"clave": clave}, headers=cabecera_de(ana))

    respuesta = cliente.request("DELETE", CUENTA, json={"contrasena": CLAVE}, headers=cabecera_de(ana))

    assert respuesta.status_code == 204
    assert clave in r2.borradas


def test_el_panel_quita_una_foto_inapropiada_y_queda_auditado(cliente, r2, ana, panel, db):
    clave = subir_avatar(cliente, r2, ana)
    cliente.put(f"{CUENTA}/foto", json={"clave": clave}, headers=cabecera_de(ana))
    ruta = f"{PANEL}/usuarios/{ana['id']}/foto"
    equipo = autorizacion(panel)

    assert cliente.get(f"{PANEL}/usuarios/{ana['id']}", headers=equipo).json()["foto"].endswith(clave)
    assert cliente.delete(ruta, headers=cabecera_de(ana)).status_code == 401
    respuesta = cliente.delete(ruta, headers=equipo)

    assert respuesta.status_code == 200
    assert respuesta.json()["foto"] is None
    assert r2.borradas == [clave]
    db.expire_all()
    assert db.get(Usuario, ana["id"]).foto is None
    assert db.query(Auditoria).filter_by(accion="quitar_foto_perfil", objeto_id=ana["id"]).count() == 1
    assert cliente.delete(ruta, headers=equipo).json()["codigo"] == "sin_foto"


def test_la_auditoria_muestra_a_quien_se_le_quito_la_foto(cliente, r2, ana, panel):
    clave = subir_avatar(cliente, r2, ana)
    cliente.put(f"{CUENTA}/foto", json={"clave": clave}, headers=cabecera_de(ana))
    equipo = autorizacion(panel)
    cliente.delete(f"{PANEL}/usuarios/{ana['id']}/foto", headers=equipo)

    items = cliente.get(f"{PANEL}/auditoria?tema=cuentas", headers=equipo).json()["items"]

    assert {"accion": "quitar_foto_perfil", "titulo": "Ana Pérez"}.items() <= items[0].items()


def test_se_puede_crear_la_cuenta_sin_ciudad_y_quitarla_del_perfil(cliente, buzon, db):
    sesion = crear_cuenta(cliente, buzon, correo="sin@correo.com", ciudad=None)
    assert sesion["usuario"]["ciudad"] is None

    cambios = {"nombre": "Ana", "telefono": "3001234567", "ciudad": None}
    respuesta = cliente.patch(CUENTA, json=cambios, headers=autorizacion(sesion))

    assert respuesta.status_code == 200, respuesta.text
    assert respuesta.json()["ciudad"] is None
