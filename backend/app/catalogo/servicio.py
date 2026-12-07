"""Casos de uso del catálogo. Cada cambio queda en la auditoría."""

import re
import unicodedata
from collections import defaultdict

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.catalogo import esquemas
from app.catalogo.modelos import Atributo, Categoria
from app.core.errors import ErrorApi
from app.identidad import auditoria
from app.identidad.modelos import Usuario
from app.publicaciones.modelos import Publicacion


def a_slug(texto: str) -> str:
    plano = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plano).strip("-")


def _obtener(db: Session, modelo: type, objeto_id: str):
    objeto = db.get(modelo, objeto_id)
    if not objeto:
        raise ErrorApi(404, "Ese elemento del catálogo no existe.", "no_existe")
    return objeto


def _nombre_libre(db: Session, modelo: type, nombre: str, propio_id: str | None, ambito) -> None:
    """El nombre no se repite entre hermanos, sin distinguir mayúsculas ni tildes."""
    buscado = a_slug(nombre)
    if not buscado:
        raise ErrorApi(422, "El nombre necesita letras o números.", "nombre_invalido")
    for fila in db.scalars(select(modelo).where(ambito)):
        if fila.id != propio_id and a_slug(fila.nombre) == buscado:
            raise ErrorApi(409, "Ya existe uno con ese nombre.", "nombre_repetido")


def _hermanas(padre_id: str | None):
    return Categoria.padre_id == padre_id if padre_id else Categoria.padre_id.is_(None)


def _numerar(db: Session, modelo: type, ambito, elemento=None, posicion: int | None = None) -> None:
    """Deja a los hermanos en 1, 2, 3… sin huecos ni repetidos.

    `elemento` pasa a ocupar `posicion` y los demás se corren; sin posición queda al final.
    """
    consulta = select(modelo).where(ambito).order_by(modelo.orden, modelo.nombre)
    filas = [fila for fila in db.scalars(consulta) if fila is not elemento]
    if elemento:
        filas.insert(len(filas) if posicion is None else posicion - 1, elemento)
    for numero, fila in enumerate(filas, start=1):
        fila.orden = numero


def _libre(base: str, ocupado) -> str:
    """Primer valor sin usar: base, base-2, base-3…"""
    valor, numero = base, 1
    while ocupado(valor):
        numero += 1
        valor = f"{base}-{numero}"
    return valor


def crear_categoria(db: Session, admin: Usuario, datos: esquemas.CategoriaNueva) -> None:
    padre = _obtener(db, Categoria, datos.padre_id) if datos.padre_id else None
    if padre and padre.padre_id:
        raise ErrorApi(422, "Solo hay dos niveles: categoría y subcategoría.", "demasiados_niveles")
    _nombre_libre(db, Categoria, datos.nombre, None, _hermanas(datos.padre_id))
    base = f"{padre.slug}-{a_slug(datos.nombre)}" if padre else a_slug(datos.nombre)
    slug = _libre(base, lambda v: db.scalar(select(Categoria.id).where(Categoria.slug == v)))
    categoria = Categoria(padre_id=datos.padre_id, nombre=datos.nombre, slug=slug)
    db.add(categoria)
    db.flush()
    _numerar(db, Categoria, _hermanas(datos.padre_id), categoria, datos.orden)
    auditoria.anotar(db, admin.id, "crear_categoria", categoria.id)
    db.commit()


def editar_categoria(db: Session, admin: Usuario, categoria_id: str, datos: esquemas.CategoriaEdicion) -> None:
    categoria = _obtener(db, Categoria, categoria_id)
    _nombre_libre(db, Categoria, datos.nombre, categoria.id, _hermanas(categoria.padre_id))
    categoria.nombre, categoria.activa = datos.nombre, datos.activa
    _numerar(db, Categoria, _hermanas(categoria.padre_id), categoria, datos.orden or categoria.orden)
    auditoria.anotar(db, admin.id, "editar_categoria", categoria.id)
    db.commit()


def eliminar_categoria(db: Session, admin: Usuario, categoria_id: str) -> None:
    """Borra también sus subcategorías y los atributos de todas. No se puede deshacer."""
    categoria = _obtener(db, Categoria, categoria_id)
    padre_id, nombre = categoria.padre_id, categoria.nombre
    hijas = list(db.scalars(select(Categoria.id).where(Categoria.padre_id == categoria.id)))
    familia = [categoria.id, *hijas]
    en_uso = (
        select(func.count())
        .select_from(Publicacion)
        .where(or_(Publicacion.categoria_id.in_(familia), Publicacion.subcategoria_id.in_(familia)))
    )
    if db.scalar(en_uso):
        raise ErrorApi(
            409, "Hay publicaciones en esta categoría. Desactívala en lugar de borrarla.", "categoria_en_uso"
        )
    # De las hojas a la raíz, para no romper las claves foráneas.
    db.execute(delete(Atributo).where(Atributo.categoria_id.in_(familia)))
    db.execute(delete(Categoria).where(Categoria.id.in_(hijas)))
    db.execute(delete(Categoria).where(Categoria.id == categoria.id))
    _numerar(db, Categoria, _hermanas(padre_id))
    auditoria.anotar(db, admin.id, "eliminar_categoria", categoria_id, nombre)
    db.commit()


