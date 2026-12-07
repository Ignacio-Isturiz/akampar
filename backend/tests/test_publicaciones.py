"""Publicar con fotos, leer con caché, gestionar las propias, reportar y moderar."""

import pytest

from app.catalogo.modelos import Atributo, Categoria
from app.core import almacenamiento
from app.core.config import ajustes
from app.identidad import limites
from app.identidad.modelos import Auditoria, Usuario
from app.publicaciones.modelos import Actividad, Foto, Publicacion
from tests.conftest import CLAVE, PANEL, autorizacion, crear_cuenta

BASE = "/api/v1/publicaciones"
CUENTA = "/api/v1/cuenta"


class FakeR2:
    def __init__(self):
        self.subidas: set[str] = set()
        self.borradas: list[str] = []


@pytest.fixture
def r2(monkeypatch):
    fake = FakeR2()
    for nombre, valor in {
        "R2_ACCOUNT_ID": "cuenta",
        "R2_ACCESS_KEY_ID": "acceso",
        "R2_SECRET_ACCESS_KEY": "secreto",
        "R2_BUCKET": "fotos",
        "R2_PUBLIC_URL": "https://fotos.test/",
    }.items():
        monkeypatch.setenv(nombre, valor)
    ajustes.cache_clear()
    monkeypatch.setattr(
        almacenamiento,
        "firmar_subida",
        lambda clave, tipo, tamano: {"url": f"https://r2.test/{clave}", "cabeceras": {}},
    )
    monkeypatch.setattr(almacenamiento, "existe", lambda clave: clave in fake.subidas)
    monkeypatch.setattr(almacenamiento, "borrar", lambda claves: fake.borradas.extend(claves))
    return fake


@pytest.fixture
def catalogo(db):
    ciclismo = Categoria(nombre="Ciclismo", slug="ciclismo", orden=1)
    db.add(ciclismo)
    db.flush()
    bicis = Categoria(nombre="Bicicletas", slug="ciclismo-bicicletas", padre_id=ciclismo.id, orden=1)
    db.add(bicis)
    db.flush()
    db.add_all(
        [
            Atributo(categoria_id=ciclismo.id, nombre="Marca", clave="marca", tipo="texto", obligatorio=True, orden=1),
            Atributo(
                categoria_id=bicis.id, nombre="Talla", clave="talla", tipo="lista", opciones=["S", "M", "L"], orden=1
            ),
            Atributo(categoria_id=bicis.id, nombre="Eléctrica", clave="electrica", tipo="si_no", orden=2),
            Atributo(categoria_id=bicis.id, nombre="Rodado", clave="rodado", tipo="numero", orden=3),
        ]
    )
    db.commit()
    atributos = {a.nombre: a.id for a in db.query(Atributo)}
    return {"principal": ciclismo, "sub": bicis, "atributos": atributos}


@pytest.fixture
def ana(cliente, buzon, sin_pausas):
    sesion = crear_cuenta(cliente, buzon)
    return autorizacion(sesion) | {"id": sesion["usuario"]["id"]}


def _cabecera(sesion: dict) -> dict:
    return {"Authorization": sesion["Authorization"]}


def subir_foto(cliente, r2, sesion, tipo="image/webp", tamano=1000) -> str:
    respuesta = cliente.post(f"{BASE}/fotos", json={"tipo": tipo, "tamano": tamano}, headers=_cabecera(sesion))
    assert respuesta.status_code == 201, respuesta.text
    clave = respuesta.json()["clave"]
    r2.subidas.add(clave)
    return clave


def datos(catalogo, fotos, **cambios) -> dict:
    atributos = catalogo["atributos"]
    base = {
        "titulo": "Bicicleta MTB GW Zeta",
        "descripcion": "Muy bien cuidada, con mantenimiento al día.",
        "estado": "Buen estado",
        "categoria": "ciclismo",
        "subcategoria": "ciclismo-bicicletas",
        "atributos": {atributos["Marca"]: "GW", atributos["Talla"]: "M"},
        "precio": 1_200_000,
        "aceptaOfertas": True,
        "precioMinimo": 1_000_000,
        "entrega": "ambas",
        "fotos": fotos,
    }
    return base | cambios


def publicar(cliente, r2, sesion, catalogo, n_fotos=1, **cambios):
    fotos = [subir_foto(cliente, r2, sesion) for _ in range(n_fotos)]
    return cliente.post(BASE, json=datos(catalogo, fotos, **cambios), headers=_cabecera(sesion))


# ----------------------------- Fotos firmadas -----------------------------


def test_firmar_foto_exige_sesion_y_valida_tipo_y_tamano(cliente, r2, ana):
    assert cliente.post(f"{BASE}/fotos", json={"tipo": "image/webp", "tamano": 10}).status_code == 401
    for cuerpo in (
        {"tipo": "image/gif", "tamano": 10},
        {"tipo": "image/webp", "tamano": 0},
        {"tipo": "image/webp", "tamano": almacenamiento.MAX_BYTES + 1},
    ):
        assert cliente.post(f"{BASE}/fotos", json=cuerpo, headers=_cabecera(ana)).status_code == 422


def test_la_clave_firmada_queda_en_la_carpeta_del_usuario(cliente, r2, ana):
    respuesta = cliente.post(f"{BASE}/fotos", json={"tipo": "image/png", "tamano": 10}, headers=_cabecera(ana))

    cuerpo = respuesta.json()
    assert cuerpo["clave"].startswith(f"publicaciones/{ana['id']}/")
    assert cuerpo["clave"].endswith(".png")
    assert cuerpo["url"] == f"https://r2.test/{cuerpo['clave']}"


def test_limite_de_firmas_por_hora(cliente, r2, ana, monkeypatch):
    monkeypatch.setattr(limites, "FIRMA_FOTO", limites.Regla("firma-foto", 2, limites.FIRMA_FOTO.ventana))

    codigos = [
        cliente.post(f"{BASE}/fotos", json={"tipo": "image/webp", "tamano": 10}, headers=_cabecera(ana)).status_code
        for _ in range(3)
    ]

    assert codigos == [201, 201, 429]


