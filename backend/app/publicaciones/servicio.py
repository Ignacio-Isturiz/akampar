"""Casos de uso de publicaciones: publicar, leer, editar, cambiar su situación, borrar y reportar."""

import re
from uuid import uuid4

from fastapi import BackgroundTasks
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.catalogo.modelos import Atributo, Categoria
from app.core import almacenamiento, asistente, recorte
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.core.texto import plano
from app.identidad import avisos, limites, perfil
from app.identidad.modelos import Usuario
from app.mensajeria import vigencia
from app.mensajeria.modelos import Oferta
from app.publicaciones import actividad, busqueda, esquemas
from app.publicaciones.modelos import Actividad, Foto, Publicacion, Reporte, ValorPublicacion
from app.resenas import consultas as resenas
from app.ubicacion import servicio as ubicaciones
from app.ubicacion.cabecera import Desde
from app.ubicacion.esquemas import UbicacionExacta

# Mismo filtro que `frontend/src/lib/prohibido.ts`: aquí se aplica de verdad, allá solo avisa.
PROHIBIDO = re.compile(
    r"\b(armas? de fuego|pistolas?|revolver|revólver|rifles?|municion(?:es)?|munición|marihuana|cocaina|cocaína"
    r"|drogas?|falsificad[oa]s?|replicas? de marca|réplicas? de marca)\b",
    re.IGNORECASE,
)
CLAVE_FOTO = re.compile(r"^publicaciones/(?P<usuario>[0-9a-f-]{36})/[0-9a-f]{32}\.(?:jpg|png|webp)$")
_NUMERO = re.compile(r"\d+([.,]\d+)?")


def _invalido(mensaje: str, codigo: str) -> ErrorApi:
    return ErrorApi(422, mensaje, codigo)


def firmar_foto(db: Session, usuario: Usuario, datos: esquemas.FirmaFoto) -> esquemas.FotoFirmada:
    limites.consumir(db, (limites.FIRMA_FOTO, usuario.id))
    clave = f"publicaciones/{usuario.id}/{uuid4().hex}.{almacenamiento.TIPOS[datos.tipo]}"
    return esquemas.FotoFirmada(clave=clave, **almacenamiento.firmar_subida(clave, datos.tipo, datos.tamano))


def recortar_foto(db: Session, usuario: Usuario, clave: str) -> esquemas.Recorte:
    """Quita el fondo a una foto ya subida y guarda el WebP recortado junto a ella."""
    coincidencia = CLAVE_FOTO.match(clave)
    if not coincidencia or coincidencia["usuario"] != usuario.id:
        raise _invalido("Esa foto no es válida.", "foto_invalida")
    if not recorte.configurado():
        raise ErrorApi(503, "El recorte de fondo no está disponible por ahora.", "recorte")
    limites.consumir(db, (limites.RECORTAR, usuario.id))
    if not almacenamiento.existe(clave):
        raise _invalido("Una foto no se subió bien. Vuelve a intentarlo.", "foto_no_subida")
    nueva = f"publicaciones/{usuario.id}/{uuid4().hex}.{recorte.FORMATO}"
    almacenamiento.guardar(nueva, recorte.quitar_fondo(almacenamiento.leer(clave)), f"image/{recorte.FORMATO}")
    return esquemas.Recorte(clave=nueva)


def _catalogo_activo(db: Session) -> list[tuple[str, str, list[tuple[str, str]]]]:
    categorias = list(db.scalars(select(Categoria).where(Categoria.activa).order_by(Categoria.orden)))
    return [
        (c.slug, c.nombre, [(h.slug, h.nombre) for h in categorias if h.padre_id == c.id])
        for c in categorias
        if not c.padre_id
    ]