def _validar_atributo(
    db: Session, categoria_id: str, datos: esquemas.AtributoEdicion, propio_id: str | None = None
) -> None:
    if datos.tipo == "lista" and len(datos.opciones) < 2:
        raise ErrorApi(422, "Una lista necesita al menos dos opciones.", "faltan_opciones")
    categoria = _obtener(db, Categoria, categoria_id)
    # Se heredan: el nombre tampoco puede chocar con la categoría principal ni con sus subcategorías.
    hijas = select(Categoria.id).where(Categoria.padre_id == categoria.id)
    familia = [i for i in (categoria.id, categoria.padre_id, *db.scalars(hijas)) if i]
    _nombre_libre(db, Atributo, datos.nombre, propio_id, Atributo.categoria_id.in_(familia))


def _valores(datos: esquemas.AtributoEdicion) -> dict:
    # El orden no se copia tal cual: lo asigna _numerar para que nunca se repita.
    valores = datos.model_dump(exclude={"orden"})
    if datos.tipo != "lista":
        valores["opciones"] = []
    return valores


def crear_atributo(db: Session, admin: Usuario, categoria_id: str, datos: esquemas.AtributoEdicion) -> None:
    _validar_atributo(db, categoria_id, datos)
    usadas = set(db.scalars(select(Atributo.clave).where(Atributo.categoria_id == categoria_id)))
    atributo = Atributo(
        categoria_id=categoria_id, clave=_libre(a_slug(datos.nombre), usadas.__contains__), **_valores(datos)
    )
    db.add(atributo)
    db.flush()
    _numerar(db, Atributo, Atributo.categoria_id == categoria_id, atributo, datos.orden)
    auditoria.anotar(db, admin.id, "crear_atributo", atributo.id)
    db.commit()


def editar_atributo(db: Session, admin: Usuario, atributo_id: str, datos: esquemas.AtributoEdicion) -> None:
    atributo = _obtener(db, Atributo, atributo_id)
    _validar_atributo(db, atributo.categoria_id, datos, atributo.id)
    for campo, valor in _valores(datos).items():
        setattr(atributo, campo, valor)
    hermanos = Atributo.categoria_id == atributo.categoria_id
    _numerar(db, Atributo, hermanos, atributo, datos.orden or atributo.orden)
    auditoria.anotar(db, admin.id, "editar_atributo", atributo.id)
    db.commit()


def eliminar_atributo(db: Session, admin: Usuario, atributo_id: str) -> None:
    atributo = _obtener(db, Atributo, atributo_id)
    categoria_id, nombre = atributo.categoria_id, atributo.nombre
    db.delete(atributo)
    db.flush()
    _numerar(db, Atributo, Atributo.categoria_id == categoria_id)
    auditoria.anotar(db, admin.id, "eliminar_atributo", atributo_id, nombre)
    db.commit()


def _vista_atributo(a: Atributo) -> esquemas.AtributoVista:
    return esquemas.AtributoVista(**{campo: getattr(a, campo) for campo in esquemas.AtributoVista.model_fields})


def _datos_categoria(c: Categoria, atributos: dict[str, list]) -> dict:
    campos = ("id", "nombre", "slug", "orden", "activa", "creada_en")
    return {campo: getattr(c, campo) for campo in campos} | {"atributos": atributos[c.id]}


def arbol(db: Session, solo_activos: bool) -> list[esquemas.CategoriaVista]:
    """Dos consultas para todo el árbol. Una categoría inactiva oculta también sus hijas."""
    atributos = select(Atributo).order_by(Atributo.orden, Atributo.nombre)
    categorias = select(Categoria).order_by(Categoria.orden, Categoria.nombre)
    if solo_activos:
        atributos = atributos.where(Atributo.activo)
        categorias = categorias.where(Categoria.activa)
    por_categoria: dict[str, list] = defaultdict(list)
    for a in db.scalars(atributos):
        por_categoria[a.categoria_id].append(_vista_atributo(a))
    filas = list(db.scalars(categorias))
    hijas: dict[str, list] = defaultdict(list)
    for c in filas:
        if c.padre_id:
            hijas[c.padre_id].append(esquemas.SubcategoriaVista(**_datos_categoria(c, por_categoria)))
    return [
        esquemas.CategoriaVista(**_datos_categoria(c, por_categoria), subcategorias=hijas[c.id])
        for c in filas
        if not c.padre_id
    ]