def test_sin_almacenamiento_configurado_responde_503(cliente, ana):
    respuesta = cliente.post(f"{BASE}/fotos", json={"tipo": "image/webp", "tamano": 10}, headers=_cabecera(ana))

    assert respuesta.status_code == 503
    assert respuesta.json()["codigo"] == "almacenamiento"


# -------------------------------- Publicar --------------------------------


def test_publicar_guarda_fotos_en_orden_y_devuelve_el_detalle(cliente, r2, ana, catalogo, db):
    respuesta = publicar(cliente, r2, ana, catalogo, n_fotos=3)

    assert respuesta.status_code == 201, respuesta.text
    detalle = respuesta.json()
    assert detalle["titulo"] == "Bicicleta MTB GW Zeta"
    assert detalle["ciudad"] == "Bogotá"
    assert detalle["categoria"] == {"slug": "ciclismo", "nombre": "Ciclismo"}
    assert detalle["subcategoria"]["slug"] == "ciclismo-bicicletas"
    assert detalle["ficha"] == [["Marca", "GW"], ["Talla", "M"]]
    assert detalle["fotos"][0] == detalle["foto"]
    assert len(detalle["fotos"]) == 3
    assert all(f.startswith("https://fotos.test/publicaciones/") for f in detalle["fotos"])
    assert [f.orden for f in db.query(Foto).order_by(Foto.orden)] == [1, 2, 3]
    assert db.query(Actividad).one().accion == "publicar"


def test_publicar_exige_sesion(cliente, catalogo):
    assert cliente.post(BASE, json=datos(catalogo, ["x"])).status_code == 401


@pytest.mark.parametrize(
    ("cambios", "codigo"),
    [
        ({"categoria": "no-existe"}, "categoria_invalida"),
        ({"subcategoria": None}, "categoria_invalida"),
        ({"subcategoria": "otra"}, "categoria_invalida"),
        ({"titulo": "Pistola de fuego"}, "contenido_prohibido"),
        ({"descripcion": "Vendo marihuana para todos"}, "contenido_prohibido"),
        ({"aceptaOfertas": True, "precioMinimo": 2_000_000}, "precio_invalido"),
    ],
)
def test_publicar_rechaza_datos_invalidos(cliente, r2, ana, catalogo, cambios, codigo):
    respuesta = publicar(cliente, r2, ana, catalogo, **cambios)

    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == codigo


@pytest.mark.parametrize(
    ("clave", "valor", "codigo"),
    [
        ("Marca", "", "atributo_faltante"),
        ("Talla", "XXL", "atributo_invalido"),
        ("Eléctrica", "Quizá", "atributo_invalido"),
        ("Rodado", "veintinueve", "atributo_invalido"),
        ("Marca", "rifle de caza", "contenido_prohibido"),
    ],
)
def test_publicar_valida_los_atributos_del_catalogo(cliente, r2, ana, catalogo, clave, valor, codigo):
    ids = catalogo["atributos"]
    atributos = {ids["Marca"]: "GW", ids["Talla"]: "M", ids[clave]: valor}

    respuesta = publicar(cliente, r2, ana, catalogo, atributos=atributos)

    assert respuesta.status_code == 422
    assert respuesta.json()["codigo"] == codigo


def test_atributos_opcionales_validos_entran_en_la_ficha(cliente, r2, ana, catalogo):
    ids = catalogo["atributos"]
    atributos = {ids["Marca"]: " GW ", ids["Talla"]: "L", ids["Eléctrica"]: "Sí", ids["Rodado"]: "29,5"}

    respuesta = publicar(cliente, r2, ana, catalogo, atributos=atributos)

    assert respuesta.json()["ficha"] == [["Marca", "GW"], ["Talla", "L"], ["Eléctrica", "Sí"], ["Rodado", "29,5"]]


def test_una_categoria_inactiva_no_admite_publicaciones(cliente, r2, ana, catalogo, db):
    catalogo["principal"].activa = False
    db.commit()

    assert publicar(cliente, r2, ana, catalogo).json()["codigo"] == "categoria_invalida"


def test_la_ciudad_enviada_gana_sobre_la_del_perfil(cliente, r2, ana, catalogo):
    assert publicar(cliente, r2, ana, catalogo, ciudad="Medellín").json()["ciudad"] == "Medellín"


def test_sin_ciudad_en_el_perfil_ni_en_la_peticion_queda_colombia(cliente, r2, ana, catalogo, db):
    db.query(Usuario).update({"ciudad": None})
    db.commit()

    assert publicar(cliente, r2, ana, catalogo).json()["ciudad"] == "Colombia"


def test_sin_ofertas_el_precio_minimo_se_descarta(cliente, r2, ana, catalogo, db):
    publicar(cliente, r2, ana, catalogo, aceptaOfertas=False, precioMinimo=5)

    assert db.query(Publicacion).one().precio_minimo == 0


def test_solo_acepta_fotos_subidas_por_el_propio_usuario(cliente, r2, ana, catalogo, buzon):
    otra = crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis")
    ajena = subir_foto(cliente, r2, autorizacion(otra))
    propia = subir_foto(cliente, r2, ana)

    for fotos in ([ajena], ["publicaciones/x/y.webp"], [propia, propia], ["../../etc/passwd"]):
        respuesta = cliente.post(BASE, json=datos(catalogo, fotos), headers=_cabecera(ana))
        assert respuesta.status_code == 422
        assert respuesta.json()["codigo"] == "foto_invalida"


def test_rechaza_fotos_que_no_se_subieron_o_ya_se_usaron(cliente, r2, ana, catalogo):
    sin_subir = f"publicaciones/{ana['id']}/{'a' * 32}.webp"
    assert (
        cliente.post(BASE, json=datos(catalogo, [sin_subir]), headers=_cabecera(ana)).json()["codigo"]
        == "foto_no_subida"
    )

    primera = publicar(cliente, r2, ana, catalogo).json()
    clave_usada = next(iter(r2.subidas))
    repetida = cliente.post(BASE, json=datos(catalogo, [clave_usada]), headers=_cabecera(ana))
    assert primera["id"] and repetida.json()["codigo"] == "foto_invalida"


