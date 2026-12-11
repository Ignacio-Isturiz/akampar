"""Lo que el equipo hace sobre publicaciones ajenas: ver, editar, eliminar y resolver reportes.

Cada acción queda en la auditoría. Las fotos borradas se quitan del almacenamiento después de confirmar.
"""

from datetime import timedelta, timezone

from fastapi import BackgroundTasks
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session, aliased

from app.catalogo.modelos import Atributo, Categoria
from app.core import almacenamiento
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import auditoria, avisos, usuarios_admin
from app.identidad.modelos import Usuario
from app.mensajeria.modelos import Mensaje, Oferta
from app.notificaciones.servicio import notificar
from app.publicaciones import esquemas, servicio
from app.publicaciones.modelos import Foto, Publicacion, Reporte
from app.resenas.modelos import Resena
from app.ubicacion.modelos import Encuentro

RUTA_PERFIL = "/perfil"


def publicacion(db: Session, publicacion_id: str) -> Publicacion:
    p = db.get(Publicacion, publicacion_id)
    if not p:
        raise ErrorApi(404, "No encontramos esa publicación.", "no_existe")
    return p


def _referencia(db: Session, categoria_id: str | None) -> esquemas.Referencia | None:
    c = db.get(Categoria, categoria_id) if categoria_id else None
    return esquemas.Referencia(slug=c.slug, nombre=c.nombre) if c else None


def _galeria(db: Session, publicacion_id: str) -> list[Foto]:
    consulta = select(Foto).where(Foto.publicacion_id == publicacion_id, Foto.orden >= 1).order_by(Foto.orden)
    return list(db.scalars(consulta))


def detalle(db: Session, publicacion_id: str) -> esquemas.DetallePanel:
    """A diferencia del detalle público, incluye las ocultas, pausadas y vendidas."""
    p = publicacion(db, publicacion_id)
    vendedor = db.get(Usuario, p.vendedor_id)
    return esquemas.DetallePanel(
        id=p.id,
        titulo=p.titulo,
        descripcion=p.descripcion,
        estado=p.estado,
        precio=p.precio,
        situacion=p.situacion,
        categoria=_referencia(db, p.categoria_id),
        subcategoria=_referencia(db, p.subcategoria_id),
        fotos=[esquemas.FotoPanel(id=f.id, url=almacenamiento.url_publica(f.clave)) for f in _galeria(db, p.id)],
        vendedor=servicio.vendedor_de(vendedor),
    )


def _cambiar_categoria(db: Session, p: Publicacion, datos: esquemas.EdicionPanel) -> None:
    principal, sub = servicio.categoria_elegida(db, datos)
    # La ficha conserva solo los datos que también existen en la categoría nueva.
    ids = [principal.id, *([sub.id] if sub else [])]
    nombres = set(db.scalars(select(Atributo.nombre).where(Atributo.categoria_id.in_(ids), Atributo.activo)))
    p.categoria_id, p.subcategoria_id = principal.id, sub.id if sub else None
    p.atributos = {nombre: valor for nombre, valor in p.atributos.items() if nombre in nombres}


def _quitar_fotos(db: Session, p: Publicacion, ids: list[str]) -> list[str]:
    galeria = _galeria(db, p.id)
    quitar = [f for f in galeria if f.id in set(ids)]
    if len(quitar) != len(set(ids)):
        raise ErrorApi(422, "Una de las fotos no es de esta publicación.", "foto_invalida")
    if len(quitar) == len(galeria):
        raise ErrorApi(422, "La publicación debe conservar al menos una foto.", "sin_fotos")
    for foto in quitar:
        db.delete(foto)
    db.flush()
    # Se renumeran de menor a mayor: cada foto baja a un puesto que ya quedó libre.
    for orden, foto in enumerate((f for f in galeria if f not in quitar), start=1):
        if foto.orden != orden:
            foto.orden = orden
            db.flush()
    # El recorte de las tarjetas pudo salir de una foto retirada: se quita y se usa la principal.
    recorte = db.scalar(select(Foto).where(Foto.publicacion_id == p.id, Foto.orden == 0))
    if recorte:
        db.delete(recorte)
        quitar.append(recorte)
    return [f.clave for f in quitar]


