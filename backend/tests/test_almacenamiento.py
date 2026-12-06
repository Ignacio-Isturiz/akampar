"""Cliente de R2: firmas, comprobación de objetos y borrado, con un cliente S3 falso."""

import pytest
from botocore.exceptions import BotoCoreError, ClientError

from app.core import almacenamiento
from app.core.config import ajustes
from app.core.errors import ErrorApi


class ClienteFalso:
    def __init__(self):
        self.firmas: list[dict] = []
        self.cabecera: dict | Exception = {"ContentType": "image/webp", "ContentLength": 1000}
        self.lotes: list[list[dict]] = []
        self.fallo_al_borrar = False

    def generate_presigned_url(self, operacion, Params, ExpiresIn):  # noqa: N803  (firma de boto3)
        self.firmas.append({"operacion": operacion, "params": Params, "expira": ExpiresIn})
        return f"https://r2.test/{Params['Key']}?firma=1"

    def head_object(self, Bucket, Key):  # noqa: N803
        if isinstance(self.cabecera, Exception):
            raise self.cabecera
        return self.cabecera

    def delete_objects(self, Bucket, Delete):  # noqa: N803
        if self.fallo_al_borrar:
            raise BotoCoreError()
        self.lotes.append(Delete["Objects"])


@pytest.fixture
def r2(monkeypatch):
    for nombre, valor in {
        "R2_ACCOUNT_ID": "cuenta",
        "R2_ACCESS_KEY_ID": "acceso",
        "R2_SECRET_ACCESS_KEY": "secreto",
        "R2_BUCKET": "fotos",
        "R2_PUBLIC_URL": "https://fotos.test/",
    }.items():
        monkeypatch.setenv(nombre, valor)
    ajustes.cache_clear()
    falso = ClienteFalso()
    monkeypatch.setattr(almacenamiento, "_cliente", lambda: falso)
    return falso


def test_firma_exige_tipo_tamano_y_cache_larga(r2):
    firma = almacenamiento.firmar_subida("publicaciones/u/a.webp", "image/webp", 1234)

    params = r2.firmas[0]["params"]
    assert (params["Bucket"], params["Key"], params["ContentType"], params["ContentLength"]) == (
        "fotos",
        "publicaciones/u/a.webp",
        "image/webp",
        1234,
    )
    assert "immutable" in params["CacheControl"]
    assert r2.firmas[0]["expira"] == almacenamiento.VIGENCIA_FIRMA
    assert firma["cabeceras"] == {"Content-Type": "image/webp", "Cache-Control": almacenamiento.CACHE}
    assert firma["url"].startswith("https://r2.test/")


def test_url_publica_une_el_dominio_y_la_clave(r2):
    assert almacenamiento.url_publica("publicaciones/u/a.webp") == "https://fotos.test/publicaciones/u/a.webp"


def test_sin_configurar_nada_funciona_y_se_avisa(monkeypatch):
    for nombre in ("R2_ACCOUNT_ID", "R2_BUCKET"):
        monkeypatch.delenv(nombre, raising=False)
    ajustes.cache_clear()

    for accion in (
        lambda: almacenamiento.firmar_subida("k", "image/webp", 1),
        lambda: almacenamiento.existe("k"),
    ):
        with pytest.raises(ErrorApi) as error:
            accion()
        assert error.value.status == 503
    almacenamiento.borrar(["k"])  # sin almacenamiento no hay nada que borrar ni falla


@pytest.mark.parametrize(
    ("cabecera", "esperado"),
    [
        ({"ContentType": "image/webp", "ContentLength": 1000}, True),
        ({"ContentType": "image/jpeg", "ContentLength": almacenamiento.MAX_BYTES}, True),
        ({"ContentType": "image/webp", "ContentLength": almacenamiento.MAX_BYTES + 1}, False),
        ({"ContentType": "image/webp", "ContentLength": 0}, False),
        ({"ContentType": "text/html", "ContentLength": 10}, False),
        ({}, False),
        (ClientError({"Error": {"Code": "404"}}, "HeadObject"), False),
    ],
)
def test_existe_comprueba_tipo_y_tamano(r2, cabecera, esperado):
    r2.cabecera = cabecera

    assert almacenamiento.existe("k") is esperado


def test_un_fallo_de_red_al_comprobar_responde_503(r2):
    r2.cabecera = BotoCoreError()

    with pytest.raises(ErrorApi) as error:
        almacenamiento.existe("k")

    assert error.value.status == 503


def test_borrar_va_por_lotes_de_mil(r2):
    almacenamiento.borrar([f"k{i}" for i in range(1500)])

    assert [len(lote) for lote in r2.lotes] == [1000, 500]
    almacenamiento.borrar([])
    assert len(r2.lotes) == 2


def test_un_fallo_al_borrar_no_interrumpe(r2):
    r2.fallo_al_borrar = True

    almacenamiento.borrar(["k"])  # solo se registra


def test_el_cliente_real_apunta_al_endpoint_de_r2(r2, monkeypatch):
    monkeypatch.undo()  # quita el cliente falso
    for nombre, valor in {"R2_ACCOUNT_ID": "cuenta", "R2_ACCESS_KEY_ID": "a", "R2_SECRET_ACCESS_KEY": "s"}.items():
        monkeypatch.setenv(nombre, valor)
    ajustes.cache_clear()
    almacenamiento._cliente.cache_clear()

    cliente = almacenamiento._cliente()

    assert cliente.meta.endpoint_url == "https://cuenta.r2.cloudflarestorage.com"
    almacenamiento._cliente.cache_clear()
