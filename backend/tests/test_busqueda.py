"""Motor de búsqueda: texto sin tildes, relevancia, corrección, filtros con conteos y sugerencias."""

import pytest

from app.catalogo.modelos import Atributo, Categoria
from app.core.texto import a_slug, plano, raiz, terminos
from app.publicaciones import busqueda
from app.publicaciones.modelos import Publicacion, ValorPublicacion
from tests.conftest import PANEL, UBICACION, aprobar, autorizacion, cabecera_de, crear_cuenta, publicar

BASE = "/api/v1/publicaciones"
CUENTA = "/api/v1/cuenta"


# ------------------------------- Texto comparable -------------------------------


def test_texto_plano_sin_tildes_ni_signos():
    assert plano("  Bicicleta RÍGIDA, ¡como nueva!  ") == "bicicleta rigida como nueva"
    assert a_slug("Número de calzado") == "numero-de-calzado"


@pytest.mark.parametrize(
    ("palabra", "esperada"),
    [("botas", "bota"), ("patines", "patin"), ("bici", "bici"), ("gas", "gas"), ("cascos", "casco")],
)
def test_raiz_quita_el_plural(palabra, esperada):
    assert raiz(palabra) == esperada


def test_terminos_ignoran_palabras_vacias_salvo_si_no_hay_otras():
    assert terminos("Bicicleta de montaña") == ["bicicleta", "montana"]
    assert terminos("de la") == ["de", "la"]
    assert terminos("botas botas") == ["bota"]


# ------------------------------------ Datos ------------------------------------


@pytest.fixture
def tienda(cliente, r2, ana, catalogo, db, buzon):
    """Cinco publicaciones en dos ciudades, con marcas, tallas y colores distintos."""
    for nombre in ("Marca", "Talla", "Rodado"):
        db.get(Atributo, catalogo["atributos"][nombre]).filtrable = True
    cascos = Categoria(nombre="Cascos", slug="ciclismo-cascos", padre_id=catalogo["principal"].id, orden=2)
    db.add(cascos)
    db.commit()
    a = catalogo["atributos"]
    beto = crear_cuenta(cliente, buzon, correo="beto@correo.com", ciudad="Medellín", telefono="3007654321")
    beto = autorizacion(beto) | {"id": beto["usuario"]["id"]}

    medellin = UBICACION | {"lat": 6.2442, "lon": -75.5812, "municipio": "Medellín"}

    def nueva(sesion, titulo, marca, talla, color=None, **cambios):
        if sesion is beto:
            cambios["ubicacion"] = medellin
        atributos = {a["Marca"]: marca}
        if talla:  # solo las bicicletas piden talla y rodado
            atributos |= {a["Talla"]: talla, a["Rodado"]: cambios.pop("rodado", "29")}
        r = publicar(cliente, r2, sesion, catalogo, titulo=titulo, atributos=atributos, color=color, **cambios)
        assert r.status_code == 201, r.text

    nueva(ana, "Bicicleta Trek Marlin 5", "Trek", "M", "Rojo", precio=2_000_000)
    nueva(ana, "Bicicleta rígida GW", "GW", "S", "Negro", precio=900_000, precioMinimo=800_000, rodado="27,5")
    nueva(beto, "Bici de ruta Specialized", "Specialized", "L", "Negro", precio=3_500_000, precioMinimo=0)
    nueva(
        beto,
        "Rodillo de entrenamiento",
        "trek",  # se guarda como «Trek», la escritura que ya existe
        "M",
        descripcion="Ideal para usar con tu bicicleta en casa cuando llueve.",
        precio=400_000,
        precioMinimo=0,
    )
    nueva(
        ana,
        "Casco Giro talla M",
        "Giro",
        None,
        "Blanco",
        subcategoria="ciclismo-cascos",
        precio=150_000,
        precioMinimo=0,
    )
    return {"ana": ana, "beto": beto, "cascos": cascos}


def items(respuesta) -> list[str]:
    assert respuesta.status_code == 200, respuesta.text
    return [i["titulo"] for i in respuesta.json()["items"]]


# ------------------------------------ Texto ------------------------------------


def test_busca_sin_tildes_ni_mayusculas_y_en_plural(cliente, tienda):
    assert items(cliente.get(f"{BASE}?q=RIGIDA")) == ["Bicicleta rígida GW"]
    assert set(items(cliente.get(f"{BASE}?q=bicicletas+trek"))) == {
        "Bicicleta Trek Marlin 5",
        "Rodillo de entrenamiento",
    }


def test_la_ficha_y_el_color_tambien_se_buscan(cliente, tienda):
    assert items(cliente.get(f"{BASE}?q=specialized+negro")) == ["Bici de ruta Specialized"]