def test_publicar_pide_al_menos_una_foto_y_no_mas_de_diez(cliente, r2, ana, catalogo):
    assert cliente.post(BASE, json=datos(catalogo, []), headers=_cabecera(ana)).status_code == 422
    assert cliente.post(BASE, json=datos(catalogo, ["a"] * 11), headers=_cabecera(ana)).status_code == 422


def test_limite_diario_de_publicaciones(cliente, r2, ana, catalogo, monkeypatch):
    monkeypatch.setattr(limites, "PUBLICAR", limites.Regla("publicar", 1, limites.PUBLICAR.ventana))

    assert publicar(cliente, r2, ana, catalogo).status_code == 201
    assert publicar(cliente, r2, ana, catalogo).status_code == 429


# --------------------------------- Leer ---------------------------------


@pytest.fixture
def surtido(cliente, r2, ana, catalogo, db):
    """Tres publicaciones activas con precios, estados y entregas distintos."""
    publicar(
        cliente, r2, ana, catalogo, titulo="Bicicleta MTB", precio=1_200_000, estado="Buen estado", entrega="envio"
    )
    publicar(
        cliente,
        r2,
        ana,
        catalogo,
        titulo="Casco de ruta",
        precio=150_000,
        estado="Como nuevo",
        aceptaOfertas=False,
        precioMinimo=0,
        entrega="persona",
    )
    r = publicar(
        cliente,
        r2,
        ana,
        catalogo,
        titulo="Bicicleta rígida",
        precio=980_000,
        precioMinimo=900_000,
        estado="Usado",
        entrega="ambas",
    )
    assert r.status_code == 201, r.text
    return {p.titulo: p.id for p in db.query(Publicacion)}


def titulos(respuesta) -> list[str]:
    return [i["titulo"] for i in respuesta.json()["items"]]


def test_listado_publico_sin_sesion_con_mas_recientes_primero(cliente, surtido):
    respuesta = cliente.get(BASE)

    assert respuesta.status_code == 200
    assert titulos(respuesta) == ["Bicicleta rígida", "Casco de ruta", "Bicicleta MTB"]
    assert respuesta.json()["total"] == 3
    assert respuesta.json()["items"][0]["foto"].startswith("https://fotos.test/")


@pytest.mark.parametrize(
    ("consulta", "esperado"),
    [
        ("q=bicicleta", {"Bicicleta MTB", "Bicicleta rígida"}),
        ("q=bicicleta+rigida", set()),
        ("q=100%25", set()),
        ("min=900000", {"Bicicleta MTB", "Bicicleta rígida"}),
        ("max=200000", {"Casco de ruta"}),
        ("estados=Usado,Como nuevo", {"Casco de ruta", "Bicicleta rígida"}),
        ("envio=true", {"Bicicleta MTB", "Bicicleta rígida"}),
        ("ofertas=true", {"Bicicleta MTB", "Bicicleta rígida"}),
        ("ciudad=bogotá", {"Bicicleta MTB", "Casco de ruta", "Bicicleta rígida"}),
        ("ciudad=Cali", set()),
        ("categoria=ciclismo", {"Bicicleta MTB", "Casco de ruta", "Bicicleta rígida"}),
        ("subcategoria=ciclismo-bicicletas", {"Bicicleta MTB", "Casco de ruta", "Bicicleta rígida"}),
        ("categoria=otra", set()),
    ],
)
def test_filtros_del_listado(cliente, surtido, consulta, esperado):
    assert set(titulos(cliente.get(f"{BASE}?{consulta}"))) == esperado


def test_orden_por_precio_y_paginacion(cliente, surtido):
    assert titulos(cliente.get(f"{BASE}?orden=menor")) == ["Casco de ruta", "Bicicleta rígida", "Bicicleta MTB"]
    assert titulos(cliente.get(f"{BASE}?orden=mayor")) == ["Bicicleta MTB", "Bicicleta rígida", "Casco de ruta"]
    pagina = cliente.get(f"{BASE}?orden=menor&porPagina=2&pagina=2").json()
    assert [i["titulo"] for i in pagina["items"]] == ["Bicicleta MTB"]
    assert (pagina["total"], pagina["pagina"], pagina["porPagina"]) == (3, 2, 2)
    assert cliente.get(f"{BASE}?porPagina=49").status_code == 422


def test_listar_por_ids_para_favoritos(cliente, surtido):
    ids = f"{surtido['Casco de ruta']},{surtido['Bicicleta MTB']},no-existe"

    assert set(titulos(cliente.get(f"{BASE}?ids={ids}"))) == {"Casco de ruta", "Bicicleta MTB"}


def test_el_detalle_es_publico_y_no_filtra_el_precio_minimo(cliente, surtido):
    respuesta = cliente.get(f"{BASE}/{surtido['Bicicleta MTB']}")

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["vendedor"]["nombre"] == "Ana Pérez"
    assert cuerpo["aceptaOfertas"] if "aceptaOfertas" in cuerpo else cuerpo["negociable"]
    assert "precioMinimo" not in cuerpo
    assert cliente.get(f"{BASE}/no-existe").status_code == 404


def test_lecturas_publicas_llevan_cache_y_etag(cliente, surtido):
    primera = cliente.get(BASE)
    etag = primera.headers["etag"]

    assert "public" in primera.headers["cache-control"]
    assert "max-age=30" in primera.headers["cache-control"]
    repetida = cliente.get(BASE, headers={"If-None-Match": etag})
    assert repetida.status_code == 304
    assert repetida.content == b""
    assert cliente.get(f"{BASE}/{surtido['Bicicleta MTB']}").headers["etag"]
    assert "no-store" not in cliente.get("/api/v1/catalogo/categorias").headers["cache-control"]