def editar(
    db: Session, admin: Usuario, publicacion_id: str, datos: esquemas.EdicionPanel, tareas: BackgroundTasks
) -> None:
    p = publicacion(db, publicacion_id)
    for campo in ("titulo", "descripcion", "estado", "precio"):
        if (valor := getattr(datos, campo)) is not None:
            setattr(p, campo, valor)
    p.precio_minimo = min(p.precio_minimo, p.precio)
    if datos.categoria:
        _cambiar_categoria(db, p, datos)
    claves = _quitar_fotos(db, p, datos.quitar_fotos) if datos.quitar_fotos else []
    auditoria.anotar(db, admin.id, "editar_publicacion", p.id)
    texto = f"El equipo de Akampar hizo cambios en «{p.titulo}» para que cumpla las normas."
    notificar(db, tareas, p.vendedor_id, "moderacion", "Editamos tu publicación", texto, RUTA_PERFIL)
    db.commit()
    almacenamiento.borrar(claves)


def eliminar(db: Session, admin: Usuario, publicacion_id: str, tareas: BackgroundTasks) -> None:
    """Borra la publicación, sus fotos y sus reportes. No se puede deshacer."""
    p = publicacion(db, publicacion_id)
    claves = list(db.scalars(select(Foto.clave).where(Foto.publicacion_id == p.id)))
    auditoria.anotar(db, admin.id, "eliminar_publicacion", p.id, p.titulo)
    texto = f"El equipo de Akampar eliminó «{p.titulo}» por incumplir las normas."
    notificar(db, tareas, p.vendedor_id, "moderacion", "Eliminamos tu publicación", texto)
    db.delete(p)
    db.commit()
    almacenamiento.borrar(claves)


# --------------------------------- Reportes ---------------------------------


def _tipo(reporte: Reporte) -> str:
    if reporte.publicacion_id:
        return "publicacion"
    return "resena" if reporte.resena_id else "usuario"


def _resena_reportada(resena: Resena | None, calificado: str | None) -> esquemas.ResenaReportada | None:
    if not resena:
        return None
    return esquemas.ResenaReportada(
        estrellas=resena.medios / 2, texto=resena.texto, calificado=calificado, oculta=bool(resena.oculta_en)
    )


def listar_reportes(db: Session, filtro: esquemas.FiltroReportes) -> esquemas.PaginaReportes:
    condiciones = []
    if filtro.estado == "pendientes":
        condiciones.append(Reporte.resuelto_en.is_(None))
    if filtro.estado == "resueltos":
        condiciones.append(Reporte.resuelto_en.is_not(None))
    total = db.scalar(select(func.count()).select_from(Reporte).where(*condiciones))
    reportante, afectado, calificado = aliased(Usuario), aliased(Usuario), aliased(Usuario)
    # El afectado es el dueño de la publicación, la persona reportada o quien escribió la reseña.
    afectado_id = func.coalesce(Publicacion.vendedor_id, Reporte.reportado_id, Resena.autor_id)
    filas = db.execute(
        select(Reporte, Publicacion, reportante, afectado, Resena, calificado.nombre)
        .join(Publicacion, Publicacion.id == Reporte.publicacion_id, isouter=True)
        .join(Resena, Resena.id == Reporte.resena_id, isouter=True)
        .join(calificado, calificado.id == Resena.calificado_id, isouter=True)
        .join(afectado, afectado.id == afectado_id)
        .join(reportante, reportante.id == Reporte.usuario_id, isouter=True)
        .where(*condiciones)
        .order_by(Reporte.creado_en.desc(), Reporte.id)
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    )
    items = [
        esquemas.ReportePanel(
            id=r.id,
            tipo=_tipo(r),
            resena=_resena_reportada(resena, sobre),
            motivo=r.motivo,
            detalle=r.detalle,
            creado_en=r.creado_en,
            resuelto_en=r.resuelto_en,
            resolucion=r.resolucion,
            publicacion=esquemas.PublicacionReportada(id=p.id, titulo=p.titulo, situacion=p.situacion) if p else None,
            con_conversacion=bool(r.conversacion_id),
            reportante=esquemas.Persona(id=quien.id, nombre=quien.nombre) if quien else None,
            vendedor=esquemas.Persona(id=v.id, nombre=v.nombre),
        )
        for r, p, quien, v, resena, sobre in filas
    ]
    return esquemas.PaginaReportes(items=items, total=total, pagina=filtro.pagina, por_pagina=filtro.por_pagina)


COLOMBIA = timezone(timedelta(hours=-5))