def test_mas_relevantes_pone_primero_lo_que_esta_en_el_titulo(cliente, tienda):
    # Título (3) > nombre de la subcategoría «Bicicletas» (2). Por fecha, el «Rodillo» iría primero.
    titulos = items(cliente.get(f"{BASE}?q=bicicleta&orden=relevantes"))
    assert set(titulos[:2]) == {"Bicicleta Trek Marlin 5", "Bicicleta rígida GW"}
    assert items(cliente.get(f"{BASE}?q=bicicleta&orden=recientes"))[0] == "Rodillo de entrenamiento"
    # Sin texto, «relevantes» es lo mismo que «recientes».
    assert items(cliente.get(f"{BASE}?orden=relevantes")) == items(cliente.get(BASE))


def test_un_error_de_tecleo_se_corrige_y_se_avisa(cliente, tienda):
    respuesta = cliente.get(f"{BASE}?q=bicicelta")
    assert respuesta.json()["correccion"] == "bicicleta"
    assert "Bicicleta Trek Marlin 5" in items(respuesta)
    sin_error = cliente.get(f"{BASE}?q=bicicleta").json()
    assert sin_error["correccion"] is None
    nada = cliente.get(f"{BASE}?q=zzzzzz").json()
    assert (nada["total"], nada["correccion"]) == (0, None)


# ----------------------------------- Filtros -----------------------------------


@pytest.mark.parametrize(
    ("consulta", "esperado"),
    [
        ("colores=Negro", {"Bicicleta rígida GW", "Bici de ruta Specialized"}),
        ("colores=Rojo,Blanco", {"Bicicleta Trek Marlin 5", "Casco Giro talla M"}),
        ("atr=marca:trek", {"Bicicleta Trek Marlin 5", "Rodillo de entrenamiento"}),
        ("atr=marca:TREK|gw", {"Bicicleta Trek Marlin 5", "Rodillo de entrenamiento", "Bicicleta rígida GW"}),
        ("atr=marca:trek&atr=talla:m", {"Bicicleta Trek Marlin 5", "Rodillo de entrenamiento"}),
        ("atr=talla:s&colores=Rojo", set()),
        ("atr=rodado:27,5", {"Bicicleta rígida GW"}),
        ("atr=mal-formado", {"Bicicleta Trek Marlin 5", "Bicicleta rígida GW", "Bici de ruta Specialized",
                             "Rodillo de entrenamiento", "Casco Giro talla M"}),
        ("ciudad=medellín", {"Bici de ruta Specialized", "Rodillo de entrenamiento"}),
        ("subcategoria=ciclismo-cascos", {"Casco Giro talla M"}),
    ],
)  # fmt: skip
def test_filtros_nuevos(cliente, tienda, consulta, esperado):
    assert set(items(cliente.get(f"{BASE}?{consulta}"))) == esperado


def test_un_color_fuera_de_la_paleta_no_se_publica(cliente, r2, ana, catalogo):
    assert publicar(cliente, r2, ana, catalogo, color="Fucsia").status_code == 422


def test_la_marca_se_guarda_con_la_escritura_que_ya_existe(db, tienda):
    rodillo = db.query(Publicacion).filter_by(titulo="Rodillo de entrenamiento").one()
    assert rodillo.atributos["Marca"] == "Trek"
    assert db.get(ValorPublicacion, (rodillo.id, "marca")).normal == "trek"


# ----------------------------------- Facetas -----------------------------------


def opciones(faceta: list[dict]) -> dict[str, int]:
    return {o["texto"]: o["cantidad"] for o in faceta}


def test_sin_facetas_no_se_calculan(cliente, tienda):
    assert cliente.get(BASE).json()["facetas"] is None


def test_facetas_sin_categoria(cliente, tienda):
    facetas = cliente.get(f"{BASE}?facetas=true").json()["facetas"]
    assert opciones(facetas["categorias"]) == {"Ciclismo": 5}
    assert facetas["subcategorias"] == []
    assert opciones(facetas["ciudades"]) == {"Bogotá": 3, "Medellín": 2}
    # En el orden de la paleta, no por cantidad.
    assert [o["texto"] for o in facetas["colores"]] == ["Negro", "Blanco", "Rojo"]
    # Sin categoría elegida solo se ofrecen los filtros de las categorías principales (la marca).
    assert [a["clave"] for a in facetas["atributos"]] == ["marca"]
    marca = facetas["atributos"][0]
    assert marca["nombre"] == "Marca"
    assert marca["opciones"][0] == {"valor": "trek", "texto": "Trek", "cantidad": 2}