def test_lo_privado_sigue_sin_cache(cliente, ana):
    assert cliente.get(f"{CUENTA}/publicaciones", headers=_cabecera(ana)).headers["cache-control"] == "no-store"


def test_el_vendedor_suspendido_desaparece(cliente, surtido, db):
    db.query(Usuario).update({"suspendido_en": __import__("datetime").datetime.now(__import__("datetime").UTC)})
    db.commit()

    assert cliente.get(BASE).json()["total"] == 0
    assert cliente.get(f"{BASE}/{surtido['Bicicleta MTB']}").status_code == 404


# ------------------------------ Las del usuario ------------------------------


def test_mis_publicaciones_incluyen_todas_las_situaciones(cliente, surtido, ana):
    ruta = f"{CUENTA}/publicaciones"
    assert cliente.get(ruta).status_code == 401
    cliente.patch(f"{ruta}/{surtido['Casco de ruta']}", json={"situacion": "pausada"}, headers=_cabecera(ana))

    mias = cliente.get(ruta, headers=_cabecera(ana)).json()

    assert {m["titulo"]: m["situacion"] for m in mias}["Casco de ruta"] == "pausada"
    assert len(mias) == 3
    assert "Casco de ruta" not in titulos(cliente.get(BASE))


def test_pausar_reactivar_y_marcar_vendida_dejan_actividad(cliente, surtido, ana, db):
    ruta = f"{CUENTA}/publicaciones/{surtido['Bicicleta MTB']}"
    for situacion in ("pausada", "pausada", "activa", "vendida"):
        assert cliente.patch(ruta, json={"situacion": situacion}, headers=_cabecera(ana)).status_code == 204

    acciones = [a.accion for a in db.query(Actividad).order_by(Actividad.id)]
    assert acciones[-3:] == ["pausar", "reactivar", "marcar_vendida"]
    assert cliente.patch(ruta, json={"situacion": "oculta"}, headers=_cabecera(ana)).status_code == 422


def test_no_se_gestionan_publicaciones_ajenas(cliente, surtido, ana, buzon):
    otra = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    ruta = f"{CUENTA}/publicaciones/{surtido['Bicicleta MTB']}"

    assert cliente.patch(ruta, json={"situacion": "pausada"}, headers=otra).status_code == 404
    assert cliente.delete(ruta, headers=otra).status_code == 404


def test_eliminar_borra_fotos_y_registra_la_accion(cliente, r2, surtido, ana, db):
    ruta = f"{CUENTA}/publicaciones/{surtido['Bicicleta MTB']}"
    claves = [f.clave for f in db.query(Foto).filter(Foto.publicacion_id == surtido["Bicicleta MTB"])]

    assert cliente.delete(ruta, headers=_cabecera(ana)).status_code == 204

    assert r2.borradas == claves
    assert cliente.get(f"{BASE}/{surtido['Bicicleta MTB']}").status_code == 404
    assert db.query(Actividad).order_by(Actividad.id.desc()).first().accion == "eliminar"


def test_mi_actividad_solo_muestra_lo_mio(cliente, surtido, ana, buzon, catalogo, r2):
    otra = crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis")
    publicar(cliente, r2, autorizacion(otra), catalogo, titulo="Casco de Luis")

    cuerpo = cliente.get(f"{CUENTA}/actividad?porPagina=2", headers=_cabecera(ana)).json()

    assert cuerpo["total"] == 3
    assert len(cuerpo["items"]) == 2
    assert {i["titulo"] for i in cuerpo["items"]} <= set(surtido)
    assert cliente.get(f"{CUENTA}/actividad").status_code == 401


# --------------------------------- Reportes ---------------------------------


def test_reportar_es_idempotente_y_no_vale_para_lo_propio(cliente, surtido, ana, buzon, db):
    ruta = f"{BASE}/{surtido['Casco de ruta']}/reportes"
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))

    assert cliente.post(ruta, json={"motivo": "fraude"}).status_code == 401
    assert cliente.post(ruta, json={"motivo": "fraude"}, headers=_cabecera(ana)).status_code == 422
    assert cliente.post(ruta, json={"motivo": "inventado"}, headers=luis).status_code == 422
    for _ in range(2):
        assert cliente.post(ruta, json={"motivo": "fraude", "detalle": "Parece falso"}, headers=luis).status_code == 204
    assert cliente.post(f"{BASE}/no-existe/reportes", json={"motivo": "otro"}, headers=luis).status_code == 404

    from app.publicaciones.modelos import Reporte

    assert db.query(Reporte).count() == 1


def test_todos_los_motivos_de_reporte_se_aceptan_y_caben_en_la_columna():
    from typing import get_args

    from app.publicaciones.esquemas import MotivoReporte, NuevoReporte
    from app.publicaciones.modelos import Reporte

    motivos = get_args(MotivoReporte)
    assert {"falsificado", "ofensivo", "spam"} <= set(motivos)
    for motivo in motivos:
        assert NuevoReporte(motivo=motivo).motivo == motivo
        assert len(motivo) <= Reporte.__table__.c.motivo.type.length


# ----------------------------------- Panel -----------------------------------


def test_panel_exige_administrador(cliente, ana):
    for ruta in ("publicaciones", "actividad", "auditoria"):
        assert cliente.get(f"{PANEL}/{ruta}").status_code == 401
        assert cliente.get(f"{PANEL}/{ruta}", headers=_cabecera(ana)).status_code == 401


def test_panel_lista_filtra_y_cuenta_reportes(cliente, surtido, panel, ana, buzon):
    luis = autorizacion(crear_cuenta(cliente, buzon, correo="luis@correo.com", nombre="Luis"))
    cliente.post(f"{BASE}/{surtido['Casco de ruta']}/reportes", json={"motivo": "otro"}, headers=luis)
    cabecera = autorizacion(panel)

    todas = cliente.get(f"{PANEL}/publicaciones", headers=cabecera).json()
    casco = next(i for i in todas["items"] if i["titulo"] == "Casco de ruta")

    assert todas["total"] == 3
    assert casco["reportes"] == 1
    assert casco["vendedor"]["nombre"] == "Ana Pérez"
    assert cliente.get(f"{PANEL}/publicaciones?q=casco", headers=cabecera).json()["total"] == 1
    assert cliente.get(f"{PANEL}/publicaciones?situacion=oculta", headers=cabecera).json()["total"] == 0