def autorrellenar(db: Session, usuario: Usuario, claves: list[str]) -> esquemas.Sugerencia:
    """Propone título, descripción y categoría con IA a partir de fotos ya subidas por la misma persona."""
    for clave in claves:
        coincidencia = CLAVE_FOTO.match(clave)
        if not coincidencia or coincidencia["usuario"] != usuario.id:
            raise _invalido("Una de las fotos no es válida.", "foto_invalida")
    if not asistente.configurado():
        raise ErrorApi(503, "El autorrelleno con IA no está disponible por ahora.", "asistente")
    claves = claves[: asistente.MAX_FOTOS]
    limites.consumir(db, (limites.AUTORRELLENAR, usuario.id))
    if not all(almacenamiento.existe(clave) for clave in claves):
        raise _invalido("Una foto no se subió bien. Vuelve a intentarlo.", "foto_no_subida")
    tipos = {extension: tipo for tipo, extension in almacenamiento.TIPOS.items()}
    fotos = [(almacenamiento.leer(clave), tipos[clave.rsplit(".", 1)[1]]) for clave in claves]
    sugerencia = asistente.proponer(fotos, _catalogo_activo(db))
    return esquemas.Sugerencia(
        titulo=sugerencia.titulo,
        descripcion=sugerencia.descripcion,
        categoria=sugerencia.categoria,
        subcategoria=sugerencia.subcategoria,
    )


# ------------------------------- Publicar -------------------------------


def categoria_elegida(db: Session, datos: esquemas.ConCategoria) -> tuple[Categoria, Categoria | None]:
    principal = db.scalar(
        select(Categoria).where(Categoria.slug == datos.categoria, Categoria.padre_id.is_(None), Categoria.activa)
    )
    if not principal:
        raise _invalido("Esa categoría no está disponible.", "categoria_invalida")
    hijas = list(db.scalars(select(Categoria).where(Categoria.padre_id == principal.id, Categoria.activa)))
    if not datos.subcategoria:
        if hijas:
            raise _invalido("Elige una subcategoría.", "categoria_invalida")
        return principal, None
    sub = next((h for h in hijas if h.slug == datos.subcategoria), None)
    if not sub:
        raise _invalido("Esa subcategoría no está disponible.", "categoria_invalida")
    return principal, sub


def _validar_valor(atributo: Atributo, valor: str) -> None:
    if PROHIBIDO.search(valor):
        raise _invalido("Este contenido no está permitido en Akampar.", "contenido_prohibido")
    opciones = ["Sí", "No"] if atributo.tipo == "si_no" else atributo.opciones
    if atributo.tipo in ("lista", "si_no") and valor not in opciones:
        raise _invalido(f"Elige una opción válida en «{atributo.nombre}».", "atributo_invalido")
    if atributo.tipo == "numero" and not _NUMERO.fullmatch(valor):
        raise _invalido(f"«{atributo.nombre}» debe ser un número.", "atributo_invalido")


def _atributos_validados(db: Session, categorias: list[Categoria], valores: dict[str, str]) -> dict[str, str]:
    """Los datos de la ficha, por nombre: así la publicación no cambia si el panel renombra un atributo."""
    # Primero los de la categoría principal y luego los de la subcategoría, como en la app.
    definidos = [
        atributo
        for categoria in categorias
        for atributo in db.scalars(
            select(Atributo).where(Atributo.categoria_id == categoria.id, Atributo.activo).order_by(Atributo.orden)
        )
    ]
    ficha: dict[str, str] = {}
    for atributo in definidos:
        valor = valores.get(atributo.id, "").strip()
        if valor:
            _validar_valor(atributo, valor)
            ficha[atributo.nombre] = _escritura_comun(db, atributo, valor)
        elif atributo.obligatorio:
            raise _invalido(f"Completa «{atributo.nombre}».", "atributo_faltante")
    return ficha


def _escritura_comun(db: Session, atributo: Atributo, valor: str) -> str:
    """«nike» se guarda como «Nike» si ya hay publicaciones con «Nike»: así el filtro de marca no se parte."""
    if atributo.tipo != "texto":
        return valor
    consulta = select(ValorPublicacion.valor).where(
        ValorPublicacion.clave == busqueda.clave_de(atributo), ValorPublicacion.normal == plano(valor)
    )
    return db.scalar(consulta.limit(1)) or valor


