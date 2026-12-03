"""Catálogo: gestión desde el panel y lectura pública."""

import pytest

from app.catalogo.modelos import Atributo, Categoria
from app.identidad.modelos import Auditoria
from tests.conftest import PANEL, autorizacion

ADMIN = f"{PANEL}/catalogo"
PUBLICO = "/api/v1/catalogo/categorias"


@pytest.fixture
def api(cliente, panel):
    cabecera = autorizacion(panel)

    def pedir(metodo: str, ruta: str, cuerpo: dict | None = None):
        return cliente.request(metodo, f"{ADMIN}{ruta}", json=cuerpo, headers=cabecera)

    return pedir


def _crear(api, nombre: str, padre: str | None = None) -> dict:
    arbol = api("POST", "/categorias", {"nombre": nombre, "padreId": padre}).json()
    todas = arbol + [h for c in arbol for h in c["subcategorias"]]
    return next(c for c in todas if c["nombre"] == nombre)


def test_solo_administradores(cliente):
    assert cliente.get(f"{ADMIN}/categorias").status_code == 401
    assert cliente.post(f"{ADMIN}/categorias", json={"nombre": "Pádel"}).status_code == 401
    assert cliente.get(PUBLICO).json() == []


def test_dos_niveles_con_slug_estable(api):
    padel = _crear(api, "Pádel")
    palas = _crear(api, "Palas", padel["id"])
    assert (padel["slug"], palas["slug"]) == ("padel", "padel-palas")
    assert api("POST", "/categorias", {"nombre": "Redondas", "padreId": palas["id"]}).status_code == 422
    assert api("POST", "/categorias", {"nombre": "padel"}).status_code == 409
    assert api("POST", "/categorias", {"nombre": "--"}).status_code == 422
    renombrada = api("PUT", f"/categorias/{padel['id']}", {"nombre": "Pádel pro", "orden": 2, "activa": True}).json()
    assert renombrada[0]["slug"] == "padel"
    assert _crear(api, "Pádel")["slug"] == "padel-2"
    assert api("PUT", "/categorias/nada", {"nombre": "Xx", "orden": 1, "activa": True}).status_code == 404


def test_atributos_validan_opciones_y_nombres_heredados(api):
    padel = _crear(api, "Pádel")
    palas = _crear(api, "Palas", padel["id"])
    marca = {"nombre": "Marca", "tipo": "texto", "opciones": ["sobra", "esto"]}
    arbol = api("POST", f"/categorias/{padel['id']}/atributos", marca).json()
    assert arbol[0]["atributos"][0]["opciones"] == []
    assert api("POST", f"/categorias/{palas['id']}/atributos", marca).status_code == 409
    ruta = f"/categorias/{palas['id']}/atributos"
    forma = {"nombre": "Forma", "tipo": "lista", "opciones": ["Redonda"]}
    assert api("POST", ruta, forma).status_code == 422
    assert api("POST", ruta, forma | {"opciones": ["Redonda", "redonda"]}).status_code == 422
    forma["opciones"] = ["Redonda", "Diamante"]
    atributo = api("POST", ruta, forma).json()[0]["subcategorias"][0]["atributos"][0]
    # Cambiar el nombre no cambia la clave con la que se guardarán los valores.
    editado = api("PUT", f"/atributos/{atributo['id']}", forma | {"nombre": "Silueta", "activo": False}).json()
    nuevo = editado[0]["subcategorias"][0]["atributos"][0]
    assert (nuevo["nombre"], nuevo["clave"], nuevo["activo"]) == ("Silueta", "forma", False)
    otra = api("POST", ruta, forma).json()
    assert {a["clave"] for a in otra[0]["subcategorias"][0]["atributos"]} == {"forma", "forma-2"}


def test_lo_inactivo_no_se_publica(cliente, api):
    padel = _crear(api, "Pádel")
    _crear(api, "Palas", padel["id"])
    api("POST", f"/categorias/{padel['id']}/atributos", {"nombre": "Marca", "tipo": "texto", "activo": False})
    assert cliente.get(PUBLICO).json()[0]["atributos"] == []
    api("PUT", f"/categorias/{padel['id']}", {"nombre": "Pádel", "orden": 1, "activa": False})
    assert cliente.get(PUBLICO).json() == []
    assert len(api("GET", "/categorias").json()[0]["subcategorias"]) == 1


def _posiciones(filas: list[dict]) -> list[tuple[int, str]]:
    return [(f["orden"], f["nombre"]) for f in filas]