def test_ocultar_y_mostrar_dejan_auditoria_y_quitan_del_listado(cliente, surtido, panel, ana, db):
    cabecera = autorizacion(panel)
    ruta = f"{PANEL}/publicaciones/{surtido['Bicicleta MTB']}/ocultar"

    assert cliente.post(ruta, headers=cabecera).status_code == 204
    assert "Bicicleta MTB" not in titulos(cliente.get(BASE))
    assert cliente.get(f"{BASE}/{surtido['Bicicleta MTB']}").status_code == 404
    # El dueño no puede revertirlo
    asi = cliente.patch(
        f"{CUENTA}/publicaciones/{surtido['Bicicleta MTB']}", json={"situacion": "activa"}, headers=_cabecera(ana)
    )
    assert asi.status_code == 403

    assert cliente.delete(ruta, headers=cabecera).status_code == 204
    assert cliente.delete(ruta, headers=cabecera).status_code == 204  # repetir no falla
    assert "Bicicleta MTB" in titulos(cliente.get(BASE))
    assert [a.accion for a in db.query(Auditoria)][-2:] == ["ocultar_publicacion", "mostrar_publicacion"]
    assert cliente.post(f"{PANEL}/publicaciones/nada/ocultar", headers=cabecera).status_code == 404


def test_panel_ve_la_actividad_de_usuarios_y_las_acciones_del_equipo(cliente, surtido, panel):
    cabecera = autorizacion(panel)
    cliente.post(f"{PANEL}/publicaciones/{surtido['Bicicleta MTB']}/ocultar", headers=cabecera)

    actividad = cliente.get(f"{PANEL}/actividad?porPagina=2", headers=cabecera).json()
    auditoria = cliente.get(f"{PANEL}/auditoria", headers=cabecera).json()

    assert actividad["total"] == 3
    assert actividad["items"][0]["usuario"] == "Ana Pérez"
    assert actividad["items"][0]["accion"] == "publicar"
    assert auditoria["items"][0]["accion"] == "ocultar_publicacion"
    assert auditoria["items"][0]["usuario"] == "Jefa"


def test_panel_edita_una_publicacion_ajena(cliente, r2, ana, catalogo, panel, db):
    respuesta = publicar(cliente, r2, ana, catalogo, n_fotos=3)
    pid = respuesta.json()["id"]
    cabecera = autorizacion(panel)
    ruta = f"{PANEL}/publicaciones/{pid}"
    antes = cliente.get(ruta, headers=cabecera).json()
    assert [len(antes["fotos"]), antes["vendedor"]["nombre"]] == [3, "Ana Pérez"]

    primera = antes["fotos"][0]
    cambios = {"titulo": "Bicicleta revisada", "precio": 900_000, "quitarFotos": [primera["id"]]}
    despues = cliente.patch(ruta, json=cambios, headers=cabecera)
    assert despues.status_code == 200, despues.text
    cuerpo = despues.json()
    assert [cuerpo["titulo"], cuerpo["precio"], len(cuerpo["fotos"])] == ["Bicicleta revisada", 900_000, 2]
    p = db.get(Publicacion, pid)
    db.refresh(p)
    assert p.precio_minimo == 900_000  # nunca queda por encima del precio
    assert sorted(f.orden for f in db.query(Foto).filter_by(publicacion_id=pid)) == [1, 2]
    assert r2.borradas == [primera["url"].removeprefix("https://fotos.test/")]
    assert db.query(Auditoria).filter_by(accion="editar_publicacion").count() == 1


def test_panel_cambia_la_categoria_y_conserva_solo_la_ficha_que_aplica(cliente, r2, ana, catalogo, panel, db):
    pid = publicar(cliente, r2, ana, catalogo).json()["id"]
    db.add(Categoria(nombre="Running", slug="running", orden=2))
    db.commit()
    ruta = f"{PANEL}/publicaciones/{pid}"
    cabecera = autorizacion(panel)
    assert cliente.patch(ruta, json={"categoria": "no-existe"}, headers=cabecera).status_code == 422
    cuerpo = cliente.patch(ruta, json={"categoria": "running"}, headers=cabecera).json()
    assert cuerpo["categoria"]["slug"] == "running" and cuerpo["subcategoria"] is None
    p = db.get(Publicacion, pid)
    db.refresh(p)
    assert p.atributos == {}


def test_panel_no_deja_una_publicacion_sin_fotos(cliente, r2, ana, catalogo, panel):
    pid = publicar(cliente, r2, ana, catalogo).json()["id"]
    ruta = f"{PANEL}/publicaciones/{pid}"
    cabecera = autorizacion(panel)
    foto = cliente.get(ruta, headers=cabecera).json()["fotos"][0]["id"]
    assert cliente.patch(ruta, json={"quitarFotos": [foto]}, headers=cabecera).json()["codigo"] == "sin_fotos"
    assert cliente.patch(ruta, json={"quitarFotos": ["ajena"]}, headers=cabecera).json()["codigo"] == "foto_invalida"
    assert cliente.get(f"{PANEL}/publicaciones/nada", headers=cabecera).status_code == 404


def test_panel_elimina_una_publicacion_ajena(cliente, r2, surtido, panel, db):
    pid = surtido["Bicicleta MTB"]
    claves = {f.clave for f in db.query(Foto).filter_by(publicacion_id=pid)}
    cabecera = autorizacion(panel)
    assert cliente.delete(f"{PANEL}/publicaciones/{pid}", headers=cabecera).status_code == 204
    assert cliente.get(f"{BASE}/{pid}").status_code == 404
    assert set(r2.borradas) == claves
    assert db.query(Auditoria).filter_by(accion="eliminar_publicacion").count() == 1
    assert cliente.delete(f"{PANEL}/publicaciones/{pid}", headers=cabecera).status_code == 404


