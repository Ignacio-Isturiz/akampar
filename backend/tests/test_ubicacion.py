"""Ubicación en el API: qué ve cada quien, búsqueda por cercanía, rutas y punto de encuentro."""

from datetime import timedelta

import pytest

from app.core.security import ahora
from app.mensajeria.modelos import Oferta
from app.publicaciones.modelos import Publicacion
from app.ubicacion import geocodificador
from app.ubicacion.modelos import Encuentro, UbicacionPublicacion
from tests.conftest import BASE, PANEL, UBICACION, autorizacion, cabecera_de, crear_cuenta, datos, publicar
from tests.test_chat import CHATS, _acuerdo, _chat

CUENTA = "/api/v1/cuenta"

# Distancias aproximadas desde el centro de Bogotá.
CENTRO = (4.6097, -74.0817)
A_2_KM = UBICACION | {"lat": 4.6277, "lon": -74.0817, "barrio": "Teusaquillo"}
A_4_KM = UBICACION | {"lat": 4.6457, "lon": -74.0817, "barrio": "Chapinero"}
A_12_KM = UBICACION | {"lat": 4.7177, "lon": -74.0817, "barrio": "Suba"}


def zona(punto=CENTRO) -> dict:
    return {"X-Akampar-Zona": f"{punto[0]},{punto[1]}"}


def titulos(respuesta) -> list[str]:
    assert respuesta.status_code == 200, respuesta.text
    return [p["titulo"] for p in respuesta.json()["items"]]


@pytest.fixture
def tres(cliente, r2, ana, catalogo) -> dict:
    """Publicadas de la más cercana a la más lejana; «recientes» las muestra al revés."""
    pedidos = {"Casco a dos": A_2_KM, "Casco a cuatro": A_4_KM, "Casco a doce": A_12_KM}
    return {t: publicar(cliente, r2, ana, catalogo, titulo=t, ubicacion=u).json()["id"] for t, u in pedidos.items()}


# ------------------------------- Qué se ve -------------------------------


def test_los_demas_solo_ven_el_barrio_y_una_zona_aproximada(cliente, r2, ana, catalogo, db):
    publicada = publicar(cliente, r2, ana, catalogo, ubicacion=A_2_KM).json()

    detalle = cliente.get(f"{BASE}/{publicada['id']}")
    tarjeta = cliente.get(BASE).json()["items"][0]

    assert (detalle.json()["barrio"], detalle.json()["ciudad"]) == ("Teusaquillo", "Bogotá")
    assert tarjeta["zona"] == detalle.json()["zona"]
    assert tarjeta["zona"]["radioM"] == 707
    assert (tarjeta["zona"]["lat"], tarjeta["zona"]["lon"]) != (A_2_KM["lat"], A_2_KM["lon"])
    assert str(A_2_KM["lat"]) not in detalle.text
    fila = db.get(UbicacionPublicacion, publicada["id"])
    assert (fila.lat, fila.lon) == (A_2_KM["lat"], A_2_KM["lon"])


def test_sin_barrio_el_circulo_es_mas_grande(cliente, r2, ana, catalogo):
    rural = UBICACION | {"barrio": None}

    assert publicar(cliente, r2, ana, catalogo, ubicacion=rural).json()["zona"]["radioM"] == 2121


def test_su_dueno_recupera_el_punto_exacto_para_editar(cliente, r2, ana, catalogo):
    publicada = publicar(cliente, r2, ana, catalogo, ubicacion=A_2_KM).json()["id"]
    ruta = f"{CUENTA}/publicaciones/{publicada}"

    assert cliente.get(ruta, headers=cabecera_de(ana)).json()["ubicacion"] == A_2_KM
    assert cliente.get(f"{CUENTA}/ubicacion", headers=cabecera_de(ana)).json() == A_2_KM


def test_sin_publicaciones_no_hay_ultimo_lugar(cliente, ana):
    assert cliente.get(f"{CUENTA}/ubicacion", headers=cabecera_de(ana)).json() is None
    assert cliente.get(f"{CUENTA}/ubicacion").status_code == 401


def test_cambiar_el_lugar_no_pide_otra_revision(cliente, r2, ana, catalogo):
    publicada = publicar(cliente, r2, ana, catalogo).json()["id"]
    ruta = f"{CUENTA}/publicaciones/{publicada}"
    fotos = [f["clave"] for f in cliente.get(ruta, headers=cabecera_de(ana)).json()["fotos"]]

    cambio = cliente.put(ruta, json=datos(catalogo, fotos, ubicacion=A_4_KM), headers=cabecera_de(ana))

    assert cambio.json() == {"situacion": "activa"}
    assert cliente.get(f"{BASE}/{publicada}").json()["barrio"] == "Chapinero"


