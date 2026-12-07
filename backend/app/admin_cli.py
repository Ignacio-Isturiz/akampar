"""Alta y baja de administradores desde el servidor.

    python -m app.admin_cli crear correo@dominio.com "Nombre Apellido"
    python -m app.admin_cli quitar correo@dominio.com

Sirve para nombrar al primer administrador; después, un administrador puede cambiar roles desde el panel.
"""

import argparse
import getpass
import sys

from pydantic import TypeAdapter, ValidationError
from sqlalchemy.orm import Session

from app.core import security as seg
from app.core.database import motor
from app.identidad import auditoria, cuentas, esquemas, sesiones
from app.identidad.modelos import Usuario


class ErrorComando(Exception):
    pass


def _validar(tipo, valor: str, mensaje: str) -> str:
    try:
        return TypeAdapter(tipo).validate_python(valor)
    except ValidationError as error:
        raise ErrorComando(mensaje) from error


def _pedir_contrasena() -> str:
    primera = getpass.getpass("Contraseña nueva: ")
    if primera != getpass.getpass("Repítela: "):
        raise ErrorComando("Las contraseñas no coinciden.")
    reglas = "Usa 8 o más caracteres: mayúscula, minúscula, número y carácter especial."
    return _validar(esquemas.ContrasenaNueva, primera, reglas)


def crear(db: Session, direccion: str, nombre: str | None) -> str:
    direccion = _validar(esquemas.Correo, direccion, "El correo no es válido.")
    usuario = cuentas.buscar_por_correo(db, direccion)
    if not usuario:
        nombre = _validar(esquemas.Nombre, nombre or "", "Escribe el nombre (solo letras y espacios).")
        usuario = Usuario(correo=direccion, nombre=nombre, acepto_terminos_en=seg.ahora())
        db.add(usuario)
    # Una cuenta que ya tiene contraseña la conserva; las de Google/Apple necesitan una para el panel.
    if not usuario.hash_contrasena:
        usuario.hash_contrasena = seg.hash_contrasena(_pedir_contrasena())
    if not usuario.es_admin:
        usuario.rol = "admin"
        db.flush()
        # Sin autor: se hizo desde el servidor, no desde el panel.
        auditoria.anotar(db, None, "nombrar_admin_consola", usuario.id)
    db.commit()
    return f"{direccion} ya puede entrar al panel."


def quitar(db: Session, direccion: str) -> str:
    usuario = cuentas.buscar_por_correo(db, direccion.strip().lower())
    if not usuario or not usuario.es_admin:
        raise ErrorComando("Ese correo no es de un administrador.")
    usuario.rol = "usuario"
    sesiones.revocar_todas(db, usuario.id)
    auditoria.anotar(db, None, "quitar_admin_consola", usuario.id)
    db.commit()
    return f"{usuario.correo} ya no es administrador."


def principal(argumentos: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Administradores de Akampar")
    parser.add_argument("accion", choices=("crear", "quitar"))
    parser.add_argument("correo")
    parser.add_argument("nombre", nargs="?")
    datos = parser.parse_args(argumentos)
    with Session(motor()) as db:
        try:
            mensaje = crear(db, datos.correo, datos.nombre) if datos.accion == "crear" else quitar(db, datos.correo)
        except ErrorComando as error:
            print(error, file=sys.stderr)
            return 1
    print(mensaje)
    return 0


if __name__ == "__main__":
    sys.exit(principal())