def _reportar(cliente, buzon, surtido, titulo, correo):
    quien = autorizacion(crear_cuenta(cliente, buzon, correo=correo, nombre="Luis"))
    cliente.post(f"{BASE}/{surtido[titulo]}/reportes", json={"motivo": "fraude", "detalle": "Raro"}, headers=quien)


def test_panel_lista_y_descarta_reportes(cliente, buzon, surtido, panel, db):
    _reportar(cliente, buzon, surtido, "Casco de ruta", "luis@correo.com")
    cabecera = autorizacion(panel)
    pendientes = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()
    assert pendientes["total"] == 1
    reporte = pendientes["items"][0]
    assert [reporte["motivo"], reporte["publicacion"]["titulo"], reporte["vendedor"]["nombre"]] == [
        "fraude",
        "Casco de ruta",
        "Ana Pérez",
    ]
    ruta = f"{PANEL}/reportes/{reporte['id']}/resolucion"
    assert cliente.post(ruta, json={"accion": "descartar"}, headers=cabecera).status_code == 204
    assert cliente.post(ruta, json={"accion": "descartar"}, headers=cabecera).status_code == 409
    assert cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["total"] == 0
    resueltos = cliente.get(f"{PANEL}/reportes?estado=resueltos", headers=cabecera).json()["items"]
    assert resueltos[0]["resolucion"] == "descartado"
    assert "Casco de ruta" in titulos(cliente.get(BASE))  # descartar no oculta nada
    assert (
        cliente.post(f"{PANEL}/reportes/nada/resolucion", json={"accion": "descartar"}, headers=cabecera).status_code
        == 404
    )


def test_ocultar_desde_un_reporte_resuelve_todos_los_de_la_publicacion(cliente, buzon, surtido, panel):
    for correo in ("luis@correo.com", "eva@correo.com"):
        _reportar(cliente, buzon, surtido, "Casco de ruta", correo)
    cabecera = autorizacion(panel)
    reporte = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["items"][0]
    respuesta = cliente.post(
        f"{PANEL}/reportes/{reporte['id']}/resolucion", json={"accion": "ocultar"}, headers=cabecera
    )
    assert respuesta.status_code == 204
    assert cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["total"] == 0
    assert "Casco de ruta" not in titulos(cliente.get(BASE))


def test_suspender_desde_un_reporte_pide_motivo_y_suspende_al_vendedor(cliente, buzon, surtido, panel, ana, db):
    _reportar(cliente, buzon, surtido, "Casco de ruta", "luis@correo.com")
    cabecera = autorizacion(panel)
    reporte = cliente.get(f"{PANEL}/reportes", headers=cabecera).json()["items"][0]
    ruta = f"{PANEL}/reportes/{reporte['id']}/resolucion"
    assert cliente.post(ruta, json={"accion": "suspender"}, headers=cabecera).status_code == 422
    assert cliente.post(ruta, json={"accion": "suspender", "motivo": "Estafa"}, headers=cabecera).status_code == 204
    assert db.get(Usuario, ana["id"]).suspendido_en is not None
    assert cliente.get(f"{CUENTA}/publicaciones", headers=_cabecera(ana)).status_code == 401
    assert (
        cliente.get(f"{PANEL}/reportes?estado=todos", headers=cabecera).json()["items"][0]["resolucion"] == "suspendido"
    )


# ------------------------------ Efectos en otros módulos ------------------------------


def test_no_se_borra_una_categoria_con_publicaciones(cliente, surtido, panel, catalogo):
    cabecera = autorizacion(panel)
    sub = f"{PANEL}/catalogo/categorias/{catalogo['sub'].id}"
    principal = f"{PANEL}/catalogo/categorias/{catalogo['principal'].id}"

    for ruta in (sub, principal):
        respuesta = cliente.delete(ruta, headers=cabecera)
        assert respuesta.status_code == 409
        assert respuesta.json()["codigo"] == "categoria_en_uso"


def test_eliminar_la_cuenta_borra_publicaciones_actividad_y_fotos(cliente, r2, surtido, ana, db):
    claves = {f.clave for f in db.query(Foto)}

    respuesta = cliente.request("DELETE", CUENTA, json={"contrasena": CLAVE}, headers=_cabecera(ana))

    assert respuesta.status_code == 204
    assert set(r2.borradas) == claves
    db.expire_all()
    assert db.query(Publicacion).count() == db.query(Actividad).count() == db.query(Foto).count() == 0


def test_etag_acepta_prefijo_debil_y_varios_valores():
    from app.core.cache import _etiquetas

    assert _etiquetas('W/"a", "b" ,') == {'"a"', '"b"'}
    assert _etiquetas("") == set()


def test_limites_apagados_solo_en_desarrollo(db, entorno):
    import pytest as _pytest

    from app.core.config import ajustes
    from app.core.errors import ErrorApi
    from app.identidad import limites

    entorno.setenv("LIMITES_APAGADOS", "1")
    ajustes.cache_clear()
    for _ in range(limites.ENVIO_SEGUIDO.maximo + 2):
        limites.consumir(db, (limites.ENVIO_SEGUIDO, "a@b.co"))

    entorno.setenv("APP_ENV", "production")
    ajustes.cache_clear()
    assert ajustes().limites_apagados is False
    with _pytest.raises(ErrorApi):
        limites.consumir(db, (limites.ENVIO_SEGUIDO, "otro@b.co"))
        limites.consumir(db, (limites.ENVIO_SEGUIDO, "otro@b.co"))


# ------------------------------ Recorte de fondo ------------------------------


