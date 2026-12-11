"""Motor de búsqueda: texto sin tildes con relevancia, filtros, conteos por filtro, corrección y sugerencias.

Funciona igual en PostgreSQL y en SQLite (pruebas): compara contra columnas ya normalizadas
(`busqueda`, `titulo_normal`, `valores_publicacion.normal`). En PostgreSQL un índice de trigramas
acelera los `LIKE '%…%'`.
"""

import difflib
import time
from collections import Counter
from dataclasses import dataclass, field

from sqlalchemy import case, func, literal, or_, select
from sqlalchemy.orm import Session

from app.catalogo.modelos import Atributo, Categoria
from app.core import almacenamiento
from app.core.texto import VACIAS, a_slug, plano, raiz, terminos
from app.identidad.modelos import Usuario
from app.publicaciones import esquemas
from app.publicaciones.modelos import Foto, Publicacion, ValorPublicacion
from app.ubicacion import servicio as ubicaciones
from app.ubicacion.cabecera import Desde

COLORES: tuple[str, ...] = esquemas.Color.__args__
MAX_OPCIONES = 30
MAX_SUGERENCIAS = 5
MAX_PUBLICACIONES_SUGERIDAS = 4

# --------------------------------- Vocabulario ---------------------------------
# Palabras de títulos y fichas publicados, por frecuencia. Sirve para completar lo que se escribe y
# para corregir errores. Se recalcula cada pocos minutos en cada proceso.

_VIGENCIA_S = 300
_MAX_FILAS_VOCABULARIO = 20_000


@dataclass
class _Vocabulario:
    hasta: float = 0.0
    frecuencias: Counter = field(default_factory=Counter)
    ordenadas: list[str] = field(default_factory=list)  # de más a menos frecuente


_vocabulario = _Vocabulario()


def vaciar_vocabulario() -> None:
    global _vocabulario
    _vocabulario = _Vocabulario()


def _palabras_utiles(texto: str) -> list[str]:
    return [p for p in texto.split() if len(p) >= 3 and p not in VACIAS and not p.isdigit()]


def vocabulario(db: Session) -> _Vocabulario:
    global _vocabulario
    if time.monotonic() < _vocabulario.hasta:
        return _vocabulario
    frecuencias: Counter = Counter()
    textos = db.scalars(
        _visibles(select(Publicacion.titulo_normal))
        .order_by(Publicacion.creada_en.desc())
        .limit(_MAX_FILAS_VOCABULARIO)
    )
    for texto in textos:
        frecuencias.update(_palabras_utiles(texto))
    for nombre in db.scalars(select(Categoria.nombre).where(Categoria.activa)):
        frecuencias.update(_palabras_utiles(plano(nombre)))
    ordenadas = [p for p, _ in frecuencias.most_common()]
    _vocabulario = _Vocabulario(time.monotonic() + _VIGENCIA_S, frecuencias, ordenadas)
    return _vocabulario


def _parecida(vocab: _Vocabulario, palabra: str) -> str | None:
    """La palabra publicada más parecida, si la escrita no aparece en ninguna (un error de tecleo)."""
    if len(palabra) < 4 or palabra.isdigit() or palabra in VACIAS:
        return None
    if any(raiz(palabra) in conocida for conocida in vocab.ordenadas):
        return None
    # Casi nunca se falla la primera letra: así se compara contra muchas menos palabras.
    candidatas = [p for p in vocab.ordenadas if p[0] == palabra[0]]
    parecidas = difflib.get_close_matches(palabra, candidatas, n=1, cutoff=0.75)
    return parecidas[0] if parecidas else None


def corregir(db: Session, texto: str) -> str | None:
    """El texto con cada palabra desconocida cambiada por la más parecida; None si no hay nada que corregir."""
    palabras = plano(texto).split()
    vocab = vocabulario(db)
    corregidas = [_parecida(vocab, p) or p for p in palabras]
    return " ".join(corregidas) if corregidas != palabras else None


# ----------------------------------- Filtros -----------------------------------


def _visibles(consulta):
    """Solo lo que cualquiera puede ver: activo y de vendedores no suspendidos."""
    return (
        consulta.select_from(Publicacion)
        .join(Usuario, Usuario.id == Publicacion.vendedor_id)
        .where(Publicacion.situacion == "activa", Usuario.suspendido_en.is_(None))
    )


def _lista(texto: str) -> list[str]:
    return [v.strip() for v in texto.split(",") if v.strip()]