def test_editar_sin_enviar_lugar_conserva_el_que_tenia(cliente, r2, ana, catalogo):
    publicada = publicar(cliente, r2, ana, catalogo, ubicacion=A_2_KM).json()["id"]
    ruta = f"{CUENTA}/publicaciones/{publicada}"
    fotos = [f["clave"] for f in cliente.get(ruta, headers=cabecera_de(ana)).json()["fotos"]]

    cliente.put(ruta, json=datos(catalogo, fotos, ubicacion=None, precio=1_100_000), headers=cabecera_de(ana))

    assert cliente.get(f"{BASE}/{publicada}").json()["barrio"] == "Teusaquillo"


def test_mover_todas_cambia_las_que_siguen_en_venta(cliente, tres, ana, db):
    db.get(Publicacion, tres["Casco a doce"]).situacion = "vendida"
    db.commit()
    ruta = f"{CUENTA}/publicaciones-ubicacion"

    assert cliente.put(ruta, json=A_4_KM, headers=cabecera_de(ana)).status_code == 204

    db.expire_all()
    barrios = {t: db.get(UbicacionPublicacion, i).barrio for t, i in tres.items()}
    assert barrios == {"Casco a dos": "Chapinero", "Casco a cuatro": "Chapinero", "Casco a doce": "Suba"}
    prohibido = A_4_KM | {"barrio": "Vendo pistola"}
    assert cliente.put(ruta, json=prohibido, headers=cabecera_de(ana)).json()["codigo"] == "contenido_prohibido"


def test_al_venderse_se_borra_el_punto_exacto(cliente, r2, ana, catalogo, db):
    publicada = publicar(cliente, r2, ana, catalogo, ubicacion=A_2_KM).json()["id"]
    ruta = f"{CUENTA}/publicaciones/{publicada}"

    cliente.patch(ruta, json={"situacion": "vendida"}, headers=cabecera_de(ana))

    fila = db.get(UbicacionPublicacion, publicada)
    assert (fila.lat, fila.lon) == (fila.zona_lat, fila.zona_lon)


def test_al_borrar_la_publicacion_se_borra_su_ubicacion(cliente, r2, ana, catalogo, db):
    publicada = publicar(cliente, r2, ana, catalogo).json()["id"]

    cliente.delete(f"{CUENTA}/publicaciones/{publicada}", headers=cabecera_de(ana))

    assert db.get(UbicacionPublicacion, publicada) is None


# ------------------------------- Buscar cerca -------------------------------


@pytest.mark.parametrize(
    ("parametros", "esperadas"),
    [
        ("", {"Casco a dos", "Casco a cuatro"}),  # sin radio: el máximo, 5 km
        ("?radio=3", {"Casco a dos"}),
        ("?radio=1", set()),
        ("?q=casco&radio=5", {"Casco a dos", "Casco a cuatro"}),
    ],
)
def test_solo_se_ve_lo_que_esta_dentro_del_radio(cliente, tres, parametros, esperadas):
    assert set(titulos(cliente.get(f"{BASE}{parametros}", headers=zona()))) == esperadas


def test_el_radio_no_pasa_de_cinco_kilometros(cliente, tres):
    assert cliente.get(f"{BASE}?radio=15", headers=zona()).status_code == 422


def test_ordenar_por_cercania(cliente, tres):
    assert titulos(cliente.get(f"{BASE}?orden=recientes", headers=zona())) == ["Casco a cuatro", "Casco a dos"]
    assert titulos(cliente.get(f"{BASE}?orden=cercanos", headers=zona())) == ["Casco a dos", "Casco a cuatro"]
    assert len(titulos(cliente.get(f"{BASE}?orden=cercanos"))) == 3  # sin zona: como «recientes»


def test_los_favoritos_se_ven_aunque_esten_lejos(cliente, tres):
    respuesta = cliente.get(f"{BASE}?ids={tres['Casco a doce']}", headers=zona())

    assert titulos(respuesta) == ["Casco a doce"]


def test_los_conteos_y_las_sugerencias_respetan_la_zona(cliente, tres):
    pagina = cliente.get(f"{BASE}?facetas=true&radio=3", headers=zona()).json()
    sugeridas = cliente.get(f"{BASE}/sugerencias?q=casco&radio=3", headers=zona()).json()

    assert pagina["total"] == 1
    assert [o["cantidad"] for o in pagina["facetas"]["categorias"]] == [1]
    assert [p["titulo"] for p in sugeridas["publicaciones"]] == ["Casco a dos"]


