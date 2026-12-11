"""Rutas HTTP de identidad. Solo traducen peticiones a casos de uso."""

from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.core.database import obtener_db
from app.core.errors import ErrorApi
from app.core.security import leer_token_acceso
from app.identidad import cuentas, esquemas, perfil, sesiones, social
from app.identidad.modelos import Sesion, Usuario

COOKIE = "akampar_renovacion"
RUTA_COOKIE = "/api/v1/auth"
Cliente = Literal["web", "app"]

auth = APIRouter(prefix="/api/v1/auth", tags=["autenticación"])
cuenta = APIRouter(prefix="/api/v1/cuenta", tags=["cuenta"])

Db = Annotated[Session, Depends(obtener_db)]


def _ip(request: Request) -> str:
    return request.client.host if request.client else "desconocida"


Ip = Annotated[str, Depends(_ip)]


def sesion_actual(db: Db, authorization: Annotated[str, Header()] = "") -> tuple[Usuario, str]:
    esquema, _, token = authorization.partition(" ")
    datos = leer_token_acceso(token) if esquema.lower() == "bearer" else None
    # Se consulta la sesión en cada petición para que cerrar sesión tenga efecto inmediato.
    sesion = db.get(Sesion, datos[1]) if datos else None
    if sesion is None or not sesiones.vigente(sesion) or sesion.ambito != "usuario":
        raise ErrorApi(401, "Inicia sesión para continuar.", "no_autenticado")
    return db.get(Usuario, datos[0]), datos[1]


Actual = Annotated[tuple[Usuario, str], Depends(sesion_actual)]


def _usuario_publico(db: Session, usuario: Usuario) -> esquemas.UsuarioPublico:
    return esquemas.UsuarioPublico(
        id=usuario.id,
        nombre=usuario.nombre,
        correo=usuario.correo,
        telefono=usuario.telefono,
        ciudad=usuario.ciudad,
        proveedor=sesiones.proveedor_de(db, usuario),
        foto=perfil.url_foto(usuario),
    )


def _responder(
    db: Session, response: Response, credenciales: sesiones.Credenciales, cliente: Cliente
) -> esquemas.RespuestaSesion:
    if cliente == "web":
        response.set_cookie(
            COOKIE,
            credenciales.renovacion,
            max_age=int(sesiones.DURACION_RENOVACION.total_seconds()),
            path=RUTA_COOKIE,
            httponly=True,
            secure=ajustes().produccion,
            samesite="strict",
        )
    return esquemas.RespuestaSesion(
        usuario=_usuario_publico(db, credenciales.usuario),
        token=credenciales.acceso,
        token_renovacion=credenciales.renovacion if cliente == "app" else None,
    )


def _token_renovacion(request: Request, datos: esquemas.Renovacion) -> tuple[str, Cliente]:
    if datos.token_renovacion:
        return datos.token_renovacion, "app"
    # Anti-CSRF: una cabecera propia obliga al navegador a pasar por CORS (además de SameSite=Strict).
    if request.headers.get("x-akampar-cliente") != "web":
        raise ErrorApi(403, "Petición no permitida.", "csrf")
    return request.cookies.get(COOKIE, ""), "web"


@auth.post("/registro", status_code=202)
def registro(datos: esquemas.Registro, db: Db, ip: Ip, tareas: BackgroundTasks) -> esquemas.RegistroCreado:
    return esquemas.RegistroCreado(registro_id=cuentas.registrar(db, datos, ip, tareas))


@auth.post("/reenviar-codigo", status_code=202)
def reenviar(datos: esquemas.Reenviar, db: Db, ip: Ip, tareas: BackgroundTasks) -> None:
    cuentas.reenviar_codigo(db, datos, ip, tareas)


@auth.post("/verificar-correo")
def verificar_correo(datos: esquemas.VerificarCorreo, db: Db, ip: Ip, response: Response) -> esquemas.RespuestaSesion:
    return _responder(db, response, cuentas.verificar_correo(db, datos, ip), datos.cliente)


