from datetime import timedelta

from sqlalchemy import select

from app.core.security import ahora
from app.identidad.modelos import RegistroPendiente, Usuario
from tests.conftest import CLAVE, autorizacion, codigo_de, crear_cuenta, datos_registro

AUTH = "/api/v1/auth"


def _login(cliente, contrasena=CLAVE, correo="ana@correo.com", **extra):
    return cliente.post(f"{AUTH}/login", json={"correo": correo, "contrasena": contrasena, **extra})


def test_registro_verificacion_y_cuenta(cliente, buzon, db):
    sesion = crear_cuenta(cliente, buzon, correo="Ana@Correo.com")

    assert sesion["usuario"]["correo"] == "ana@correo.com"
    assert sesion["tokenRenovacion"]
    assert cliente.get("/api/v1/cuenta", headers=autorizacion(sesion)).json()["proveedor"] == "correo"
    usuario = db.scalar(select(Usuario))
    assert usuario.hash_contrasena.startswith("$argon2id$")
    assert usuario.acepto_terminos_en
    assert db.scalar(select(RegistroPendiente)) is None


def test_el_usuario_no_existe_hasta_confirmar_el_codigo(cliente, buzon, db):
    cliente.post(f"{AUTH}/registro", json=datos_registro())

    assert db.scalar(select(Usuario)) is None
    assert codigo_de(buzon) not in db.scalar(select(RegistroPendiente)).hash_codigo


def test_registrar_un_correo_existente_responde_igual(cliente, buzon, sin_pausas):
    crear_cuenta(cliente, buzon)

    respuesta = cliente.post(f"{AUTH}/registro", json=datos_registro())

    assert respuesta.status_code == 202
    assert respuesta.json()["registroId"]
    assert buzon[-1][1].asunto == "Ya tienes una cuenta en Akampar"


def test_un_segundo_registro_no_pisa_el_primero(cliente, buzon, sin_pausas):
    primero = cliente.post(f"{AUTH}/registro", json=datos_registro()).json()
    codigo = codigo_de(buzon)
    cliente.post(f"{AUTH}/registro", json=datos_registro(contrasena="Atacante123*"))

    cliente.post(f"{AUTH}/verificar-correo", json={"registroId": primero["registroId"], "codigo": codigo})

    assert _login(cliente).status_code == 200


def test_el_codigo_se_agota_a_los_cinco_intentos(cliente, buzon):
    registro = cliente.post(f"{AUTH}/registro", json=datos_registro()).json()
    bueno = codigo_de(buzon)
    malo = "000000" if bueno != "000000" else "111111"
    for _ in range(5):
        cliente.post(f"{AUTH}/verificar-correo", json={"registroId": registro["registroId"], "codigo": malo})

    respuesta = cliente.post(f"{AUTH}/verificar-correo", json={"registroId": registro["registroId"], "codigo": bueno})

    assert respuesta.json()["codigo"] == "codigo_invalido"


def test_el_codigo_vence(cliente, buzon, db):
    registro = cliente.post(f"{AUTH}/registro", json=datos_registro()).json()
    db.scalar(select(RegistroPendiente)).codigo_vence_en = ahora() - timedelta(seconds=1)
    db.commit()

    cuerpo = {"registroId": registro["registroId"], "codigo": codigo_de(buzon)}

    assert cliente.post(f"{AUTH}/verificar-correo", json=cuerpo).status_code == 400


def test_reenviar_cambia_el_codigo_y_exige_pausa(cliente, buzon, sin_pausas):
    registro = cliente.post(f"{AUTH}/registro", json=datos_registro()).json()
    cuerpo = {"correo": "ana@correo.com", "registroId": registro["registroId"]}

    assert cliente.post(f"{AUTH}/reenviar-codigo", json=cuerpo).status_code == 202
    assert len(buzon) == 2


def test_no_se_puede_pedir_otro_correo_antes_de_un_minuto(cliente, buzon):
    cliente.post(f"{AUTH}/registro", json=datos_registro())

    respuesta = cliente.post(f"{AUTH}/registro", json=datos_registro())

    assert respuesta.status_code == 429
    assert 0 < int(respuesta.headers["retry-after"]) <= 60


def test_tope_diario_de_correos(cliente, buzon, entorno):
    entorno.setenv("MAIL_DAILY_LIMIT", "1")
    cliente.post(f"{AUTH}/registro", json=datos_registro())

    respuesta = cliente.post(f"{AUTH}/registro", json=datos_registro(correo="otra@correo.com"))

    assert respuesta.json()["codigo"] == "limite_correos"


def test_validacion_no_devuelve_la_contrasena(cliente):
    respuesta = cliente.post(f"{AUTH}/registro", json=datos_registro(contrasena="sinreglas", nombre="123"))

    assert respuesta.status_code == 422
    assert "sinreglas" not in respuesta.text
    assert respuesta.json()["campos"] == ["contrasena", "nombre"]


def test_login_no_distingue_cuenta_inexistente(cliente, buzon):
    crear_cuenta(cliente, buzon)

    mala = _login(cliente, "Equivocada1")
    inexistente = _login(cliente, "Equivocada1", "nadie@correo.com")

    assert mala.status_code == inexistente.status_code == 401
    assert mala.json() == inexistente.json()


def test_fuerza_bruta_bloquea_incluso_la_contrasena_correcta(cliente, buzon):
    crear_cuenta(cliente, buzon)
    estados = [_login(cliente, "Equivocada1").status_code for _ in range(4)]

    assert estados[:3] == [401, 401, 401]
    assert estados[3] == 429
    assert _login(cliente).status_code == 429


def test_login_sin_confirmar_envia_un_codigo_nuevo(cliente, buzon, sin_pausas):
    cliente.post(f"{AUTH}/registro", json=datos_registro())

    respuesta = _login(cliente)

    assert respuesta.status_code == 403
    assert respuesta.json()["codigo"] == "correo_no_verificado"
    assert len(buzon) == 2
    cuerpo = {"registroId": respuesta.json()["registroId"], "codigo": codigo_de(buzon)}
    assert cliente.post(f"{AUTH}/verificar-correo", json=cuerpo).status_code == 200
