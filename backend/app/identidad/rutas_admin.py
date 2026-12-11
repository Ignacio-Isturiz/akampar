"""Rutas HTTP del panel. Todas, salvo el ingreso, exigen una sesión de administrador."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Header, Query, Request, Response
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.core.security import leer_token_acceso
from app.identidad import acceso_admin, esquemas_admin, perfil, sesiones, usuarios_admin
from app.identidad.modelos import Sesion, Usuario
from app.identidad.rutas import Db, Ip

COOKIE = "akampar_admin"
RUTA_COOKIE = "/api/v1/admin/auth"

auth = APIRouter(prefix=RUTA_COOKIE, tags=["panel: acceso"])


def admin_actual(db: Db, authorization: Annotated[str, Header()] = "") -> Usuario:
    esquema, _, token = authorization.partition(" ")
    datos = leer_token_acceso(token) if esquema.lower() == "bearer" else None
    sesion = db.get(Sesion, datos[1]) if datos else None
    if sesion is None or not sesiones.vigente(sesion) or sesion.ambito != "admin":
        raise ErrorApi(401, "Inicia sesión para continuar.", "no_autenticado")
    # El permiso se lee en cada petición: quitarlo tiene efecto inmediato.
    usuario = db.get(Usuario, datos[0])
    if not acceso_admin.es_admin_activo(usuario):
        raise ErrorApi(403, "No tienes permiso para esto.", "sin_permiso")
    return usuario


Admin = Annotated[Usuario, Depends(admin_actual)]

usuarios = APIRouter(prefix="/api/v1/admin/usuarios", tags=["panel: usuarios"])


def _responder(response: Response, credenciales: sesiones.Credenciales) -> esquemas_admin.SesionAdmin:
    response.set_cookie(
        COOKIE,
        credenciales.renovacion,
        max_age=int(sesiones.DURACION_ADMIN.total_seconds()),
        path=RUTA_COOKIE,
        httponly=True,
        secure=ajustes().produccion,
        samesite="strict",
    )
    usuario = credenciales.usuario
    return esquemas_admin.SesionAdmin(
        usuario=esquemas_admin.Administrador(id=usuario.id, nombre=usuario.nombre, correo=usuario.correo),
        token=credenciales.acceso,
    )


def _token_de_cookie(request: Request) -> str:
    # Anti-CSRF: la cabecera propia obliga a pasar por CORS, además de SameSite=Strict.
    if request.headers.get("x-akampar-cliente") != "web":
        raise ErrorApi(403, "Petición no permitida.", "csrf")
    return request.cookies.get(COOKIE, "")


@auth.post("/login", status_code=202)
def login(datos: esquemas_admin.LoginAdmin, db: Db, ip: Ip, tareas: BackgroundTasks) -> esquemas_admin.DesafioCreado:
    return esquemas_admin.DesafioCreado(desafio_id=acceso_admin.iniciar(db, datos, ip, tareas))


@auth.post("/verificar")
def verificar(datos: esquemas_admin.CodigoAdmin, db: Db, ip: Ip, response: Response) -> esquemas_admin.SesionAdmin:
    return _responder(response, acceso_admin.verificar(db, datos, ip))


@auth.post("/renovar")
def renovar(db: Db, request: Request, response: Response) -> esquemas_admin.SesionAdmin:
    credenciales = sesiones.renovar(db, _token_de_cookie(request), "admin")
    if not acceso_admin.es_admin_activo(credenciales.usuario):
        raise ErrorApi(403, "No tienes permiso para esto.", "sin_permiso")
    return _responder(response, credenciales)


@auth.post("/salir", status_code=204)
def salir(db: Db, request: Request, response: Response) -> None:
    sesiones.cerrar(db, _token_de_cookie(request))
    response.delete_cookie(COOKIE, path=RUTA_COOKIE)


def _vista(db: Session, usuario: Usuario) -> esquemas_admin.UsuarioAdmin:
    campos = esquemas_admin.UsuarioAdmin.model_fields.keys() - {"proveedor", "foto"}
    datos = {campo: getattr(usuario, campo) for campo in campos}
    return esquemas_admin.UsuarioAdmin(
        proveedor=sesiones.proveedor_de(db, usuario), foto=perfil.url_foto(usuario), **datos
    )


@usuarios.get("")
def listar(
    db: Db, _: Admin, filtro: Annotated[esquemas_admin.FiltroUsuarios, Query()]
) -> esquemas_admin.PaginaUsuarios:
    filas, total = usuarios_admin.listar(db, filtro)
    return esquemas_admin.PaginaUsuarios(
        items=[_vista(db, u) for u in filas], total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina
    )


@usuarios.get("/{usuario_id}")
def detalle(usuario_id: str, db: Db, _: Admin) -> esquemas_admin.UsuarioAdmin:
    return _vista(db, usuarios_admin.obtener(db, usuario_id))


@usuarios.post("/equipo", status_code=201)
def crear_equipo(
    datos: esquemas_admin.CuentaEquipo, db: Db, admin: Admin, tareas: BackgroundTasks
) -> esquemas_admin.UsuarioAdmin:
    return _vista(db, usuarios_admin.crear_equipo(db, admin, datos, tareas))


@usuarios.put("/{usuario_id}/rol")
def cambiar_rol(
    usuario_id: str, datos: esquemas_admin.CambioRol, db: Db, admin: Admin, tareas: BackgroundTasks
) -> esquemas_admin.UsuarioAdmin:
    return _vista(db, usuarios_admin.cambiar_rol(db, admin, usuario_id, datos.rol, tareas))


@usuarios.post("/{usuario_id}/suspension")
def suspender(
    usuario_id: str, datos: esquemas_admin.Suspension, db: Db, admin: Admin, tareas: BackgroundTasks
) -> esquemas_admin.UsuarioAdmin:
    return _vista(db, usuarios_admin.suspender(db, admin, usuario_id, datos.motivo, tareas))


@usuarios.delete("/{usuario_id}/suspension")
def reactivar(usuario_id: str, db: Db, admin: Admin) -> esquemas_admin.UsuarioAdmin:
    return _vista(db, usuarios_admin.reactivar(db, admin, usuario_id))


@usuarios.delete("/{usuario_id}/foto")
def quitar_foto(usuario_id: str, db: Db, admin: Admin, tareas: BackgroundTasks) -> esquemas_admin.UsuarioAdmin:
    usuario = usuarios_admin.obtener(db, usuario_id)
    perfil.quitar_foto_por_moderacion(db, admin, usuario, tareas)
    return _vista(db, usuario)


@usuarios.delete("/{usuario_id}", status_code=204)
def eliminar(usuario_id: str, db: Db, admin: Admin) -> None:
    usuarios_admin.eliminar(db, admin, usuario_id)
