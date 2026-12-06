import pytest
from fastapi.testclient import TestClient

from app import db
from app.main import app

cliente = TestClient(app)


@pytest.mark.parametrize(("responde", "esperado"), [(True, "ok"), (False, "error")])
def test_health_informa_el_estado_de_la_base(monkeypatch, responde, esperado):
    monkeypatch.setattr(db, "ping", lambda: responde)

    respuesta = cliente.get("/api/health")

    assert respuesta.status_code == 200
    assert respuesta.json() == {"status": "ok", "database": esperado}


@pytest.mark.parametrize("origen", ["http://localhost:5173", "https://localhost", "capacitor://localhost"])
def test_cors_permite_la_web_y_las_apps(origen):
    respuesta = cliente.options("/api/health", headers={"Origin": origen, "Access-Control-Request-Method": "GET"})

    assert respuesta.headers["access-control-allow-origin"] == origen


def test_cors_rechaza_un_origen_desconocido():
    respuesta = cliente.options(
        "/api/health",
        headers={"Origin": "https://sitio-malicioso.example", "Access-Control-Request-Method": "GET"},
    )

    assert "access-control-allow-origin" not in respuesta.headers


def test_cors_acepta_los_origenes_de_produccion_de_cors_origins(monkeypatch):
    import importlib

    from app import main
    from app.core.config import ajustes

    monkeypatch.setenv("CORS_ORIGINS", "https://app.akampar.com/, https://admin.akampar.com")
    ajustes.cache_clear()
    try:
        recargado = importlib.reload(main)
        prueba = TestClient(recargado.app)
        for origen in ("https://app.akampar.com", "https://admin.akampar.com"):
            respuesta = prueba.options(
                "/api/health", headers={"Origin": origen, "Access-Control-Request-Method": "GET"}
            )
            assert respuesta.headers["access-control-allow-origin"] == origen
    finally:
        monkeypatch.delenv("CORS_ORIGINS")
        ajustes.cache_clear()
        importlib.reload(main)
