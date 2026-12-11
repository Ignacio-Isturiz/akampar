"""Panel: ingreso en dos pasos, separación de sesiones y gestión de usuarios."""

import pytest

from app import admin_cli
from app.identidad.modelos import Auditoria, Usuario
from tests.conftest import ADMIN, CLAVE, PANEL, autorizacion, codigo_de, crear_cuenta, entrar_admin, nombrar

WEB = {"X-Akampar-Cliente": "web"}


def test_ingreso_en_dos_pasos_y_cookie_propia(cliente, panel):
    assert panel["usuario"]["correo"] == ADMIN
    assert cliente.cookies.get("akampar_admin")
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(panel)).status_code == 200


def test_sin_permiso_o_con_clave_errada_responde_igual(cliente, buzon, db, sin_pausas):
    crear_cuenta(cliente, buzon)
    enviados = len(buzon)
    sin_rol = cliente.post(f"{PANEL}/auth/login", json={"correo": "ana@correo.com", "contrasena": CLAVE})
    nombrar(db, "ana@correo.com")
    errada = cliente.post(f"{PANEL}/auth/login", json={"correo": "ana@correo.com", "contrasena": "Otra12345"})
    assert sin_rol.status_code == errada.status_code == 401
    assert sin_rol.json() == errada.json()
    assert len(buzon) == enviados


def test_codigo_errado_se_agota(cliente, buzon, db, sin_pausas):
    crear_cuenta(cliente, buzon, correo=ADMIN)
    nombrar(db, ADMIN)
    ingreso = {"correo": ADMIN, "contrasena": CLAVE}
    desafio = cliente.post(f"{PANEL}/auth/login", json=ingreso).json()["desafioId"]
    bueno = codigo_de(buzon)
    malo = "000000" if bueno != "000000" else "111111"
    for _ in range(5):
        assert cliente.post(f"{PANEL}/auth/verificar", json={"desafioId": desafio, "codigo": malo}).status_code == 400
    assert cliente.post(f"{PANEL}/auth/verificar", json={"desafioId": desafio, "codigo": bueno}).status_code == 400


def test_las_sesiones_de_usuario_y_panel_no_se_mezclan(cliente, panel):
    ingreso = {"correo": ADMIN, "contrasena": CLAVE, "cliente": "app"}
    normal = cliente.post("/api/v1/auth/login", json=ingreso).json()
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(normal)).status_code == 401
    assert cliente.get("/api/v1/cuenta", headers=autorizacion(panel)).status_code == 401
    # El token del panel no se puede canjear en la ruta de usuarios.
    cruzado = cliente.post("/api/v1/auth/renovar", json={"tokenRenovacion": cliente.cookies.get("akampar_admin")})
    assert cruzado.status_code == 401
    assert cliente.get(f"{PANEL}/usuarios").status_code == 401


def test_renovar_y_salir_exigen_cabecera(cliente, panel):
    assert cliente.post(f"{PANEL}/auth/renovar").status_code == 403
    nueva = cliente.post(f"{PANEL}/auth/renovar", headers=WEB)
    assert nueva.status_code == 200
    assert cliente.post(f"{PANEL}/auth/salir", headers=WEB).status_code == 204
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(nueva.json())).status_code == 401


def test_quitar_el_rol_corta_el_acceso(cliente, db, panel):
    admin_cli.quitar(db, ADMIN)
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(panel)).status_code == 401
    with pytest.raises(admin_cli.ErrorComando):
        admin_cli.quitar(db, ADMIN)


def test_el_permiso_se_comprueba_en_cada_peticion(cliente, db, panel):
    db.query(Usuario).update({Usuario.rol: "usuario"})
    db.commit()
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(panel)).status_code == 403
    assert cliente.post(f"{PANEL}/auth/renovar", headers=WEB).status_code == 403