def filtros_de_atributos(pedidos: list[str]) -> dict[str, list[str]]:
    """«marca:trek|gw» → {"marca": ["trek", "gw"]}. «|» separa porque un valor puede llevar coma («27,5»)."""
    elegidos: dict[str, list[str]] = {}
    for pedido in pedidos:
        clave, _, valores = pedido.partition(":")
        normales = [plano(v) for v in valores.split("|") if plano(v)]
        if clave.strip() and normales:
            elegidos.setdefault(clave.strip(), []).extend(normales)
    return elegidos


def _nombres_de_categorias(db: Session) -> list[tuple[str, str]]:
    return [(i, plano(n)) for i, n in db.execute(select(Categoria.id, Categoria.nombre).where(Categoria.activa))]


def _en_categoria(termino: str, categorias: list[tuple[str, str]]):
    """La publicación está en una categoría o subcategoría cuyo nombre contiene el término (o None)."""
    ids = [i for i, nombre in categorias if termino in nombre]
    return or_(Publicacion.categoria_id.in_(ids), Publicacion.subcategoria_id.in_(ids)) if ids else None


def _condicion_termino(termino: str, categorias: list[tuple[str, str]]):
    """Un término aparece en el texto de la publicación o en el nombre de su categoría o subcategoría."""
    en_texto = Publicacion.busqueda.like(f"%{termino}%")
    en_categoria = _en_categoria(termino, categorias)
    return en_texto if en_categoria is None else or_(en_texto, en_categoria)


def _por_slug(columna, slug: str):
    return columna.in_(select(Categoria.id).where(Categoria.slug == slug))


def _condiciones_de_oferta(f: esquemas.FiltroPublicaciones) -> list:
    condiciones = []
    if f.min is not None:
        condiciones.append(Publicacion.precio >= f.min)
    if f.max is not None:
        condiciones.append(Publicacion.precio <= f.max)
    if estados := _lista(f.estados):
        condiciones.append(Publicacion.estado.in_(estados))
    if f.ofertas:
        condiciones.append(Publicacion.acepta_ofertas)
    if ids := _lista(f.ids):
        condiciones.append(Publicacion.id.in_(ids[:60]))
    return condiciones


# Sin ciudad en el perfil, la publicación queda en «Colombia»: no es una ciudad para filtrar.
SIN_CIUDAD = "colombia"


def ciudades_iguales(db: Session, nombre: str) -> list[str]:
    """Cómo aparece escrita esa ciudad en las publicaciones: «Medellín» también encuentra «medellin»."""
    buscada = plano(nombre)
    return [c for c in db.scalars(select(Publicacion.ciudad).distinct()) if plano(c) == buscada]


def grupos_de_condiciones(
    f: esquemas.FiltroPublicaciones,
    buscados: list[str],
    categorias: list[tuple[str, str]],
    ciudades: list[str] | None = None,
    desde: Desde = None,
) -> dict[str, list]:
    """Condiciones por filtro. Cada conteo deja fuera las de su propio filtro (así se ven las alternativas)."""
    grupos = {
        "texto": [_condicion_termino(t, categorias) for t in buscados],
        "oferta": _condiciones_de_oferta(f),
        # Los favoritos (por id) se ven estén donde estén.
        "zona": [ubicaciones.a_menos_de(*desde, f.radio)] if desde and not f.ids else [],
        "categoria": [_por_slug(Publicacion.categoria_id, f.categoria)] if f.categoria else [],
        "subcategoria": [_por_slug(Publicacion.subcategoria_id, f.subcategoria)] if f.subcategoria else [],
        "ciudad": [Publicacion.ciudad.in_(ciudades or [])] if f.ciudad else [],
        "color": [Publicacion.color.in_(colores)] if (colores := _lista(f.colores)) else [],
    }
    for clave, normales in filtros_de_atributos(f.atr).items():
        elegidas = select(ValorPublicacion.publicacion_id).where(
            ValorPublicacion.clave == clave, ValorPublicacion.normal.in_(normales)
        )
        grupos[f"atr:{clave}"] = [Publicacion.id.in_(elegidas)]
    return grupos


def _todas(grupos: dict[str, list], sin: frozenset[str] = frozenset()) -> list:
    return [c for nombre, lista in grupos.items() if nombre not in sin for c in lista]