def test_facetas_con_categoria_ofrecen_los_filtros_de_sus_subcategorias(cliente, tienda):
    facetas = cliente.get(f"{BASE}?facetas=true&categoria=ciclismo").json()["facetas"]
    assert opciones(facetas["subcategorias"]) == {"Bicicletas": 4, "Cascos": 1}
    atributos = {a["clave"]: a for a in facetas["atributos"]}
    assert list(atributos) == ["marca", "talla", "rodado"]
    # La lista sigue el orden de sus opciones y los números van de menor a mayor.
    assert [o["texto"] for o in atributos["talla"]["opciones"]] == ["S", "M", "L"]
    assert [o["texto"] for o in atributos["rodado"]["opciones"]] == ["27,5", "29"]


def test_un_filtro_no_esconde_sus_alternativas(cliente, tienda):
    """Con «Trek» elegida, la faceta de marca sigue contando las otras; las demás facetas sí se reducen."""
    facetas = cliente.get(f"{BASE}?facetas=true&categoria=ciclismo&atr=marca:trek").json()["facetas"]
    atributos = {a["clave"]: opciones(a["opciones"]) for a in facetas["atributos"]}
    assert atributos["marca"] == {"Trek": 2, "GW": 1, "Specialized": 1, "Giro": 1}
    assert atributos["talla"] == {"M": 2}
    assert opciones(facetas["ciudades"]) == {"Bogotá": 1, "Medellín": 1}


def test_las_facetas_respetan_el_texto_buscado(cliente, tienda):
    facetas = cliente.get(f"{BASE}?facetas=true&q=casco").json()["facetas"]
    assert opciones(facetas["categorias"]) == {"Ciclismo": 1}
    assert opciones(facetas["colores"]) == {"Blanco": 1}


def test_atributo_no_filtrable_o_inactivo_no_se_ofrece(cliente, tienda, catalogo, db):
    db.get(Atributo, catalogo["atributos"]["Talla"]).filtrable = False
    db.get(Atributo, catalogo["atributos"]["Rodado"]).activo = False
    db.commit()
    facetas = cliente.get(f"{BASE}?facetas=true&categoria=ciclismo&subcategoria=ciclismo-bicicletas").json()
    assert [a["clave"] for a in facetas["facetas"]["atributos"]] == ["marca"]


# --------------------------- Lo editado se vuelve a indexar ---------------------------


def test_editar_actualiza_texto_y_valores_filtrables(cliente, r2, tienda, catalogo, db):
    giro = db.query(Publicacion).filter_by(titulo="Casco Giro talla M").one()
    original = cliente.get(f"{CUENTA}/publicaciones/{giro.id}", headers=cabecera_de(tienda["ana"])).json()
    assert original["color"] == "Blanco"
    a = catalogo["atributos"]
    cuerpo = {
        "titulo": "Casco POC Ventral",
        "descripcion": original["descripcion"],
        "estado": original["estado"],
        "categoria": "ciclismo",
        "subcategoria": "ciclismo-bicicletas",
        "atributos": {a["Marca"]: "POC", a["Talla"]: "L"},
        "precio": original["precio"],
        "aceptaOfertas": False,
        "color": "Azul",
        "fotos": [f["clave"] for f in original["fotos"]],
    }
    r = cliente.put(f"{CUENTA}/publicaciones/{giro.id}", json=cuerpo, headers=cabecera_de(tienda["ana"]))
    assert r.status_code == 200, r.text
    aprobar(giro.id)
    assert items(cliente.get(f"{BASE}?q=ventral")) == ["Casco POC Ventral"]
    assert items(cliente.get(f"{BASE}?q=giro")) == []
    assert items(cliente.get(f"{BASE}?atr=marca:poc&colores=Azul")) == ["Casco POC Ventral"]
    assert ["Color", "Azul"] in cliente.get(f"{BASE}/{giro.id}").json()["ficha"]


def test_borrar_la_publicacion_borra_sus_valores(cliente, tienda, db):
    giro = db.query(Publicacion).filter_by(titulo="Casco Giro talla M").one().id
    assert db.query(ValorPublicacion).filter_by(publicacion_id=giro).count() == 1
    assert cliente.delete(f"{CUENTA}/publicaciones/{giro}", headers=cabecera_de(tienda["ana"])).status_code == 204
    db.expire_all()
    assert db.query(ValorPublicacion).filter_by(publicacion_id=giro).count() == 0


def test_el_panel_marca_un_atributo_como_filtro(cliente, panel, catalogo):
    cabecera = autorizacion(panel)
    atributo_id = catalogo["atributos"]["Rodado"]
    cuerpo = {"nombre": "Rodado", "tipo": "numero", "filtrable": True}
    arbol = cliente.put(f"{PANEL}/catalogo/atributos/{atributo_id}", json=cuerpo, headers=cabecera).json()
    rodado = next(a for a in arbol[0]["subcategorias"][0]["atributos"] if a["id"] == atributo_id)
    assert rodado["filtrable"] is True
    publico = cliente.get("/api/v1/catalogo/categorias").json()
    assert any(a["filtrable"] for a in publico[0]["subcategorias"][0]["atributos"])