@auth.post("/login", response_model=esquemas.RespuestaSesion)
def login(datos: esquemas.Login, db: Db, ip: Ip, response: Response, tareas: BackgroundTasks):
    try:
        credenciales = cuentas.iniciar_sesion(db, datos, ip, tareas)
    except ErrorApi as error:
        if error.status != 403:
            raise
        # Se responde aquí: si la excepción siguiera, se perdería la tarea que envía el código.
        return JSONResponse(error.cuerpo, status_code=error.status)
    return _responder(db, response, credenciales, datos.cliente)


@auth.post("/social/{proveedor}")
def entrar_social(
    proveedor: Literal["google", "apple"], datos: esquemas.Social, db: Db, ip: Ip, response: Response
) -> esquemas.RespuestaSesion:
    return _responder(db, response, social.entrar(db, proveedor, datos, ip), datos.cliente)


@auth.post("/renovar")
def renovar(datos: esquemas.Renovacion, db: Db, request: Request, response: Response) -> esquemas.RespuestaSesion:
    token, cliente = _token_renovacion(request, datos)
    return _responder(db, response, sesiones.renovar(db, token), cliente)


@auth.post("/salir", status_code=204)
def salir(datos: esquemas.Renovacion, db: Db, request: Request, response: Response) -> None:
    token, _ = _token_renovacion(request, datos)
    sesiones.cerrar(db, token)
    response.delete_cookie(COOKIE, path=RUTA_COOKIE)


@auth.post("/recuperar", status_code=202)
def recuperar(datos: esquemas.SoloCorreo, db: Db, ip: Ip, tareas: BackgroundTasks) -> None:
    cuentas.solicitar_recuperacion(db, datos.correo, ip, tareas)


@auth.post("/recuperar/verificar")
def recuperar_verificar(datos: esquemas.CodigoRecuperacion, db: Db, ip: Ip) -> esquemas.TokenRecuperacion:
    return esquemas.TokenRecuperacion(token=cuentas.verificar_recuperacion(db, datos, ip))


@auth.post("/recuperar/nueva", status_code=204)
def recuperar_nueva(datos: esquemas.NuevaContrasena, db: Db, ip: Ip, tareas: BackgroundTasks) -> None:
    cuentas.restablecer(db, datos, ip, tareas)


@cuenta.get("")
def mi_cuenta(db: Db, actual: Actual) -> esquemas.UsuarioPublico:
    return _usuario_publico(db, actual[0])


@cuenta.patch("")
def editar_perfil(datos: esquemas.EdicionPerfil, db: Db, actual: Actual) -> esquemas.UsuarioPublico:
    perfil.editar(db, actual[0], datos)
    return _usuario_publico(db, actual[0])


@cuenta.post("/foto/firma", status_code=201)
def firmar_foto_perfil(datos: esquemas.FirmaFoto, db: Db, actual: Actual) -> esquemas.FotoFirmada:
    return perfil.firmar_foto(db, actual[0], datos)


@cuenta.put("/celular")
def guardar_celular(datos: esquemas.Celular, db: Db, actual: Actual) -> esquemas.UsuarioPublico:
    perfil.guardar_celular(db, actual[0], datos.telefono)
    return _usuario_publico(db, actual[0])


@cuenta.put("/foto")
def cambiar_foto_perfil(datos: esquemas.FotoPerfil, db: Db, actual: Actual) -> esquemas.UsuarioPublico:
    perfil.cambiar_foto(db, actual[0], datos.clave)
    return _usuario_publico(db, actual[0])


@cuenta.delete("/foto")
def quitar_foto_perfil(db: Db, actual: Actual) -> esquemas.UsuarioPublico:
    perfil.quitar_foto(db, actual[0])
    return _usuario_publico(db, actual[0])


@cuenta.post("/contrasena", status_code=204)
def cambiar_contrasena(datos: esquemas.CambioContrasena, db: Db, actual: Actual, tareas: BackgroundTasks) -> None:
    cuentas.cambiar_contrasena(db, actual[0], actual[1], datos, tareas)


@cuenta.delete("", status_code=204)
def eliminar_cuenta(datos: esquemas.BorrarCuenta, db: Db, actual: Actual, response: Response) -> None:
    cuentas.eliminar(db, actual[0], datos.contrasena)
    response.delete_cookie(COOKIE, path=RUTA_COOKIE)