def _puntos(termino: str, categorias: list[tuple[str, str]]):
    """3 si el término está en el título o la ficha; 2 si está en el nombre de su categoría; 1 si no."""
    casos = [(Publicacion.titulo_normal.like(f"%{termino}%"), 3)]
    if (en_categoria := _en_categoria(termino, categorias)) is not None:
        casos.append((en_categoria, 2))
    return case(*casos, else_=1)


def _orden(orden: str, buscados: list[str], categorias: list[tuple[str, str]], desde: Desde = None) -> list:
    if orden == "cercanos" and desde:
        return [ubicaciones.orden_por_cercania(*desde).asc().nulls_last(), Publicacion.creada_en.desc()]
    if orden == "menor":
        return [Publicacion.precio.asc()]
    if orden == "mayor":
        return [Publicacion.precio.desc()]
    if orden == "relevantes" and buscados:
        relevancia = sum((_puntos(t, categorias) for t in buscados), start=literal(0))
        return [relevancia.desc(), Publicacion.creada_en.desc()]
    return [Publicacion.creada_en.desc()]


@dataclass
class Resultado:
    filas: list[Publicacion]
    total: int
    correccion: str | None
    facetas: esquemas.Facetas | None


def _contar(db: Session, grupos: dict[str, list]) -> int:
    consulta = _visibles(select(Publicacion.id)).where(*_todas(grupos))
    return db.scalar(select(func.count()).select_from(consulta.subquery()))


def buscar(db: Session, f: esquemas.FiltroPublicaciones, desde: Desde = None) -> Resultado:
    buscados = terminos(f.q)
    categorias = _nombres_de_categorias(db) if buscados else []
    ciudades = ciudades_iguales(db, f.ciudad) if f.ciudad else []
    grupos = grupos_de_condiciones(f, buscados, categorias, ciudades, desde)
    total, correccion = _contar(db, grupos), None
    # Sin resultados por un error de tecleo: se busca lo más parecido y se avisa.
    if not total and buscados and (correccion := corregir(db, f.q)):
        buscados = terminos(correccion)
        grupos = grupos_de_condiciones(f, buscados, categorias, ciudades, desde)
        total = _contar(db, grupos)
    consulta = (
        _visibles(select(Publicacion))
        .where(*_todas(grupos))
        .order_by(*_orden(f.orden, buscados, categorias, desde), Publicacion.id)
        .offset((f.pagina - 1) * f.por_pagina)
        .limit(f.por_pagina)
    )
    facetas = calcular_facetas(db, f, grupos) if f.facetas else None
    return Resultado(list(db.scalars(consulta)), total, correccion, facetas)


# ----------------------------------- Facetas -----------------------------------


def _conteos(db: Session, columna, grupos: dict[str, list], sin: frozenset[str], *extra) -> dict:
    consulta = _visibles(select(columna, func.count())).where(*_todas(grupos, sin), *extra).group_by(columna)
    return {valor: cantidad for valor, cantidad in db.execute(consulta) if valor is not None}


def _opciones_de_categorias(categorias: list[Categoria], conteos: dict[str, int]) -> list[esquemas.OpcionFaceta]:
    opcion = esquemas.OpcionFaceta
    return [opcion(valor=c.slug, texto=c.nombre, cantidad=conteos[c.id]) for c in categorias if c.id in conteos]


def _facetas_de_categoria(db: Session, f, grupos) -> tuple[list, list, list[str]]:
    """Categorías, subcategorías y los ids cuyos atributos filtrables se ofrecen."""
    activas = list(db.scalars(select(Categoria).where(Categoria.activa).order_by(Categoria.orden, Categoria.nombre)))
    principales = [c for c in activas if not c.padre_id]
    conteo = _conteos(db, Publicacion.categoria_id, grupos, frozenset({"categoria", "subcategoria"}))
    principal = next((c for c in principales if c.slug == f.categoria), None)
    if not principal:
        return _opciones_de_categorias(principales, conteo), [], [c.id for c in principales]
    hijas = [c for c in activas if c.padre_id == principal.id]
    conteo_hijas = _conteos(db, Publicacion.subcategoria_id, grupos, frozenset({"subcategoria"}))
    sub = next((c for c in hijas if c.slug == f.subcategoria), None)
    alcance = [principal.id, *([sub.id] if sub else [h.id for h in hijas])]
    return _opciones_de_categorias(principales, conteo), _opciones_de_categorias(hijas, conteo_hijas), alcance


def _como_numero(normal: str) -> float:
    """«9 5» (de «9,5») → 9.5; lo que no sea número va al final."""
    try:
        return float(normal.replace(" ", ".", 1))
    except ValueError:
        return float("inf")