def test_la_respuesta_con_zona_no_se_guarda_en_cache_compartida(cliente, tres):
    con = cliente.get(BASE, headers=zona())
    sin = cliente.get(BASE)

    assert con.headers["cache-control"].startswith("private")
    assert sin.headers["cache-control"].startswith("public")
    assert "X-Akampar-Zona" in con.headers["vary"]


@pytest.mark.parametrize("valor", ["aqui", "4.6", "95,-74", "nan,nan"])
def test_una_zona_mal_escrita_se_rechaza(cliente, valor):
    respuesta = cliente.get(BASE, headers={"X-Akampar-Zona": valor})

    assert respuesta.json()["codigo"] == "zona_invalida"


# ------------------------------- Direcciones -------------------------------


def test_rutas_de_direcciones(cliente, monkeypatch):
    lugar = {"lat": 4.6, "lon": -74.08, "nombre": "Parque", "detalle": "Bogotá", "barrio": None}
    lugar |= {"municipio": "Bogotá", "departamento": None, "via": None}
    monkeypatch.setattr(geocodificador, "buscar", lambda texto: [lugar])
    monkeypatch.setattr(geocodificador, "nombrar", lambda lat, lon: None)

    assert cliente.post("/api/v1/ubicacion/lugares", json={"texto": "parque"}).json() == {"items": [lugar]}
    assert cliente.post("/api/v1/ubicacion/punto", json={"lat": 4.6, "lon": -74.08}).json() is None
    fuera = cliente.post("/api/v1/ubicacion/punto", json={"lat": 40.4, "lon": -3.7})
    assert fuera.json()["codigo"] == "fuera_de_colombia"
    assert cliente.post("/api/v1/ubicacion/lugares", json={"texto": "ab"}).status_code == 422


# ----------------------------- Punto de encuentro -----------------------------

PARQUE = {"nombre": "Parque de los Periodistas", "lat": 4.6030, "lon": -74.0690}


@pytest.fixture
def beto(cliente, buzon, sin_pausas):
    sesion = crear_cuenta(cliente, buzon, nombre="Beto", correo="beto@correo.com")
    return autorizacion(sesion) | {"id": sesion["usuario"]["id"]}


def _ruta(chat) -> str:
    return f"{CHATS}/{chat.id}/encuentro"


def _ver(cliente, chat, quien) -> dict:
    respuesta = cliente.get(_ruta(chat), headers=cabecera_de(quien))
    assert respuesta.status_code == 200, respuesta.text
    return respuesta.json()


def _proponer(cliente, chat, quien, horas: float = 3, **cambios):
    cuerpo = PARQUE | {"cuando": (ahora() + timedelta(hours=horas)).isoformat()} | cambios
    return cliente.post(_ruta(chat), json=cuerpo, headers=cabecera_de(quien))


def _aceptar(cliente, chat, quien, encuentro_id: str):
    return cliente.post(f"{_ruta(chat)}/{encuentro_id}/aceptar", headers=cabecera_de(quien))


@pytest.fixture
def bici(cliente, r2, ana, catalogo) -> str:
    return publicar(cliente, r2, ana, catalogo).json()["id"]


def test_sin_acuerdo_no_se_propone_encuentro(cliente, ana, beto, bici):
    chat = _chat(cliente, beto, bici)

    assert not _ver(cliente, chat, beto)["puedeProponer"]
    assert _proponer(cliente, chat, beto).json()["codigo"] == "sin_acuerdo"