def _encuentros_propuestos(db: Session, conversacion_id: str) -> list[esquemas.MensajeReportado]:
    """Los lugares propuestos, para revisar reportes como «me pidió ir a un lugar inseguro»."""
    consulta = (
        select(Encuentro, Usuario.nombre)
        .join(Usuario, Usuario.id == Encuentro.autor_id)
        .where(Encuentro.conversacion_id == conversacion_id)
    )
    return [
        esquemas.MensajeReportado(
            autor=autor,
            texto=f"Propuso encontrarse en «{e.nombre}» ({e.lat:.5f}, {e.lon:.5f}) "
            f"el {e.cuando.astimezone(COLOMBIA):%d/%m %H:%M}",
            creado_en=e.creado_en,
        )
        for e, autor in db.execute(consulta).all()
    ]


def conversacion_reportada(db: Session, admin: Usuario, reporte_id: str) -> list[esquemas.MensajeReportado]:
    """El chat de un reporte. Es contenido privado: cada lectura queda en la auditoría."""
    reporte = db.get(Reporte, reporte_id)
    if not reporte or not reporte.conversacion_id:
        raise ErrorApi(404, "Ese reporte no tiene una conversación.", "no_existe")
    consulta = (
        select(Mensaje, Oferta, Usuario.nombre)
        .join(Oferta, Oferta.id == Mensaje.oferta_id, isouter=True)
        .join(Usuario, Usuario.id == Mensaje.autor_id, isouter=True)
        .where(Mensaje.conversacion_id == reporte.conversacion_id)
        .order_by(Mensaje.id.desc())
        .limit(200)
    )
    mensajes = [
        esquemas.MensajeReportado(
            autor=None if m.tipo == "sistema" else autor,
            texto=f"Oferta de ${o.monto:,} ({o.estado})".replace(",", ".") if o else m.texto,
            creado_en=m.creado_en,
        )
        for m, o, autor in reversed(db.execute(consulta).all())
    ]
    mensajes = sorted(mensajes + _encuentros_propuestos(db, reporte.conversacion_id), key=lambda m: m.creado_en)
    auditoria.anotar(db, admin.id, "ver_conversacion", reporte.id)
    db.commit()
    return mensajes


def ocultar(
    db: Session, admin: Usuario, p: Publicacion, motivo: str, tareas: BackgroundTasks, avisar: bool = True
) -> None:
    """Deja de mostrarse y el dueño no puede revertirlo. Se le muestra el motivo; si `avisar`, también por correo."""
    # Lo rechazado ya no se ve y el rechazo es definitivo: ocultarlo permitiría «volver a mostrarlo».
    if p.situacion == "rechazada" or (p.situacion == "oculta" and p.motivo_ocultacion == motivo):
        return
    p.situacion = "oculta"
    p.motivo_ocultacion = motivo
    auditoria.anotar(db, admin.id, "ocultar_publicacion", p.id)
    if avisar:
        texto = f"Ya nadie ve «{p.titulo}». Motivo: {motivo}"
        notificar(db, tareas, p.vendedor_id, "moderacion", "Ocultamos tu publicación", texto, RUTA_PERFIL)
        vendedor = db.get(Usuario, p.vendedor_id)
        avisos.publicacion_oculta(db, tareas, vendedor.correo, p.titulo, motivo)


def mostrar(db: Session, admin: Usuario, p: Publicacion, tareas: BackgroundTasks) -> None:
    if p.situacion != "oculta":
        return
    # Si se ocultó mientras esperaba revisión, vuelve a la cola: nada se ve sin aprobarlo.
    sin_revisar = not p.aprobada_en or bool(p.enviada_revision_en and p.enviada_revision_en > p.aprobada_en)
    p.situacion = "revision" if sin_revisar else "activa"
    p.motivo_ocultacion = None
    auditoria.anotar(db, admin.id, "mostrar_publicacion", p.id)
    if sin_revisar:
        texto = f"Quitamos la ocultación de «{p.titulo}»; falta revisarla antes de publicarla."
        notificar(db, tareas, p.vendedor_id, "moderacion", "Tu publicación está en revisión", texto, RUTA_PERFIL)
    else:
        texto = f"«{p.titulo}» vuelve a estar publicada."
        destino = f"/publicacion/{p.id}"
        notificar(db, tareas, p.vendedor_id, "aprobada", "Tu publicación vuelve a verse", texto, destino)