def _ordenar_valores(atributo: Atributo, filas: list[tuple[str, str, int]]) -> list[tuple[str, str, int]]:
    if atributo.tipo == "lista":
        posicion = {plano(o): i for i, o in enumerate(atributo.opciones)}
        return sorted(filas, key=lambda f: posicion.get(f[0], len(posicion)))
    if atributo.tipo == "numero":
        return sorted(filas, key=lambda f: _como_numero(f[0]))
    return sorted(filas, key=lambda f: -f[2])[:MAX_OPCIONES]


def clave_de(atributo: Atributo) -> str:
    """Clave con la que se guardan sus valores: sale del nombre, como la ficha (ver `filas_de_valores`)."""
    return a_slug(atributo.nombre)[:64]


def _faceta_de_atributo(db: Session, atributo: Atributo, grupos) -> esquemas.FacetaAtributo | None:
    clave = clave_de(atributo)
    consulta = (
        _visibles(select(ValorPublicacion.normal, func.min(ValorPublicacion.valor), func.count()))
        .join(ValorPublicacion, ValorPublicacion.publicacion_id == Publicacion.id)
        .where(*_todas(grupos, frozenset({f"atr:{clave}"})), ValorPublicacion.clave == clave)
        .group_by(ValorPublicacion.normal)
    )
    filas = _ordenar_valores(atributo, [tuple(f) for f in db.execute(consulta)])
    if not filas:
        return None
    opciones = [esquemas.OpcionFaceta(valor=n, texto=v, cantidad=c) for n, v, c in filas]
    return esquemas.FacetaAtributo(clave=clave, nombre=atributo.nombre, opciones=opciones)


def _facetas_de_atributos(db: Session, alcance: list[str], grupos) -> list[esquemas.FacetaAtributo]:
    consulta = (
        select(Atributo)
        .join(Categoria, Categoria.id == Atributo.categoria_id)
        .where(Atributo.categoria_id.in_(alcance), Atributo.filtrable, Atributo.activo)
        .order_by(Categoria.padre_id.is_not(None), Atributo.orden)
    )
    # La misma clave en varias categorías (la marca de cada una) es un solo filtro.
    unicos: dict[str, Atributo] = {}
    for atributo in db.scalars(consulta):
        unicos.setdefault(clave_de(atributo), atributo)
    return [faceta for a in unicos.values() if (faceta := _faceta_de_atributo(db, a, grupos))]


def _facetas_de_ciudad(db: Session, grupos) -> list[esquemas.OpcionFaceta]:
    """Una opción por ciudad aunque esté escrita de varias formas; se muestra la más cuidada («Medellín»)."""
    juntas: dict[str, list[tuple[str, int]]] = {}
    for ciudad, cantidad in _conteos(db, Publicacion.ciudad, grupos, frozenset({"ciudad"})).items():
        if plano(ciudad) not in ("", SIN_CIUDAD):
            juntas.setdefault(plano(ciudad), []).append((ciudad, cantidad))
    opciones = []
    for variantes in juntas.values():
        nombre = max((v for v, _ in variantes), key=lambda v: (v != plano(v), v != v.lower()))
        opciones.append(esquemas.OpcionFaceta(valor=nombre, texto=nombre, cantidad=sum(n for _, n in variantes)))
    return sorted(opciones, key=lambda o: -o.cantidad)[:MAX_OPCIONES]


def calcular_facetas(db: Session, f: esquemas.FiltroPublicaciones, grupos: dict[str, list]) -> esquemas.Facetas:
    categorias, subcategorias, alcance = _facetas_de_categoria(db, f, grupos)
    colores = _conteos(db, Publicacion.color, grupos, frozenset({"color"}))
    return esquemas.Facetas(
        categorias=categorias,
        subcategorias=subcategorias,
        ciudades=_facetas_de_ciudad(db, grupos),
        colores=[esquemas.OpcionFaceta(valor=c, texto=c, cantidad=colores[c]) for c in COLORES if c in colores],
        atributos=_facetas_de_atributos(db, alcance, grupos),
    )


# --------------------------------- Sugerencias ---------------------------------


def _completar(vocab: _Vocabulario, texto: str) -> list[str]:
    """Búsquedas completas: lo ya escrito más palabras publicadas que empiezan como la última."""
    *previas, ultima = texto.split()
    vistas: set[str] = set()
    completas = []
    for palabra in vocab.ordenadas:
        if palabra.startswith(ultima) and raiz(palabra) not in vistas:
            vistas.add(raiz(palabra))
            completas.append(" ".join([*previas, palabra]))
            if len(completas) == MAX_SUGERENCIAS:
                break
    return completas