def _fotos_validas(db: Session, usuario: Usuario, claves: list[str]) -> None:
    if len(set(claves)) != len(claves):
        raise _invalido("Hay fotos repetidas.", "foto_invalida")
    for clave in claves:
        coincidencia = CLAVE_FOTO.match(clave)
        if not coincidencia or coincidencia["usuario"] != usuario.id:
            raise _invalido("Una de las fotos no es válida.", "foto_invalida")
    if db.scalar(select(func.count()).select_from(Foto).where(Foto.clave.in_(claves))):
        raise _invalido("Una de las fotos ya está en otra publicación.", "foto_invalida")
    if not all(almacenamiento.existe(clave) for clave in claves):
        raise _invalido("Una foto no se subió bien. Vuelve a intentarlo.", "foto_no_subida")


def _exigir_lugar_permitido(u: UbicacionExacta) -> None:
    """El barrio y el municipio son texto público que no pasa por revisión."""
    if any(PROHIBIDO.search(texto or "") for texto in (u.barrio, u.municipio, u.departamento)):
        raise _invalido("El nombre del lugar incluye contenido no permitido en Akampar.", "contenido_prohibido")


def _validar(db: Session, datos: esquemas.PublicacionNueva) -> tuple[Categoria, Categoria | None, dict[str, str]]:
    """Reglas comunes a publicar y editar: contenido permitido, precios coherentes, categoría y ficha."""
    if any(PROHIBIDO.search(texto) for texto in (datos.titulo, datos.descripcion)):
        raise _invalido("La publicación incluye contenido no permitido en Akampar.", "contenido_prohibido")
    if datos.ubicacion:
        _exigir_lugar_permitido(datos.ubicacion)
        ubicaciones.exigir_en_colombia(datos.ubicacion.lat, datos.ubicacion.lon)
    if datos.acepta_ofertas and datos.precio_minimo > datos.precio:
        raise _invalido("El precio mínimo no puede superar el precio de venta.", "precio_invalido")
    principal, sub = categoria_elegida(db, datos)
    ficha = _atributos_validados(db, [principal, *([sub] if sub else [])], datos.atributos)
    return principal, sub, ficha


def _aplicar(
    p: Publicacion, datos: esquemas.PublicacionNueva, principal: Categoria, sub: Categoria | None, ficha: dict
) -> None:
    p.categoria_id = principal.id
    p.subcategoria_id = sub.id if sub else None
    p.titulo = datos.titulo
    p.descripcion = datos.descripcion
    p.estado = datos.estado
    p.precio = datos.precio
    p.acepta_ofertas = datos.acepta_ofertas
    p.precio_minimo = datos.precio_minimo if datos.acepta_ofertas else 0
    p.color = datos.color
    p.atributos = ficha


def _agregar_fotos(db: Session, p: Publicacion, datos: esquemas.PublicacionNueva) -> None:
    db.add_all(Foto(publicacion_id=p.id, orden=n, clave=c) for n, c in enumerate(datos.fotos, start=1))
    if datos.recorte:  # orden 0: el producto recortado para las tarjetas; no es parte de la galería
        db.add(Foto(publicacion_id=p.id, orden=0, clave=datos.recorte))