def test_el_orden_empieza_en_uno_y_no_se_repite(api):
    for nombre in ("Ciclismo", "Camping"):
        _crear(api, nombre)
    futbol = _crear(api, "Fútbol")
    assert futbol["orden"] == 3
    editar = {"nombre": "Fútbol", "activa": True}
    arbol = api("PUT", f"/categorias/{futbol['id']}", editar | {"orden": 1}).json()
    assert _posiciones(arbol) == [(1, "Fútbol"), (2, "Ciclismo"), (3, "Camping")]
    # Sin posición se queda donde está; una demasiado alta lo manda al final.
    assert _posiciones(api("PUT", f"/categorias/{futbol['id']}", editar).json())[0] == (1, "Fútbol")
    arbol = api("PUT", f"/categorias/{futbol['id']}", editar | {"orden": 50}).json()
    assert _posiciones(arbol)[-1] == (3, "Fútbol")
    assert api("PUT", f"/categorias/{futbol['id']}", editar | {"orden": 0}).status_code == 422
    # Al crear en una posición ocupada, los demás se corren; al borrar no quedan huecos.
    arbol = api("POST", "/categorias", {"nombre": "Golf", "orden": 2}).json()
    assert _posiciones(arbol) == [(1, "Ciclismo"), (2, "Golf"), (3, "Camping"), (4, "Fútbol")]
    arbol = api("DELETE", f"/categorias/{arbol[1]['id']}").json()
    assert _posiciones(arbol) == [(1, "Ciclismo"), (2, "Camping"), (3, "Fútbol")]
    ruta = f"/categorias/{futbol['id']}/atributos"
    api("POST", ruta, {"nombre": "Marca", "tipo": "texto"})
    arbol = api("POST", ruta, {"nombre": "Talla", "tipo": "texto", "orden": 1}).json()
    atributos = arbol[2]["atributos"]
    assert _posiciones(atributos) == [(1, "Talla"), (2, "Marca")]
    arbol = api("PUT", f"/atributos/{atributos[0]['id']}", {"nombre": "Talla", "tipo": "texto", "orden": 2}).json()
    assert _posiciones(arbol[2]["atributos"]) == [(1, "Marca"), (2, "Talla")]


def test_eliminar_borra_subcategorias_y_atributos(cliente, api, db):
    padel = _crear(api, "Pádel")
    palas = _crear(api, "Palas", padel["id"])
    bolas = _crear(api, "Bolas", padel["id"])
    otra = _crear(api, "Golf")
    for categoria in (padel, palas, bolas, otra):
        nombre = f"Dato de {categoria['nombre']}"
        api("POST", f"/categorias/{categoria['id']}/atributos", {"nombre": nombre, "tipo": "texto"})
    # Una subcategoría se va sola, con sus atributos.
    arbol = api("DELETE", f"/categorias/{bolas['id']}").json()
    assert [h["nombre"] for c in arbol for h in c["subcategorias"]] == ["Palas"]
    assert db.query(Atributo).count() == 3
    # La principal arrastra lo suyo y no toca a las demás.
    assert [c["nombre"] for c in api("DELETE", f"/categorias/{padel['id']}").json()] == ["Golf"]
    assert (db.query(Categoria).count(), db.query(Atributo).count()) == (1, 1)
    assert db.query(Auditoria).filter_by(accion="eliminar_categoria").count() == 2
    assert api("DELETE", f"/categorias/{padel['id']}").status_code == 404
    assert cliente.delete(f"{ADMIN}/categorias/{otra['id']}").status_code == 401


def test_eliminar_atributo_y_fecha_de_creacion(cliente, api, db):
    padel = _crear(api, "Pádel")
    assert padel["creadaEn"]
    ruta = f"/categorias/{padel['id']}/atributos"
    api("POST", ruta, {"nombre": "Marca", "tipo": "texto"})
    marca, talla = api("POST", ruta, {"nombre": "Talla", "tipo": "texto"}).json()[0]["atributos"]
    arbol = api("DELETE", f"/atributos/{marca['id']}").json()
    assert _posiciones(arbol[0]["atributos"]) == [(1, "Talla")]
    assert db.query(Auditoria).filter_by(accion="eliminar_atributo").count() == 1
    assert api("DELETE", f"/atributos/{marca['id']}").status_code == 404
    assert cliente.delete(f"{ADMIN}/atributos/{talla['id']}").status_code == 401