def _sugerencia(c: Categoria, padre: Categoria | None, buscados: list[str]) -> esquemas.CategoriaSugerida | None:
    nombre = plano(f"{padre.nombre if padre else ''} {c.nombre}")
    if not all(t in nombre for t in buscados):
        return None
    if not padre:
        return esquemas.CategoriaSugerida(categoria=c.slug, subcategoria=None, ruta=c.nombre)
    return esquemas.CategoriaSugerida(categoria=padre.slug, subcategoria=c.slug, ruta=f"{padre.nombre} › {c.nombre}")


def _categorias_sugeridas(db: Session, buscados: list[str]) -> list[esquemas.CategoriaSugerida]:
    activas = list(db.scalars(select(Categoria).where(Categoria.activa).order_by(Categoria.orden, Categoria.nombre)))
    por_id = {c.id: c for c in activas}
    halladas = []
    for c in sorted(activas, key=lambda c: c.padre_id is not None):
        padre = por_id.get(c.padre_id) if c.padre_id else None
        if c.padre_id and not padre:
            continue  # su categoría principal está inactiva
        if sugerida := _sugerencia(c, padre, buscados):
            halladas.append(sugerida)
    return halladas[:MAX_PUBLICACIONES_SUGERIDAS]


def _publicaciones_sugeridas(
    db: Session, buscados: list[str], radio: int, desde: Desde
) -> list[esquemas.PublicacionSugerida]:
    categorias = _nombres_de_categorias(db)
    grupos = grupos_de_condiciones(esquemas.FiltroPublicaciones(radio=radio), buscados, categorias, desde=desde)
    filas = list(
        db.scalars(
            _visibles(select(Publicacion))
            .where(*_todas(grupos))
            .order_by(*_orden("relevantes", buscados, categorias), Publicacion.id)
            .limit(MAX_PUBLICACIONES_SUGERIDAS)
        )
    )
    principales = select(Foto.publicacion_id, Foto.clave).where(
        Foto.publicacion_id.in_([p.id for p in filas]), Foto.orden == 1
    )
    fotos = dict(db.execute(principales).all())
    return [
        esquemas.PublicacionSugerida(
            id=p.id,
            titulo=p.titulo,
            precio=p.precio,
            foto=almacenamiento.url_publica(fotos[p.id]) if p.id in fotos else None,
        )
        for p in filas
    ]


def sugerencias(db: Session, pedido: esquemas.PedidoSugerencias, desde: Desde = None) -> esquemas.Sugerencias:
    texto = plano(pedido.q)
    if len(texto) < 2:
        return esquemas.Sugerencias(busquedas=[], categorias=[], publicaciones=[])
    vocab = vocabulario(db)
    buscados = terminos(texto)
    publicaciones = _publicaciones_sugeridas(db, buscados, pedido.radio, desde)
    correccion = None
    if not publicaciones and (correccion := corregir(db, texto)):
        buscados = terminos(correccion)
        publicaciones = _publicaciones_sugeridas(db, buscados, pedido.radio, desde)
    return esquemas.Sugerencias(
        busquedas=[b for b in _completar(vocab, correccion or texto) if b != texto],
        categorias=_categorias_sugeridas(db, buscados),
        publicaciones=publicaciones,
        correccion=correccion,
    )


# ------------------------- Valores ya usados (al publicar) -------------------------


def valores_usados(db: Session, atributo_id: str, q: str) -> list[str]:
    """Las marcas (u otro dato de texto) que ya se usan, las más comunes primero, para autocompletar."""
    atributo = db.get(Atributo, atributo_id)
    if not atributo or atributo.tipo != "texto":
        return []
    clave = clave_de(atributo)
    consulta = (
        _visibles(select(func.min(ValorPublicacion.valor)))
        .join(ValorPublicacion, ValorPublicacion.publicacion_id == Publicacion.id)
        .where(ValorPublicacion.clave == clave)
        .group_by(ValorPublicacion.normal)
        .order_by(func.count().desc(), func.min(ValorPublicacion.valor))
        .limit(8)
    )
    if prefijo := plano(q):
        consulta = consulta.where(ValorPublicacion.normal.like(f"{prefijo}%"))
    return list(db.scalars(consulta))