# --------------------------------- Sugerencias ---------------------------------


def sugerir(cliente, q: str) -> dict:
    respuesta = cliente.get(f"{BASE}/sugerencias", params={"q": q})
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def test_sugerencias_completan_con_lo_publicado(cliente, tienda):
    s = sugerir(cliente, "bici")
    assert s["busquedas"][0] == "bicicleta"
    assert {"categoria": "ciclismo", "subcategoria": "ciclismo-bicicletas", "ruta": "Ciclismo › Bicicletas"} in s[
        "categorias"
    ]
    assert s["publicaciones"][0]["titulo"].startswith("Bici")
    assert s["publicaciones"][0]["foto"].startswith("https://fotos.test/")
    assert len(s["publicaciones"]) <= busqueda.MAX_PUBLICACIONES_SUGERIDAS


def test_sugerencias_con_varias_palabras_completan_la_ultima(cliente, tienda):
    assert "bicicleta trek" in sugerir(cliente, "bicicleta tr")["busquedas"]


def test_sugerencias_corrigen_errores(cliente, tienda):
    s = sugerir(cliente, "specialised")
    assert s["correccion"] == "specialized"
    assert [p["titulo"] for p in s["publicaciones"]] == ["Bici de ruta Specialized"]


def test_sugerencias_vacias_con_menos_de_dos_letras(cliente, tienda):
    assert sugerir(cliente, "b") == {"busquedas": [], "categorias": [], "publicaciones": [], "correccion": None}


def test_sugerencias_no_muestran_lo_pausado_ni_categorias_inactivas(cliente, tienda, db):
    for p in db.query(Publicacion).filter(Publicacion.titulo.like("Casco%")):
        p.situacion = "pausada"
    tienda["cascos"].activa = False
    db.commit()
    s = sugerir(cliente, "casco")
    assert s["publicaciones"] == []
    assert s["categorias"] == []


def test_sugerencias_llevan_cache(cliente, tienda):
    respuesta = cliente.get(f"{BASE}/sugerencias?q=trek")
    assert "max-age" in respuesta.headers["cache-control"]
    assert (
        cliente.get(f"{BASE}/sugerencias?q=trek", headers={"If-None-Match": respuesta.headers["etag"]}).status_code
        == 304
    )


# ------------------------------- Valores ya usados -------------------------------


def test_valores_usados_para_autocompletar_la_marca(cliente, tienda, catalogo):
    marca = catalogo["atributos"]["Marca"]
    todos = cliente.get(f"{BASE}/valores", params={"atributo": marca}).json()["valores"]
    assert todos[0] == "Trek"  # la más usada primero
    assert set(todos) == {"Trek", "GW", "Specialized", "Giro"}
    assert cliente.get(f"{BASE}/valores", params={"atributo": marca, "q": "sp"}).json()["valores"] == ["Specialized"]
    # Solo datos de texto: una lista o un número no se autocompletan.
    talla = catalogo["atributos"]["Talla"]
    assert cliente.get(f"{BASE}/valores", params={"atributo": talla}).json()["valores"] == []
    assert cliente.get(f"{BASE}/valores", params={"atributo": "no-existe"}).json()["valores"] == []
    assert cliente.get(f"{BASE}/valores").status_code == 422


def test_el_vocabulario_se_reutiliza_mientras_esta_vigente(db, tienda):
    primero = busqueda.vocabulario(db)
    assert busqueda.vocabulario(db) is primero
    assert primero.frecuencias["bicicleta"] >= 2


def test_rutas_fijas_no_chocan_con_el_detalle(cliente):
    assert cliente.get(f"{BASE}/sugerencias").status_code == 200
    assert cliente.get(f"{BASE}/otra-cosa").status_code == 404


def test_la_ciudad_se_compara_sin_tildes_y_se_muestra_una_sola_vez(cliente, tienda, db):
    db.query(Publicacion).filter_by(titulo="Rodillo de entrenamiento").one().ciudad = "medellin"
    db.query(Publicacion).filter_by(titulo="Casco Giro talla M").one().ciudad = "Colombia"
    db.commit()
    assert set(items(cliente.get(f"{BASE}?ciudad=Medellín"))) == {
        "Bici de ruta Specialized",
        "Rodillo de entrenamiento",
    }
    assert items(cliente.get(f"{BASE}?ciudad=Pasto")) == []
    facetas = cliente.get(f"{BASE}?facetas=true").json()["facetas"]
    # «medellin» y «Medellín» son la misma; «Colombia» (sin ciudad en el perfil) no es una ciudad para filtrar.
    assert opciones(facetas["ciudades"]) == {"Bogotá": 2, "Medellín": 2}