def test_proponer_cambiar_y_aceptar(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    antes = _ver(cliente, chat, beto)
    assert antes["puedeProponer"]
    assert antes["encuentro"] is None
    assert antes["zona"]
    assert antes["limite"]

    assert _proponer(cliente, chat, beto).status_code == 204
    primero = _ver(cliente, chat, ana)["encuentro"]
    assert (primero["estado"], primero["mio"], primero["nombre"]) == ("propuesto", False, PARQUE["nombre"])
    # Quien propone no acepta lo suyo.
    assert _aceptar(cliente, chat, beto, primero["id"]).json()["codigo"] == "encuentro_cambio"

    assert _proponer(cliente, chat, ana, nombre="Centro comercial Santafé").status_code == 204
    assert _aceptar(cliente, chat, ana, primero["id"]).json()["codigo"] == "encuentro_cambio"
    segundo = _ver(cliente, chat, beto)["encuentro"]
    assert _aceptar(cliente, chat, beto, segundo["id"]).status_code == 204
    assert _ver(cliente, chat, ana)["encuentro"]["estado"] == "aceptado"
    assert _aceptar(cliente, chat, beto, "no-existe").status_code == 404


@pytest.mark.parametrize(
    ("cambios", "codigo"),
    [
        ({"horas": -1}, "hora_invalida"),
        ({"horas": 30}, "hora_invalida"),  # después de que vence el acuerdo
        ({"lat": 40.4, "lon": -3.7}, "fuera_de_colombia"),
        ({"nombre": "Donde venden marihuana"}, "contenido_prohibido"),
    ],
)
def test_propuestas_que_no_valen(cliente, ana, beto, bici, cambios, codigo):
    chat = _acuerdo(cliente, ana, beto, bici)

    assert _proponer(cliente, chat, beto, **cambios).json()["codigo"] == codigo


def test_solo_quien_vende_sabe_que_el_lugar_queda_pegado_a_su_articulo(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)

    _proponer(cliente, chat, ana, lat=UBICACION["lat"], lon=UBICACION["lon"])

    assert _ver(cliente, chat, ana)["encuentro"]["cercaDeTuArticulo"]
    assert not _ver(cliente, chat, beto)["encuentro"]["cercaDeTuArticulo"]


def test_al_vencer_el_acuerdo_el_lugar_deja_de_mostrarse(cliente, ana, beto, bici, db):
    chat = _acuerdo(cliente, ana, beto, bici)
    _proponer(cliente, chat, beto)
    db.query(Oferta).update({"vence_en": ahora() - timedelta(minutes=1)})
    db.commit()

    encuentro = _ver(cliente, chat, beto)["encuentro"]

    assert (encuentro["estado"], encuentro["nombre"], encuentro["lat"]) == ("sin_vigencia", "", None)


def test_al_bloquear_el_lugar_deja_de_mostrarse(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    _proponer(cliente, chat, beto)

    cliente.put(f"{CUENTA}/bloqueos/{beto['id']}", headers=cabecera_de(ana))

    estado = _ver(cliente, chat, beto)
    assert not estado["puedeProponer"]
    assert estado["encuentro"]["lat"] is None


def test_con_la_entrega_confirmada_queda_como_entregado(cliente, ana, beto, bici):
    chat = _acuerdo(cliente, ana, beto, bici)
    _proponer(cliente, chat, beto)
    codigo = chat.codigo(ana).json()["codigo"]

    assert chat.confirmar(beto, codigo).status_code == 204

    assert _ver(cliente, chat, beto)["encuentro"]["estado"] == "entregado"


def test_sin_ofertas_se_propone_cuando_quien_vende_responde(cliente, r2, ana, beto, catalogo, db):
    fija = publicar(cliente, r2, ana, catalogo, aceptaOfertas=False).json()["id"]
    chat = _chat(cliente, beto, fija)
    assert not _ver(cliente, chat, beto)["puedeProponer"]

    chat.escribir(ana, "Sí, sigue disponible.")

    estado = _ver(cliente, chat, beto)
    assert estado["puedeProponer"]
    assert estado["limite"] is None
    assert _proponer(cliente, chat, beto, horas=24 * 8).json()["codigo"] == "hora_invalida"
    assert _proponer(cliente, chat, beto, horas=48).status_code == 204
    assert _ver(cliente, chat, ana)["encuentro"]["estado"] == "propuesto"
    db.query(Encuentro).update({"cuando": ahora() - timedelta(days=2)})
    db.commit()
    assert _ver(cliente, chat, ana)["encuentro"]["estado"] == "sin_vigencia"


def test_el_equipo_ve_el_lugar_propuesto_en_un_chat_reportado(cliente, ana, beto, bici, panel, db):
    chat = _acuerdo(cliente, ana, beto, bici)
    assert _proponer(cliente, chat, beto).status_code == 204
    reporte = {"motivo": "lugar_inseguro"}
    assert cliente.post(f"{CHATS}/{chat.id}/reportes", json=reporte, headers=cabecera_de(ana)).status_code == 204
    admin = autorizacion(panel)
    fila = cliente.get(f"{PANEL}/reportes", headers=admin).json()["items"][0]

    leido = cliente.get(f"{PANEL}/reportes/{fila['id']}/conversacion", headers=admin).json()

    assert [m["autor"] for m in leido if "Parque de los Periodistas" in m["texto"]] == ["Beto"]


def test_un_tercero_no_ve_el_encuentro(cliente, ana, beto, bici, buzon):
    chat = _acuerdo(cliente, ana, beto, bici)
    caro = crear_cuenta(cliente, buzon, nombre="Caro", correo="caro@correo.com")

    assert cliente.get(_ruta(chat), headers=autorizacion(caro)).status_code == 404