def test_listar_buscar_y_paginar(cliente, buzon, panel):
    crear_cuenta(cliente, buzon, correo="beto@correo.com", nombre="Beto Ruiz")
    cabecera = autorizacion(panel)

    def listar(**filtro):
        return cliente.get(f"{PANEL}/usuarios", params=filtro, headers=cabecera)

    pagina = listar(porPagina=1).json()
    assert pagina["total"] == 2
    assert len(pagina["items"]) == 1
    assert "hashContrasena" not in pagina["items"][0]
    assert [u["correo"] for u in listar(q="BETO").json()["items"]] == ["beto@correo.com"]
    assert listar(q="%").json()["total"] == 0
    assert listar(porPagina=500).status_code == 422
    assert cliente.get(f"{PANEL}/usuarios/no-existe", headers=cabecera).status_code == 404


def test_suspender_cierra_sesiones_y_reactivar_devuelve_el_acceso(cliente, buzon, db, panel):
    beto = crear_cuenta(cliente, buzon, correo="beto@correo.com")
    cabecera = autorizacion(panel)
    ruta = f"{PANEL}/usuarios/{beto['usuario']['id']}"
    suspendido = cliente.post(f"{ruta}/suspension", json={"motivo": "Publicó algo prohibido"}, headers=cabecera)
    assert suspendido.json()["suspendidoEn"]
    assert cliente.get("/api/v1/cuenta", headers=autorizacion(beto)).status_code == 401
    ingreso = {"correo": "beto@correo.com", "contrasena": CLAVE}
    assert cliente.post("/api/v1/auth/login", json=ingreso).status_code == 423
    for estado in ("suspendidos", "activos"):
        filtro = cliente.get(f"{PANEL}/usuarios", params={"estado": estado}, headers=cabecera).json()
        assert filtro["total"] == 1
    assert cliente.delete(f"{ruta}/suspension", headers=cabecera).json()["suspendidoEn"] is None
    assert cliente.post("/api/v1/auth/login", json=ingreso).status_code == 200
    assert cliente.get(ruta, headers=cabecera).status_code == 200
    acciones = {a.accion for a in db.query(Auditoria)}
    assert {"ingreso", "suspender_usuario", "reactivar_usuario"} <= acciones


def test_no_se_suspende_a_un_administrador(cliente, panel):
    ruta = f"{PANEL}/usuarios/{panel['usuario']['id']}/suspension"
    respuesta = cliente.post(ruta, json={"motivo": "prueba"}, headers=autorizacion(panel))
    assert respuesta.status_code == 409


def test_comando_crea_un_administrador_nuevo(motor, db, monkeypatch, capsys):
    monkeypatch.setattr(admin_cli, "motor", lambda: motor)
    monkeypatch.setattr(admin_cli.getpass, "getpass", lambda _: CLAVE)
    assert admin_cli.principal(["crear", "Nueva@Correo.com", "Nueva Persona"]) == 0
    assert db.query(Usuario).one().rol == "admin"
    assert admin_cli.principal(["quitar", "nueva@correo.com"]) == 0
    assert admin_cli.principal(["crear", "sin-arroba"]) == 1
    assert admin_cli.principal(["crear", "otra@correo.com"]) == 1
    assert "nombre" in capsys.readouterr().err


@pytest.mark.parametrize("respuestas", [["Segura123", "Distinta123"], ["corta", "corta"]])
def test_comando_rechaza_contrasenas_malas(db, monkeypatch, respuestas):
    claves = iter(respuestas)
    monkeypatch.setattr(admin_cli.getpass, "getpass", lambda _: next(claves))
    with pytest.raises(admin_cli.ErrorComando):
        admin_cli.crear(db, "x@correo.com", "Equis")