def _confirmar_con_fotos(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:  # dos envíos a la vez con la misma foto
        db.rollback()
        raise _invalido("Una de las fotos ya se usó en otra publicación.", "foto_invalida") from None


def _exigir_celular(usuario: Usuario) -> None:
    """Google y Apple no entregan el celular: sin él no se publica ni se edita."""
    if not usuario.telefono:
        raise ErrorApi(403, "Agrega tu número de celular en Editar perfil.", "falta_celular")


def crear(db: Session, usuario: Usuario, datos: esquemas.PublicacionNueva, tareas: BackgroundTasks) -> Publicacion:
    """Queda en revisión: no se ve hasta que un administrador la apruebe."""
    _exigir_celular(usuario)
    if not datos.ubicacion:
        raise _invalido("Marca dónde está el artículo.", "falta_ubicacion")
    limites.consumir(db, (limites.PUBLICAR, usuario.id))
    principal, sub, ficha = _validar(db, datos)
    _fotos_validas(db, usuario, [*datos.fotos, *([datos.recorte] if datos.recorte else [])])
    publicacion = Publicacion(vendedor_id=usuario.id, ciudad=datos.ubicacion.municipio)
    _aplicar(publicacion, datos, principal, sub, ficha)
    db.add(publicacion)
    db.flush()
    ubicaciones.guardar(db, publicacion.id, datos.ubicacion)
    _agregar_fotos(db, publicacion, datos)
    actividad.anotar(db, usuario.id, "publicar", publicacion)
    publicacion.enviada_revision_en = ahora()
    _confirmar_con_fotos(db)
    avisos.publicacion_en_revision(db, tareas, usuario, publicacion.titulo)
    return publicacion


# --------------------------------- Leer ---------------------------------


def tono_de(slug: str) -> str:
    """Una de las dos bandas de color de la tarjeta; la misma categoría siempre usa la misma."""
    return "verde" if sum(map(ord, slug)) % 2 == 0 else "naranja"


def tarjetas(db: Session, filas: list[Publicacion]) -> list[esquemas.Tarjeta]:
    consulta = select(Foto.publicacion_id, Foto.orden, Foto.clave).where(
        Foto.publicacion_id.in_([p.id for p in filas]), Foto.orden <= 1
    )
    principales, recortes = {}, {}
    for publicacion_id, orden, clave in db.execute(consulta):
        (principales if orden == 1 else recortes)[publicacion_id] = clave
    consulta = select(Categoria.id, Categoria.slug).where(Categoria.id.in_({p.categoria_id for p in filas}))
    slugs = {categoria_id: slug for categoria_id, slug in db.execute(consulta)}
    reservadas = vigencia.reservadas(db, [p.id for p in filas])
    lugares = ubicaciones.de(db, [p.id for p in filas])
    return [
        esquemas.Tarjeta(
            id=p.id,
            titulo=p.titulo,
            precio=p.precio,
            estado=p.estado,
            ciudad=p.ciudad,
            barrio=ubicaciones.barrio(lugares.get(p.id)),
            zona=ubicaciones.zona_publica(lugares.get(p.id)),
            foto=almacenamiento.url_publica(principales[p.id]) if p.id in principales else None,
            recorte=almacenamiento.url_publica(recortes[p.id]) if p.id in recortes else None,
            tono=tono_de(slugs.get(p.categoria_id, "")),
            negociable=p.acepta_ofertas,
            reservada=p.id in reservadas,
            creada_en=p.creada_en,
        )
        for p in filas
    ]


def como_texto(texto: str) -> str:
    return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def listar(db: Session, f: esquemas.FiltroPublicaciones, desde: Desde = None) -> esquemas.PaginaPublicaciones:
    r = busqueda.buscar(db, f, desde)
    return esquemas.PaginaPublicaciones(
        items=tarjetas(db, r.filas),
        total=r.total,
        pagina=f.pagina,
        por_pagina=f.por_pagina,
        correccion=r.correccion,
        facetas=r.facetas,
    )


def _referencia(categoria: Categoria | None) -> esquemas.Referencia | None:
    return esquemas.Referencia(slug=categoria.slug, nombre=categoria.nombre) if categoria else None


def detalle(db: Session, publicacion_id: str) -> esquemas.Detalle:
    p = db.get(Publicacion, publicacion_id)
    vendedor = db.get(Usuario, p.vendedor_id) if p else None
    if not p or p.situacion != "activa" or vendedor.suspendido_en:
        raise ErrorApi(404, "Esta publicación ya no está disponible.", "no_existe")
    return detalle_de(db, p, vendedor)


def detalle_de(db: Session, p: Publicacion, vendedor: Usuario) -> esquemas.Detalle:
    """Sin comprobar si es visible: también sirve para devolverle a su dueño lo que acaba de enviar."""
    claves = db.scalars(select(Foto.clave).where(Foto.publicacion_id == p.id, Foto.orden >= 1).order_by(Foto.orden))
    fotos = [almacenamiento.url_publica(c) for c in claves]
    return esquemas.Detalle(
        **tarjetas(db, [p])[0].model_dump(),
        descripcion=p.descripcion,
        categoria=_referencia(db.get(Categoria, p.categoria_id)),
        subcategoria=_referencia(db.get(Categoria, p.subcategoria_id)) if p.subcategoria_id else None,
        fotos=fotos,
        ficha=[*p.atributos.items(), *([("Color", p.color)] if p.color else [])],
        vendedor=vendedor_de(vendedor).model_copy(update={"reputacion": resenas.reputacion(db, vendedor.id)}),
    )


def vendedor_de(usuario: Usuario) -> esquemas.Vendedor:
    return esquemas.Vendedor(id=usuario.id, nombre=usuario.nombre, ciudad=usuario.ciudad, foto=perfil.url_foto(usuario))


# ------------------------------ Las del usuario ------------------------------


# Lo que el equipo bloqueó: el dueño solo puede borrarlo.
_SANCIONADAS = {
    "oculta": "El equipo de Akampar ocultó esta publicación.",
    "rechazada": "El equipo de Akampar rechazó esta publicación.",
}


def _exigir_sin_sancion(p: Publicacion) -> None:
    if p.situacion in _SANCIONADAS:
        raise ErrorApi(403, _SANCIONADAS[p.situacion], p.situacion)


def mias(db: Session, usuario: Usuario) -> list[esquemas.Mia]:
    filas = list(
        db.scalars(
            select(Publicacion).where(Publicacion.vendedor_id == usuario.id).order_by(Publicacion.creada_en.desc())
        )
    )
    return [
        esquemas.Mia(
            **t.model_dump(),
            situacion=p.situacion,
            precio_minimo=p.precio_minimo,
            motivo_ocultacion=p.motivo_ocultacion if p.situacion in _SANCIONADAS else None,
        )
        for t, p in zip(tarjetas(db, filas), filas, strict=True)
    ]


def _propia(db: Session, usuario: Usuario, publicacion_id: str, bloquear: bool = False) -> Publicacion:
    # Con `bloquear` se relee la fila y se retiene hasta guardar: una aprobación, un rechazo u otra
    # petición del vendedor no pueden colarse entre la comprobación y el cambio.
    p = db.get(Publicacion, publicacion_id, with_for_update=True if bloquear else None, populate_existing=bloquear)
    if not p or p.vendedor_id != usuario.id:
        raise ErrorApi(404, "No encontramos esa publicación.", "no_existe")
    return p


_ACCION = {"activa": "reactivar", "pausada": "pausar", "vendida": "marcar_vendida"}


def cambiar_situacion(db: Session, usuario: Usuario, publicacion_id: str, situacion: str) -> None:
    p = _propia(db, usuario, publicacion_id, bloquear=True)
    _exigir_sin_sancion(p)
    if p.situacion == "revision":
        raise ErrorApi(409, "Esta publicación está en revisión.", "en_revision")
    if p.situacion != situacion:
        p.situacion = situacion
        if situacion != "activa":
            vigencia.anular(db, "La publicación ya no está disponible.", Oferta.publicacion_id == p.id)
        actividad.anotar(db, usuario.id, _ACCION[situacion], p)
        db.commit()


def _editable(db: Session, usuario: Usuario, publicacion_id: str, bloquear: bool = False) -> Publicacion:
    p = _propia(db, usuario, publicacion_id, bloquear)
    _exigir_sin_sancion(p)
    if p.situacion == "vendida":
        raise ErrorApi(409, "Las publicaciones vendidas no se pueden editar.", "no_editable")
    return p


def editable(db: Session, usuario: Usuario, publicacion_id: str) -> esquemas.Editable:
    """La publicación lista para el flujo de edición: atributos por id del catálogo, como al publicar."""
    p = _editable(db, usuario, publicacion_id)
    fotos = list(db.scalars(select(Foto).where(Foto.publicacion_id == p.id).order_by(Foto.orden)))
    categorias = [c for c in (p.categoria_id, p.subcategoria_id) if c]
    ids = dict(db.execute(select(Atributo.nombre, Atributo.id).where(Atributo.categoria_id.in_(categorias))).all())
    return esquemas.Editable(
        id=p.id,
        situacion=p.situacion,
        titulo=p.titulo,
        descripcion=p.descripcion,
        estado=p.estado,
        categoria=db.get(Categoria, p.categoria_id).slug,
        subcategoria=db.get(Categoria, p.subcategoria_id).slug if p.subcategoria_id else None,
        atributos={ids[nombre]: valor for nombre, valor in p.atributos.items() if nombre in ids},
        precio=p.precio,
        acepta_ofertas=p.acepta_ofertas,
        precio_minimo=p.precio_minimo,
        color=p.color,
        ciudad=p.ciudad,
        ubicacion=ubicaciones.exacta(ubicaciones.de(db, [p.id]).get(p.id)),
        fotos=[esquemas.FotoEditable(clave=f.clave, url=almacenamiento.url_publica(f.clave)) for f in fotos if f.orden],
        recorte=next((f.clave for f in fotos if f.orden == 0), None),
    )


def _contenido(db: Session, p: Publicacion) -> tuple:
    """Lo que un administrador aprueba: textos, categoría, datos escritos a mano y fotos."""
    categorias = [c for c in (p.categoria_id, p.subcategoria_id) if c]
    consulta = select(Atributo.nombre).where(Atributo.categoria_id.in_(categorias), Atributo.tipo == "texto")
    libres = set(db.scalars(consulta))
    fotos = db.execute(select(Foto.orden, Foto.clave).where(Foto.publicacion_id == p.id).order_by(Foto.orden))
    return (
        p.titulo,
        p.descripcion,
        categorias,
        {nombre: valor for nombre, valor in p.atributos.items() if nombre in libres},
        [tuple(fila) for fila in fotos],
    )


def _volver_a_revision(p: Publicacion) -> None:
    p.pausar_al_aprobar = p.situacion == "pausada"
    p.situacion = "revision"
    p.enviada_revision_en = ahora()


def editar(
    db: Session, usuario: Usuario, publicacion_id: str, datos: esquemas.PublicacionNueva, tareas: BackgroundTasks
) -> str:
    """Cambia todo lo de la publicación, fotos incluidas, con las mismas reglas que al publicar.

    Si cambia el contenido vuelve a revisión; precio, ubicación, estado y color se guardan directo.
    Las fotos que salen se borran del almacenamiento. Devuelve la situación en que queda.
    """
    _exigir_celular(usuario)
    _editable(db, usuario, publicacion_id)  # antes de gastar el límite
    limites.consumir(db, (limites.EDITAR, usuario.id))  # confirma la transacción: el bloqueo va después
    p = _editable(db, usuario, publicacion_id, bloquear=True)
    if vigencia.reservadas(db, [p.id]):
        raise ErrorApi(409, "Tiene un acuerdo en curso: cancélalo en el chat para editarla.", "reservada")
    principal, sub, ficha = _validar(db, datos)
    anteriores = list(db.scalars(select(Foto).where(Foto.publicacion_id == p.id)))
    propias = {f.clave for f in anteriores}
    pedidas = [*datos.fotos, *([datos.recorte] if datos.recorte else [])]
    if len(set(pedidas)) != len(pedidas):
        raise _invalido("Hay fotos repetidas.", "foto_invalida")
    _fotos_validas(db, usuario, [c for c in pedidas if c not in propias])
    antes = _contenido(db, p)
    _aplicar(p, datos, principal, sub, ficha)
    if datos.ubicacion:
        _mover(db, p, datos.ubicacion)
    for foto in anteriores:
        db.delete(foto)
    db.flush()
    _agregar_fotos(db, p, datos)
    actividad.anotar(db, usuario.id, "editar", p)
    p.actualizada_en = ahora()  # también si solo cambiaron las fotos: invalida lo que se esté revisando
    db.flush()
    a_revision = p.situacion != "revision" and _contenido(db, p) != antes
    if a_revision:
        _volver_a_revision(p)
    _confirmar_con_fotos(db)
    if a_revision:
        avisos.publicacion_en_revision(db, tareas, usuario, p.titulo)
        db.commit()
    almacenamiento.borrar(sorted(propias - set(pedidas)))
    return p.situacion


def _mover(db: Session, p: Publicacion, ubicacion: UbicacionExacta) -> None:
    p.ciudad = ubicacion.municipio
    ubicaciones.guardar(db, p.id, ubicacion)


def mover_todas(db: Session, usuario: Usuario, ubicacion: UbicacionExacta) -> None:
    """Pone el mismo lugar en todas las publicaciones propias que siguen en venta."""
    _exigir_lugar_permitido(ubicacion)
    ubicaciones.exigir_en_colombia(ubicacion.lat, ubicacion.lon)
    limites.consumir(db, (limites.EDITAR, usuario.id))
    consulta = select(Publicacion).where(
        Publicacion.vendedor_id == usuario.id, Publicacion.situacion.in_(("activa", "pausada", "revision"))
    )
    for p in db.scalars(consulta):
        _mover(db, p, ubicacion)
    db.commit()


def eliminar(db: Session, usuario: Usuario, publicacion_id: str) -> None:
    p = _propia(db, usuario, publicacion_id)
    claves = list(db.scalars(select(Foto.clave).where(Foto.publicacion_id == p.id)))
    actividad.anotar(db, usuario.id, "eliminar", p)
    db.delete(p)
    db.commit()
    almacenamiento.borrar(claves)


def guardar_reporte(db: Session, reporte: Reporte, tareas: BackgroundTasks, que: str) -> None:
    """Guarda el reporte (si no lo había hecho ya esta persona) y avisa por correo a los administradores."""
    reporte.detalle = reporte.detalle or None
    db.add(reporte)
    try:
        db.commit()
    except IntegrityError:  # el mismo reporte llegó dos veces a la vez: ya quedó guardado y avisado
        db.rollback()
        return
    avisos.nuevo_reporte(db, tareas, que, reporte.motivo, reporte.detalle)
    db.commit()


def reportar(
    db: Session, usuario: Usuario, publicacion_id: str, datos: esquemas.NuevoReporte, tareas: BackgroundTasks
) -> None:
    p = db.get(Publicacion, publicacion_id)
    if not p or p.situacion not in ("activa", "pausada"):
        raise ErrorApi(404, "Esta publicación ya no está disponible.", "no_existe")
    if p.vendedor_id == usuario.id:
        raise _invalido("No puedes reportar tu propia publicación.", "reporte_propio")
    limites.consumir(db, (limites.REPORTAR, usuario.id))
    ya = db.scalar(select(Reporte.id).where(Reporte.publicacion_id == p.id, Reporte.usuario_id == usuario.id))
    if not ya:
        vendedor = db.get(Usuario, p.vendedor_id)
        reporte = Reporte(publicacion_id=p.id, usuario_id=usuario.id, motivo=datos.motivo, detalle=datos.detalle)
        guardar_reporte(db, reporte, tareas, f"la publicación «{p.titulo}» de {vendedor.nombre}")


def item_de(a: Actividad, usuario: str | None = None) -> esquemas.ItemActividad:
    return esquemas.ItemActividad(
        id=a.id, accion=a.accion, objeto_id=a.publicacion_id, titulo=a.titulo, creada_en=a.creada_en, usuario=usuario
    )


def actividad_de(db: Session, usuario: Usuario, pagina: int, por_pagina: int) -> esquemas.PaginaActividad:
    donde = Actividad.usuario_id == usuario.id
    total = db.scalar(select(func.count()).select_from(Actividad).where(donde))
    filas = db.scalars(
        select(Actividad)
        .where(donde)
        .order_by(Actividad.creada_en.desc(), Actividad.id.desc())
        .offset((pagina - 1) * por_pagina)
        .limit(por_pagina)
    )
    items = [item_de(f) for f in filas]
    return esquemas.PaginaActividad(items=items, total=total, pagina=pagina, por_pagina=por_pagina)
