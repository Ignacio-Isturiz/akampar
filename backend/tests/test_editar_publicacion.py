"""El vendedor edita todo de su publicación: datos, categoría, ficha, precio, entrega y fotos."""

import pytest

from app.identidad import limites
from app.identidad.modelos import Usuario
from app.publicaciones.modelos import Actividad, Foto, Publicacion
from tests.conftest import BASE, aprobar, autorizacion, cabecera_de, crear_cuenta, datos, publicar, subir_foto

CUENTA = "/api/v1/cuenta/publicaciones"


@pytest.fixture
def mia(cliente, r2, ana, catalogo):
    """Una publicación de Ana con dos fotos y recorte."""
    fotos = [subir_foto(cliente, r2, ana) for _ in range(2)]
    recorte = subir_foto(cliente, r2, ana)
    creada = cliente.post(BASE, json=datos(catalogo, fotos, recorte=recorte), headers=cabecera_de(ana)).json()
    aprobar(creada["id"])
    return {"id": creada["id"], "fotos": fotos, "recorte": recorte}


def _fotos(db, publicacion_id: str) -> list[tuple[int, str]]:
    db.expire_all()
    return [(f.orden, f.clave) for f in db.query(Foto).filter_by(publicacion_id=publicacion_id).order_by(Foto.orden)]


def test_carga_la_publicacion_para_editar_con_atributos_por_id(cliente, ana, catalogo, mia):
    respuesta = cliente.get(f"{CUENTA}/{mia['id']}", headers=cabecera_de(ana))

    assert respuesta.status_code == 200
    editable = respuesta.json()
    atributos = catalogo["atributos"]
    assert editable["categoria"] == "ciclismo"
    assert editable["subcategoria"] == "ciclismo-bicicletas"
    assert editable["atributos"] == {atributos["Marca"]: "GW", atributos["Talla"]: "M"}
    assert [f["clave"] for f in editable["fotos"]] == mia["fotos"]
    assert editable["fotos"][0]["url"].endswith(mia["fotos"][0])
    assert editable["recorte"] == mia["recorte"]
    assert editable["precioMinimo"] == 1_000_000
    assert editable["situacion"] == "activa"


def test_editar_cambia_todo_y_deja_actividad(cliente, r2, ana, catalogo, mia, db):
    nueva = subir_foto(cliente, r2, ana)
    cambios = datos(
        catalogo,
        [nueva, mia["fotos"][1]],
        titulo="Bicicleta de ruta Specialized",
        descripcion="Cambié el grupo y las llantas el mes pasado.",
        estado="Como nuevo",
        subcategoria="ciclismo-bicicletas",
        atributos={catalogo["atributos"]["Marca"]: "Specialized", catalogo["atributos"]["Rodado"]: "29"},
        precio=2_000_000,
        aceptaOfertas=False,
        precioMinimo=1_500_000,
        entrega="envio",
    )

    respuesta = cliente.put(f"{CUENTA}/{mia['id']}", json=cambios, headers=cabecera_de(ana))

    assert (respuesta.status_code, respuesta.json()) == (200, {"situacion": "revision"}), respuesta.text
    aprobar(mia["id"])  # cambió el contenido: no se ve hasta que la aprueben
    detalle = cliente.get(f"{BASE}/{mia['id']}").json()
    assert detalle["titulo"] == "Bicicleta de ruta Specialized"
    assert detalle["precio"] == 2_000_000
    assert detalle["negociable"] is False
    assert detalle["entrega"] == "envio"
    assert detalle["estado"] == "Como nuevo"
    assert detalle["ficha"] == [["Marca", "Specialized"], ["Rodado", "29"]]
    assert _fotos(db, mia["id"]) == [(1, nueva), (2, mia["fotos"][1])]
    # Sale la foto quitada y el recorte viejo (la principal cambió y no se mandó uno nuevo).
    assert sorted(r2.borradas) == sorted([mia["fotos"][0], mia["recorte"]])
    assert db.get(Publicacion, mia["id"]).precio_minimo == 0
    assert db.query(Actividad).order_by(Actividad.id.desc()).first().accion == "editar"


def test_editar_conserva_el_recorte_y_reordena_las_fotos(cliente, r2, ana, catalogo, mia, db):
    invertidas = list(reversed(mia["fotos"]))
    cambios = datos(catalogo, invertidas, recorte=mia["recorte"])

    assert cliente.put(f"{CUENTA}/{mia['id']}", json=cambios, headers=cabecera_de(ana)).status_code == 200

    assert _fotos(db, mia["id"]) == [(0, mia["recorte"]), (1, invertidas[0]), (2, invertidas[1])]
    assert r2.borradas == []