@pytest.fixture
def removebg(monkeypatch, r2):
    from app.core import recorte

    monkeypatch.setenv("POOF_API_KEY", "llave")
    ajustes.cache_clear()
    guardadas = {}
    monkeypatch.setattr(almacenamiento, "leer", lambda clave: b"original")
    monkeypatch.setattr(
        almacenamiento,
        "guardar",
        lambda clave, contenido, tipo: (guardadas.update({clave: contenido}), r2.subidas.add(clave)),
    )
    monkeypatch.setattr(recorte, "quitar_fondo", lambda imagen: b"webp-recortado")
    return guardadas


def test_recortar_guarda_el_png_y_la_tarjeta_lo_usa(cliente, r2, removebg, ana, catalogo):
    clave = subir_foto(cliente, r2, ana)
    respuesta = cliente.post(f"{BASE}/recorte", json={"clave": clave}, headers=_cabecera(ana))
    assert respuesta.status_code == 200
    recorte_clave = respuesta.json()["clave"]
    assert recorte_clave.endswith(".webp") and removebg[recorte_clave] == b"webp-recortado"

    cuerpo = datos(catalogo, [clave]) | {"recorte": recorte_clave}
    creada = cliente.post(BASE, json=cuerpo, headers=_cabecera(ana))
    assert creada.status_code == 201
    detalle = creada.json()
    assert detalle["recorte"] == f"https://fotos.test/{recorte_clave}"
    assert detalle["tono"] in ("verde", "naranja")
    assert detalle["fotos"] == [f"https://fotos.test/{clave}"]  # la galería solo tiene las originales
    listado = cliente.get(BASE).json()["items"][0]
    assert listado["recorte"] == detalle["recorte"]


def test_recortar_rechaza_fotos_ajenas_y_sin_configurar(cliente, r2, ana, catalogo, monkeypatch):
    clave = subir_foto(cliente, r2, ana)
    # Sin llave del proveedor de recorte
    assert cliente.post(f"{BASE}/recorte", json={"clave": clave}, headers=_cabecera(ana)).status_code == 503
    monkeypatch.setenv("POOF_API_KEY", "llave")
    ajustes.cache_clear()
    ajena = "publicaciones/00000000-0000-0000-0000-000000000000/" + "a" * 32 + ".webp"
    respuesta = cliente.post(f"{BASE}/recorte", json={"clave": ajena}, headers=_cabecera(ana))
    assert respuesta.status_code == 422 and respuesta.json()["codigo"] == "foto_invalida"
    assert cliente.post(f"{BASE}/recorte", json={"clave": clave}).status_code == 401


def test_publicar_con_recorte_ajeno_falla(cliente, r2, ana, catalogo):
    clave = subir_foto(cliente, r2, ana)
    ajeno = "publicaciones/00000000-0000-0000-0000-000000000000/" + "b" * 32 + ".webp"
    r2.subidas.add(ajeno)
    respuesta = cliente.post(BASE, json=datos(catalogo, [clave]) | {"recorte": ajeno}, headers=_cabecera(ana))
    assert respuesta.status_code == 422


def test_el_mismo_slug_siempre_da_el_mismo_tono():
    from app.publicaciones.servicio import tono_de

    assert tono_de("ciclismo") == tono_de("ciclismo")
    assert {tono_de(s) for s in ("a", "b")} == {"verde", "naranja"}


def test_quitar_fondo_traduce_las_respuestas_de_poof(monkeypatch):
    import httpx
    import pytest as _pytest

    from app.core import recorte
    from app.core.errors import ErrorApi

    monkeypatch.setenv("POOF_API_KEY", "llave")
    ajustes.cache_clear()
    visto = {}

    def responder(estado, contenido=b"", tipo="image/webp"):
        def post(url, **k):
            visto.update(url=url, **k)
            return httpx.Response(estado, content=contenido, headers={"content-type": tipo})

        return post

    monkeypatch.setattr(httpx, "post", responder(200, b"webp"))
    assert recorte.quitar_fondo(b"x") == b"webp"
    assert visto["headers"]["x-api-key"] == "llave"
    assert visto["data"]["format"] == "webp" and "file" in visto["files"]

    for malo in (responder(402), responder(429), responder(200, b""), responder(200, b"<html>", "text/html")):
        monkeypatch.setattr(httpx, "post", malo)
        with _pytest.raises(ErrorApi) as e:
            recorte.quitar_fondo(b"x")
        assert e.value.status == 502

    def sin_red(*a, **k):
        raise httpx.ConnectError("sin red")

    monkeypatch.setattr(httpx, "post", sin_red)
    with _pytest.raises(ErrorApi):
        recorte.quitar_fondo(b"x")

    monkeypatch.delenv("POOF_API_KEY")
    ajustes.cache_clear()
    with _pytest.raises(ErrorApi) as e:
        recorte.quitar_fondo(b"x")
    assert e.value.status == 503


def test_almacenamiento_lee_y_guarda(monkeypatch, r2):
    from unittest.mock import MagicMock

    cliente_s3 = MagicMock()
    cliente_s3.get_object.return_value = {"Body": MagicMock(read=lambda: b"datos")}
    monkeypatch.undo()  # quita los parches de r2 para probar el módulo real
    monkeypatch.setattr(almacenamiento, "_cliente", lambda: cliente_s3)
    for nombre, valor in {
        "R2_ACCOUNT_ID": "c",
        "R2_ACCESS_KEY_ID": "a",
        "R2_SECRET_ACCESS_KEY": "s",
        "R2_BUCKET": "b",
        "R2_PUBLIC_URL": "https://x",
    }.items():
        monkeypatch.setenv(nombre, valor)
    ajustes.cache_clear()
    assert almacenamiento.leer("k") == b"datos"
    almacenamiento.guardar("k", b"d", "image/png")
    cliente_s3.put_object.assert_called_once()


# ------------------------------ Autorrelleno con IA ------------------------------


@pytest.fixture
def groq(monkeypatch, r2):
    """Groq simulado: guarda lo que se le envía y responde lo que diga `respuesta['contenido']`."""
    import httpx

    monkeypatch.setenv("GROQ_API_KEY", "llave-groq")
    ajustes.cache_clear()
    monkeypatch.setattr(almacenamiento, "leer", lambda clave: b"foto")
    estado = {"contenido": "{}", "estado": 200, "visto": []}

    def post(url, **k):
        estado["visto"].append((url, k))
        cuerpo = {"choices": [{"message": {"content": estado["contenido"]}}]}
        return httpx.Response(estado["estado"], json=cuerpo)

    monkeypatch.setattr(httpx, "post", post)
    return estado