_RESULTADO = {"descartar": "descartado", "ocultar": "oculta", "suspender": "suspendido"}


def _avisar_reportantes(db: Session, tareas: BackgroundTasks, usuarios: set[str], accion: str) -> None:
    """A quien reportó se le cuenta que se revisó, sin detalles sobre la otra persona."""
    resultado = "Tomamos medidas según nuestras normas."
    if accion == "descartar":
        resultado = "No encontramos un incumplimiento de las normas."
    texto = f"{resultado} Gracias por ayudar a cuidar Akampar."
    for usuario_id in usuarios:
        notificar(db, tareas, usuario_id, "reporte", "Revisamos tu reporte", texto)


def _validar(reporte: Reporte | None, datos: esquemas.Resolucion) -> Reporte:
    if not reporte:
        raise ErrorApi(404, "No encontramos ese reporte.", "no_existe")
    if reporte.resuelto_en:
        raise ErrorApi(409, "Este reporte ya se resolvió.", "ya_resuelto")
    if datos.accion == "ocultar" and reporte.reportado_id:
        raise ErrorApi(
            422, "A un usuario se le suspende la cuenta; ocultar es para publicaciones y reseñas.", "accion_invalida"
        )
    if datos.accion != "descartar" and not datos.motivo:
        quien = "la suspensión" if datos.accion == "suspender" else "por qué se oculta"
        raise ErrorApi(422, f"Escribe el motivo de {quien}: se le mostrará a la persona.", "motivo_faltante")
    return reporte


def _ocultar_comentario(
    db: Session, admin: Usuario, resena: Resena, motivo: str, tareas: BackgroundTasks, avisar: bool
) -> None:
    """El comentario deja de verse; las estrellas siguen contando."""
    if resena.oculta_en:
        return
    resena.oculta_en = ahora()
    auditoria.anotar(db, admin.id, "ocultar_resena", resena.id)
    if avisar:
        texto = f"Ocultamos el comentario de una reseña que escribiste. Motivo: {motivo}"
        notificar(db, tareas, resena.autor_id, "moderacion", "Ocultamos un comentario tuyo", texto)


def _afectado(reporte: Reporte, p: Publicacion | None, resena: Resena | None) -> str | None:
    """A quién recae la sanción: quien publicó, quien escribió la reseña o la persona reportada."""
    if p:
        return p.vendedor_id
    return resena.autor_id if resena else reporte.reportado_id


def resolver(db: Session, admin: Usuario, reporte_id: str, datos: esquemas.Resolucion, tareas: BackgroundTasks) -> None:
    """Ocultar resuelve todos los reportes pendientes de la publicación; suspender, además, los de la persona."""
    reporte = _validar(db.get(Reporte, reporte_id), datos)
    marca = {"resuelto_en": ahora(), "resolucion": _RESULTADO[datos.accion], "resuelto_por": admin.id}
    p = db.get(Publicacion, reporte.publicacion_id) if reporte.publicacion_id else None
    resena = db.get(Resena, reporte.resena_id) if reporte.resena_id else None
    afectado_id = _afectado(reporte, p, resena)
    alcance = [Reporte.id == reporte.id]
    if resena and datos.accion != "descartar":
        alcance.append(Reporte.resena_id == resena.id)
    if p and datos.accion != "descartar":
        alcance.append(Reporte.publicacion_id == p.id)
    if datos.accion == "suspender":
        alcance.append(Reporte.reportado_id == afectado_id)
    resueltos = (Reporte.resuelto_en.is_(None), or_(*alcance))
    reportantes = set(db.scalars(select(Reporte.usuario_id).where(*resueltos)))
    db.execute(update(Reporte).where(*resueltos).values(**marca))
    _avisar_reportantes(db, tareas, reportantes, datos.accion)
    if p and datos.accion != "descartar":
        # Al suspender, el correo de la suspensión ya explica todo: no se envían dos.
        ocultar(db, admin, p, datos.motivo, tareas, avisar=datos.accion == "ocultar")
    if resena and datos.accion != "descartar":
        _ocultar_comentario(db, admin, resena, datos.motivo, tareas, avisar=datos.accion == "ocultar")
    auditoria.anotar(db, admin.id, f"reporte_{_RESULTADO[datos.accion]}", reporte.id)
    if datos.accion == "suspender":
        usuarios_admin.suspender(db, admin, afectado_id, datos.motivo, tareas)  # confirma todo junto
    else:
        db.commit()