def test_una_publicacion_pausada_recuerda_que_lo_estaba_al_volver_a_revision(cliente, ana, catalogo, mia, db):
    ruta = f"{CUENTA}/{mia['id']}"
    cliente.patch(ruta, json={"situacion": "pausada"}, headers=cabecera_de(ana))

    assert (
        cliente.put(
            ruta, json=datos(catalogo, mia["fotos"], titulo="Bici pausada"), headers=cabecera_de(ana)
        ).status_code
        == 200
    )

    db.expire_all()
    p = db.get(Publicacion, mia["id"])
    assert (p.titulo, p.situacion, p.pausar_al_aprobar) == ("Bici pausada", "revision", True)


@pytest.mark.parametrize(
    ("cambios", "codigo"),
    [
        ({"titulo": "Pistola de aire"}, "contenido_prohibido"),
        ({"descripcion": "Incluye munición de regalo"}, "contenido_prohibido"),
        ({"precio": 100, "precioMinimo": 200}, "precio_invalido"),
        ({"categoria": "no-existe"}, "categoria_invalida"),
        ({"subcategoria": None}, "categoria_invalida"),
        ({"atributos": {}}, "atributo_faltante"),
    ],
)
def test_editar_aplica_las_mismas_reglas_que_publicar(cliente, ana, catalogo, mia, cambios, codigo):
    respuesta = cliente.put(
        f"{CUENTA}/{mia['id']}", json=datos(catalogo, mia["fotos"], **cambios), headers=cabecera_de(ana)
    )

    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == codigo


def test_editar_valida_las_fotos(cliente, r2, ana, catalogo, mia, buzon):
    ruta = f"{CUENTA}/{mia['id']}"
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    ajena = subir_foto(cliente, r2, luis)
    otra = publicar(cliente, r2, ana, catalogo).json()["id"]
    de_otra = _clave_principal(cliente, ana, otra)

    for fotos in ([ajena], [de_otra], ["publicaciones/nada.webp"], [mia["fotos"][0], mia["fotos"][0]], []):
        respuesta = cliente.put(ruta, json=datos(catalogo, fotos), headers=cabecera_de(ana))
        assert respuesta.status_code == 422, fotos
    sin_subir = f"publicaciones/{ana['id']}/{'a' * 32}.webp"
    assert (
        cliente.put(ruta, json=datos(catalogo, [sin_subir]), headers=cabecera_de(ana)).json()["codigo"]
        == "foto_no_subida"
    )
    assert r2.borradas == []


def _clave_principal(cliente, sesion, publicacion_id: str) -> str:
    return cliente.get(f"{CUENTA}/{publicacion_id}", headers=cabecera_de(sesion)).json()["fotos"][0]["clave"]


def test_no_se_editan_publicaciones_ajenas_vendidas_ni_ocultas(cliente, ana, catalogo, mia, buzon, db):
    ruta = f"{CUENTA}/{mia['id']}"
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    assert cliente.get(ruta, headers=luis).status_code == 404
    assert cliente.put(ruta, json=datos(catalogo, mia["fotos"]), headers=luis).status_code == 404
    assert cliente.get(ruta).status_code == 401

    cliente.patch(ruta, json={"situacion": "vendida"}, headers=cabecera_de(ana))
    assert cliente.get(ruta, headers=cabecera_de(ana)).json()["codigo"] == "no_editable"
    assert cliente.put(ruta, json=datos(catalogo, mia["fotos"]), headers=cabecera_de(ana)).status_code == 409

    db.get(Publicacion, mia["id"]).situacion = "oculta"
    db.commit()
    assert cliente.put(ruta, json=datos(catalogo, mia["fotos"]), headers=cabecera_de(ana)).status_code == 403


def test_limite_diario_de_ediciones(cliente, ana, catalogo, mia, monkeypatch):
    monkeypatch.setattr(limites, "EDITAR", limites.Regla("editar", 1, limites.EDITAR.ventana))
    ruta = f"{CUENTA}/{mia['id']}"

    assert cliente.put(ruta, json=datos(catalogo, mia["fotos"]), headers=cabecera_de(ana)).status_code == 200
    assert cliente.put(ruta, json=datos(catalogo, mia["fotos"]), headers=cabecera_de(ana)).status_code == 429


def test_sin_celular_no_se_publica_ni_se_edita(cliente, db, ana, catalogo, mia):
    db.get(Usuario, ana["id"]).telefono = None
    db.commit()
    cuerpo = datos(catalogo, mia["fotos"])

    for respuesta in (
        cliente.post(BASE, json=cuerpo, headers=cabecera_de(ana)),
        cliente.put(f"{CUENTA}/{mia['id']}", json=cuerpo, headers=cabecera_de(ana)),
    ):
        assert respuesta.status_code == 403
        assert respuesta.json()["codigo"] == "falta_celular"