def test_autorrellenar_propone_ficha_y_envia_la_foto_al_proveedor(cliente, r2, groq, ana, catalogo):
    import json

    clave = subir_foto(cliente, r2, ana)
    groq["contenido"] = json.dumps(
        {"titulo": "  Bicicleta   MTB roja ", "descripcion": "x" * 900, "categoria": "ciclismo",
         "subcategoria": "ciclismo-bicicletas"}
    )  # fmt: skip
    respuesta = cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}, headers=_cabecera(ana))
    assert respuesta.status_code == 200
    ficha = respuesta.json()
    assert ficha["titulo"] == "Bicicleta MTB roja"
    assert len(ficha["descripcion"]) == 600
    assert (ficha["categoria"], ficha["subcategoria"]) == ("ciclismo", "ciclismo-bicicletas")

    url, enviado = groq["visto"][0]
    assert url.startswith("https://api.groq.com/") and enviado["headers"]["Authorization"] == "Bearer llave-groq"
    assert enviado["json"]["response_format"] == {"type": "json_object"}
    partes = enviado["json"]["messages"][1]["content"]
    assert partes[1]["image_url"]["url"].startswith("data:image/")
    assert "ciclismo-bicicletas" in partes[0]["text"]  # solo se le ofrecen categorías del catálogo


def test_autorrellenar_descarta_categorias_inventadas(cliente, r2, groq, ana, catalogo):
    import json

    clave = subir_foto(cliente, r2, ana)
    groq["contenido"] = json.dumps(
        {"titulo": "Casco", "descripcion": "Casco negro", "categoria": "armas", "subcategoria": "ciclismo-bicicletas"}
    )
    ficha = cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}, headers=_cabecera(ana)).json()
    assert ficha["categoria"] is None and ficha["subcategoria"] is None
    # Una subcategoría de otra categoría tampoco pasa.
    groq["contenido"] = json.dumps(
        {"titulo": "Casco", "descripcion": "x", "categoria": "ciclismo", "subcategoria": "zz"}
    )
    ficha = cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}, headers=_cabecera(ana)).json()
    assert (ficha["categoria"], ficha["subcategoria"]) == ("ciclismo", None)


def test_autorrellenar_rechaza_fotos_ajenas_sin_llave_y_sin_sesion(cliente, r2, ana, catalogo, monkeypatch):
    clave = subir_foto(cliente, r2, ana)
    assert cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}, headers=_cabecera(ana)).status_code == 503
    monkeypatch.setenv("GROQ_API_KEY", "llave-groq")
    ajustes.cache_clear()
    ajena = "publicaciones/00000000-0000-0000-0000-000000000000/" + "a" * 32 + ".webp"
    respuesta = cliente.post(f"{BASE}/autorrellenar", json={"claves": [ajena]}, headers=_cabecera(ana))
    assert respuesta.status_code == 422 and respuesta.json()["codigo"] == "foto_invalida"
    assert cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}).status_code == 401
    assert cliente.post(f"{BASE}/autorrellenar", json={"claves": []}, headers=_cabecera(ana)).status_code == 422
    cuatro = [clave] * 4
    assert cliente.post(f"{BASE}/autorrellenar", json={"claves": cuatro}, headers=_cabecera(ana)).status_code == 422


def test_autorrellenar_traduce_los_fallos_del_proveedor(cliente, r2, groq, ana, catalogo, monkeypatch):
    import httpx

    clave = subir_foto(cliente, r2, ana)
    pedir = lambda: cliente.post(f"{BASE}/autorrellenar", json={"claves": [clave]}, headers=_cabecera(ana))  # noqa: E731
    groq["estado"] = 500
    assert pedir().status_code == 502
    # El límite del plan gratuito no es un fallo: se pide esperar un momento.
    groq["estado"] = 429
    ocupado = pedir()
    assert ocupado.status_code == 503 and ocupado.json()["codigo"] == "asistente_ocupado"
    groq["estado"] = 413
    pesada = pedir()
    assert pesada.status_code == 422 and pesada.json()["codigo"] == "foto_pesada"
    groq["estado"] = 200
    groq["estado"], groq["contenido"] = 200, "no es json"
    assert pedir().status_code == 502
    groq["contenido"] = "[1, 2]"
    assert pedir().status_code == 502

    def sin_red(*a, **k):
        raise httpx.ConnectError("sin red")

    monkeypatch.setattr(httpx, "post", sin_red)
    assert pedir().status_code == 502


def test_autorrellenar_solo_envia_la_foto_principal_y_rechaza_las_muy_pesadas(
    cliente, r2, groq, ana, catalogo, monkeypatch
):
    primera, segunda = subir_foto(cliente, r2, ana), subir_foto(cliente, r2, ana)
    groq["contenido"] = '{"titulo": "Bici", "descripcion": "Roja", "categoria": null, "subcategoria": null}'
    assert (
        cliente.post(f"{BASE}/autorrellenar", json={"claves": [primera, segunda]}, headers=_cabecera(ana)).status_code
        == 200
    )
    imagenes = [p for p in groq["visto"][0][1]["json"]["messages"][1]["content"] if p["type"] == "image_url"]
    assert len(imagenes) == 1

    monkeypatch.setattr(almacenamiento, "leer", lambda clave: b"x" * (3 * 1024 * 1024 + 1))
    visto = len(groq["visto"])
    respuesta = cliente.post(f"{BASE}/autorrellenar", json={"claves": [primera]}, headers=_cabecera(ana))
    assert respuesta.status_code == 422 and respuesta.json()["codigo"] == "foto_pesada"
    assert len(groq["visto"]) == visto  # ni siquiera se llama al proveedor
