"""Cuentas de soporte desde el panel y auditoría legible."""

from app import admin_cli
from app.identidad import correo
from app.identidad.modelos import Auditoria, Identidad, Usuario
from tests.conftest import CLAVE, PANEL, autorizacion, codigo_de, crear_cuenta, entrar_admin

SOPORTE = {"nombre": "Sara Soporte", "correo": "Sara@Correo.com"}


def _auditoria(cliente, panel, **filtro):
    return cliente.get(f"{PANEL}/auditoria", params=filtro, headers=autorizacion(panel)).json()["items"]


def test_crear_cuenta_de_soporte_y_entrar_al_panel(cliente, buzon, db, panel):
    assert cliente.post(f"{PANEL}/usuarios/equipo", json=SOPORTE).status_code == 401
    creada = cliente.post(f"{PANEL}/usuarios/equipo", json=SOPORTE, headers=autorizacion(panel))
    assert creada.status_code == 201, creada.text
    assert (creada.json()["rol"], creada.json()["correo"]) == ("admin", "sara@correo.com")
    assert buzon[-1] == ("sara@correo.com", correo.ACCESO_AL_PANEL)
    assert db.query(Usuario).filter_by(correo="sara@correo.com").one().hash_contrasena is None

    # Crea su contraseña con la recuperación de siempre y entra al panel.
    cliente.post("/api/v1/auth/recuperar", json={"correo": "sara@correo.com"})
    codigo = {"correo": "sara@correo.com", "codigo": codigo_de(buzon)}
    token = cliente.post("/api/v1/auth/recuperar/verificar", json=codigo).json()["token"]
    cliente.post("/api/v1/auth/recuperar/nueva", json={"token": token, "contrasena": CLAVE})
    assert entrar_admin(cliente, buzon, "sara@correo.com")["usuario"]["nombre"] == "Sara Soporte"


def test_no_se_crea_soporte_sobre_una_cuenta_existente(cliente, buzon, panel):
    crear_cuenta(cliente, buzon, correo="sara@correo.com")
    repetida = cliente.post(f"{PANEL}/usuarios/equipo", json=SOPORTE, headers=autorizacion(panel))
    assert (repetida.status_code, repetida.json()["codigo"]) == (409, "correo_en_uso")


def test_nombrar_a_quien_no_tiene_contrasena_le_explica_como_crearla(cliente, buzon, db, panel):
    usuario = Usuario(correo="goo@correo.com", nombre="Gloria", acepto_terminos_en=db.query(Usuario).first().creado_en)
    db.add(usuario)
    db.flush()
    db.add(Identidad(usuario_id=usuario.id, proveedor="google", sujeto="1"))
    db.commit()
    cliente.put(f"{PANEL}/usuarios/{usuario.id}/rol", json={"rol": "admin"}, headers=autorizacion(panel))
    assert buzon[-1] == ("goo@correo.com", correo.ACCESO_AL_PANEL)


def test_la_auditoria_dice_sobre_quien_y_se_filtra_por_tema(cliente, buzon, panel):
    cliente.post(f"{PANEL}/usuarios/equipo", json=SOPORTE, headers=autorizacion(panel))
    cuentas = _auditoria(cliente, panel, tema="cuentas")
    assert [(a["accion"], a["titulo"], a["usuario"]) for a in cuentas] == [
        ("crear_soporte", "Sara Soporte", "Jefa"),
        ("nombrar_admin_consola", "Jefa", None),
    ]
    assert {a["accion"] for a in _auditoria(cliente, panel, tema="accesos")} == {"ingreso"}


def test_lo_eliminado_conserva_su_nombre_pero_las_personas_no(cliente, buzon, db, panel):
    cabecera = autorizacion(panel)
    categorias = f"{PANEL}/catalogo/categorias"
    cliente.post(categorias, json={"nombre": "Escalada"}, headers=cabecera)
    categoria = next(c for c in cliente.get(categorias, headers=cabecera).json() if c["nombre"] == "Escalada")
    cliente.delete(f"{categorias}/{categoria['id']}", headers=cabecera)
    assert [a["titulo"] for a in _auditoria(cliente, panel, tema="categorias")] == ["Escalada", "Escalada"]

    ana = crear_cuenta(cliente, buzon)
    cliente.delete(f"{PANEL}/usuarios/{ana['usuario']['id']}", headers=cabecera)
    assert _auditoria(cliente, panel, tema="cuentas")[0]["titulo"] == ""
    assert db.query(Auditoria).filter_by(accion="eliminar_usuario").one().detalle is None


def test_quitar_por_consola_queda_registrado(cliente, db, panel):
    admin_cli.quitar(db, "jefa@correo.com")
    assert db.query(Auditoria).filter_by(accion="quitar_admin_consola").one().admin_id is None