def test_eliminar_usuario_cierra_su_sesion(cliente, buzon, db, panel):
    ana = crear_cuenta(cliente, buzon)
    ruta = f"{PANEL}/usuarios/{ana['usuario']['id']}"
    assert cliente.delete(ruta).status_code == 401
    assert cliente.delete(ruta, headers=autorizacion(panel)).status_code == 204
    assert cliente.get("/api/v1/cuenta", headers=autorizacion(ana)).status_code == 401
    renovacion = {"tokenRenovacion": ana["tokenRenovacion"]}
    assert cliente.post("/api/v1/auth/renovar", json=renovacion).status_code == 401
    assert db.query(Usuario).filter_by(correo="ana@correo.com").count() == 0
    assert db.query(Auditoria).filter_by(accion="eliminar_usuario").count() == 1
    assert cliente.delete(ruta, headers=autorizacion(panel)).status_code == 404
    propia = f"{PANEL}/usuarios/{panel['usuario']['id']}"
    assert cliente.delete(propia, headers=autorizacion(panel)).status_code == 409


# ----------------------------------- Roles -----------------------------------


def test_nombrar_y_quitar_admin_desde_el_panel(cliente, buzon, db, panel):
    beto = crear_cuenta(cliente, buzon, correo="beto@correo.com", nombre="Beto Ruiz")
    cabecera = autorizacion(panel)
    ruta = f"{PANEL}/usuarios/{beto['usuario']['id']}/rol"

    assert cliente.put(ruta, json={"rol": "admin"}).status_code == 401
    assert cliente.put(ruta, json={"rol": "admin"}, headers=autorizacion(beto)).status_code == 401
    assert cliente.put(ruta, json={"rol": "jefe"}, headers=cabecera).status_code == 422
    assert cliente.put(ruta, json={"rol": "admin"}, headers=cabecera).json()["rol"] == "admin"
    admins = cliente.get(f"{PANEL}/usuarios", params={"rol": "admin"}, headers=cabecera).json()
    assert admins["total"] == 2

    # Beto entra al panel; al quitarle el rol, su sesión del panel se cierra pero la de la app sigue.
    beto_panel = entrar_admin(cliente, buzon, "beto@correo.com")
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(beto_panel)).status_code == 200
    assert cliente.put(ruta, json={"rol": "usuario"}, headers=cabecera).json()["rol"] == "usuario"
    assert cliente.put(ruta, json={"rol": "usuario"}, headers=cabecera).status_code == 200  # repetir no falla
    assert cliente.get(f"{PANEL}/usuarios", headers=autorizacion(beto_panel)).status_code == 401
    assert cliente.get("/api/v1/cuenta", headers=autorizacion(beto)).status_code == 200
    acciones = [a.accion for a in db.query(Auditoria)]
    assert acciones.count("nombrar_admin") == acciones.count("quitar_admin") == 1


def test_nadie_cambia_su_propio_rol_ni_nombra_a_un_suspendido(cliente, buzon, panel):
    cabecera = autorizacion(panel)
    propio = cliente.put(f"{PANEL}/usuarios/{panel['usuario']['id']}/rol", json={"rol": "usuario"}, headers=cabecera)
    assert propio.status_code == 409
    beto = crear_cuenta(cliente, buzon, correo="beto@correo.com")
    ruta = f"{PANEL}/usuarios/{beto['usuario']['id']}"
    cliente.post(f"{ruta}/suspension", json={"motivo": "Spam"}, headers=cabecera)
    assert cliente.put(f"{ruta}/rol", json={"rol": "admin"}, headers=cabecera).status_code == 409
    assert cliente.put(f"{PANEL}/usuarios/nadie/rol", json={"rol": "admin"}, headers=cabecera).status_code == 404


def test_un_usuario_normal_no_entra_a_ninguna_ruta_del_panel(cliente, buzon):
    ana = autorizacion(crear_cuenta(cliente, buzon))
    for metodo, ruta in [
        ("get", "/usuarios"),
        ("put", "/usuarios/x/rol"),
        ("get", "/publicaciones/x"),
        ("patch", "/publicaciones/x"),
        ("delete", "/publicaciones/x"),
        ("get", "/reportes"),
        ("post", "/reportes/x/resolucion"),
    ]:
        assert cliente.request(metodo, f"{PANEL}{ruta}", headers=ana, json={}).status_code == 401
