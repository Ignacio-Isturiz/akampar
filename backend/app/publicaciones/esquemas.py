"""Contratos de publicaciones, fotos, reportes y actividad."""

from datetime import datetime
from typing import Annotated, Literal, Protocol

from pydantic import Field, StringConstraints

from app.identidad.esquemas import Esquema

# Las fotos se firman igual en publicaciones y en el perfil.
from app.identidad.esquemas import FirmaFoto as FirmaFoto
from app.identidad.esquemas import FotoFirmada as FotoFirmada
from app.resenas.esquemas import Reputacion
from app.ubicacion.esquemas import UbicacionExacta, Zona
from app.ubicacion.zona import RADIO_MAXIMO_KM

Estado = Literal["Como nuevo", "Buen estado", "Usado", "Para reparar"]
Situacion = Literal["revision", "activa", "pausada", "vendida", "oculta", "rechazada"]
# Paleta fija del filtro de color. Mismos valores que `COLORES` en `frontend/src/data/busqueda.ts`.
Color = Literal[
    "Negro", "Blanco", "Gris", "Azul", "Rojo", "Verde", "Amarillo",
    "Naranja", "Rosado", "Morado", "Café", "Beige", "Multicolor",
]  # fmt: skip
MAX_FOTOS = 10
MAX_PRECIO = 999_999_999

Titulo = Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=70)]
Descripcion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=600)]


class PedidoRecorte(Esquema):
    clave: str


class Recorte(Esquema):
    clave: str


class PedidoAutorrelleno(Esquema):
    claves: Annotated[list[str], Field(min_length=1, max_length=3)]


class Sugerencia(Esquema):
    """Propuesta de la IA: la persona la revisa y la edita antes de publicar."""

    titulo: str
    descripcion: str
    categoria: str | None
    subcategoria: str | None


class PublicacionNueva(Esquema):
    titulo: Titulo
    descripcion: Descripcion
    estado: Estado
    categoria: Annotated[str, Field(min_length=1, max_length=130)]
    subcategoria: Annotated[str, Field(min_length=1, max_length=130)] | None = None
    atributos: Annotated[
        dict[Annotated[str, Field(max_length=64)], Annotated[str, Field(max_length=80)]], Field(max_length=40)
    ] = {}
    precio: Annotated[int, Field(ge=1, le=MAX_PRECIO)]
    acepta_ofertas: bool
    precio_minimo: Annotated[int, Field(ge=0, le=MAX_PRECIO)] = 0
    color: Color | None = None
    # Dónde está el artículo. Obligatoria al publicar; al editar, sin ella se conserva la que tenía.
    ubicacion: UbicacionExacta | None = None
    fotos: Annotated[list[str], Field(min_length=1, max_length=MAX_FOTOS)]
    # Producto recortado de la foto principal (WebP transparente, opcional); solo se usa en las tarjetas.
    recorte: str | None = None


class CambiosGuardados(Esquema):
    """En qué quedó la publicación tras editarla: «revision» si cambió el contenido."""

    situacion: Situacion


class CambioSituacion(Esquema):
    situacion: Literal["activa", "pausada", "vendida"]


# Mismos valores que `MOTIVOS_REPORTE` en `frontend/src/lib/publicaciones.ts` (caben en String(20)).
MotivoReporte = Literal["fraude", "prohibido", "falsificado", "enganoso", "ubicacion", "ofensivo", "spam", "otro"]


MotivoReporteUsuario = Literal["acoso", "estafa", "suplantacion", "lugar_inseguro", "ofensivo", "spam", "otro"]

# Texto libre opcional de quien reporta. Vacío cuenta como «sin detalle».
DetalleReporte = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)] | None


class NuevoReporte(Esquema):
    motivo: MotivoReporte
    detalle: DetalleReporte = None


class NuevoReporteUsuario(Esquema):
    motivo: MotivoReporteUsuario
    detalle: DetalleReporte = None


Orden = Literal["relevantes", "recientes", "cercanos", "menor", "mayor"]
# Kilómetros alrededor de la zona de quien busca (que viaja en una cabecera, no en la URL).
Radio = Annotated[int, Field(ge=1, le=RADIO_MAXIMO_KM)]


class FiltroPublicaciones(Esquema):
    q: Annotated[str, Field(max_length=80)] = ""
    categoria: Annotated[str, Field(max_length=130)] = ""
    subcategoria: Annotated[str, Field(max_length=130)] = ""
    min: Annotated[int, Field(ge=0, le=MAX_PRECIO)] | None = None
    max: Annotated[int, Field(ge=0, le=MAX_PRECIO)] | None = None
    estados: Annotated[str, Field(max_length=80)] = ""  # separados por comas
    ofertas: bool = False
    ciudad: Annotated[str, Field(max_length=80)] = ""
    colores: Annotated[str, Field(max_length=200)] = ""  # separados por comas
    # Datos de la ficha: «clave:valor1,valor2» (valores en forma normal, como los da la faceta).
    atr: Annotated[list[Annotated[str, Field(max_length=300)]], Field(max_length=10)] = []
    ids: Annotated[str, Field(max_length=2000)] = ""  # separados por comas (favoritos)
    # «relevantes» sin texto buscado equivale a «recientes»; «cercanos» sin zona, también.
    orden: Orden = "recientes"
    radio: Radio = RADIO_MAXIMO_KM
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=48)] = 24
    # Pide además los conteos de cada filtro (la pantalla Buscar); el Inicio y Favoritos no los necesitan.
    facetas: bool = False


class Tarjeta(Esquema):
    id: str
    titulo: str
    precio: int
    estado: str
    ciudad: str
    barrio: str | None = None
    zona: Zona | None = None  # aproximada: nunca el punto exacto
    foto: str | None
    recorte: str | None = None
    tono: Literal["verde", "naranja"] = "verde"
    negociable: bool
    reservada: bool = False  # tiene un acuerdo en plazo: no recibe ofertas
    creada_en: datetime


class Referencia(Esquema):
    slug: str
    nombre: str


class Vendedor(Esquema):
    id: str
    nombre: str
    ciudad: str | None
    foto: str | None = None
    reputacion: Reputacion | None = None  # solo en el detalle de una publicación


class Detalle(Tarjeta):
    descripcion: str
    categoria: Referencia
    subcategoria: Referencia | None
    fotos: list[str]
    ficha: list[tuple[str, str]]
    vendedor: Vendedor


class Mia(Tarjeta):
    situacion: Situacion
    precio_minimo: int
    # Solo si el equipo la ocultó o la rechazó: por qué, para mostrárselo al vendedor.
    motivo_ocultacion: str | None = None


class PerfilPublico(Esquema):
    """Lo que cualquiera ve de un vendedor: sin correo ni teléfono."""

    id: str
    nombre: str
    ciudad: str | None
    foto: str | None
    desde: datetime
    reputacion: Reputacion
    publicaciones: list[Tarjeta]


class FotoEditable(Esquema):
    clave: str
    url: str


class Editable(Esquema):
    """Una publicación propia tal como se carga en el flujo de edición: claves de fotos y atributos por id."""

    id: str
    situacion: Situacion
    titulo: str
    descripcion: str
    estado: str
    categoria: str
    subcategoria: str | None
    atributos: dict[str, str]
    precio: int
    acepta_ofertas: bool
    precio_minimo: int
    color: str | None
    ciudad: str
    ubicacion: UbicacionExacta | None
    fotos: list[FotoEditable]
    recorte: str | None


class OpcionFaceta(Esquema):
    valor: str  # lo que viaja en el filtro
    texto: str  # lo que ve la persona
    cantidad: int


class FacetaAtributo(Esquema):
    clave: str
    nombre: str
    opciones: list[OpcionFaceta]


class Facetas(Esquema):
    """Cuántas publicaciones hay con cada opción, contando con los demás filtros ya puestos."""

    categorias: list[OpcionFaceta]
    subcategorias: list[OpcionFaceta]
    ciudades: list[OpcionFaceta]
    colores: list[OpcionFaceta]
    atributos: list[FacetaAtributo]


class PaginaPublicaciones(Esquema):
    items: list[Tarjeta]
    total: int
    pagina: int
    por_pagina: int
    # El texto buscado tenía un error y se buscó esto en su lugar («bisicleta» → «bicicleta»).
    correccion: str | None = None
    facetas: Facetas | None = None


class PedidoSugerencias(Esquema):
    q: Annotated[str, Field(max_length=80)] = ""
    radio: Radio = RADIO_MAXIMO_KM


class CategoriaSugerida(Esquema):
    categoria: str
    subcategoria: str | None
    ruta: str  # «Ciclismo › Bicicletas»


class PublicacionSugerida(Esquema):
    id: str
    titulo: str
    precio: int
    foto: str | None


class Sugerencias(Esquema):
    """Lo que se ofrece mientras la persona escribe; todo sale de lo publicado de verdad."""

    busquedas: list[str]
    categorias: list[CategoriaSugerida]
    publicaciones: list[PublicacionSugerida]
    correccion: str | None = None


class PedidoValores(Esquema):
    atributo: Annotated[str, Field(min_length=1, max_length=36)]
    q: Annotated[str, Field(max_length=80)] = ""


class ValoresUsados(Esquema):
    valores: list[str]


class ItemActividad(Esquema):
    id: int
    accion: str
    objeto_id: str
    titulo: str
    creada_en: datetime
    usuario: str | None = None  # solo en el panel


class PaginaActividad(Esquema):
    items: list[ItemActividad]
    total: int
    pagina: int
    por_pagina: int


class FiltroPanel(Esquema):
    q: Annotated[str, Field(max_length=100)] = ""
    situacion: Literal["todas", "revision", "activa", "pausada", "vendida", "oculta", "rechazada"] = "todas"
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=100)] = 20


class PublicacionPanel(Tarjeta):
    situacion: Situacion
    vendedor: Vendedor
    reportes: int


class PaginaPanel(Esquema):
    items: list[PublicacionPanel]
    total: int
    pagina: int
    por_pagina: int


class FiltroActividad(Esquema):
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=100)] = 30


class FiltroAuditoria(FiltroActividad):
    tema: Literal["todo", "cuentas", "publicaciones", "reportes", "categorias", "accesos"] = "todo"


class ConCategoria(Protocol):
    categoria: str
    subcategoria: str | None


# ------------------------------- Moderación (panel) -------------------------------


class FotoPanel(Esquema):
    id: str
    url: str


class DetallePanel(Esquema):
    id: str
    titulo: str
    descripcion: str
    estado: str
    precio: int
    situacion: Situacion
    categoria: Referencia
    subcategoria: Referencia | None
    fotos: list[FotoPanel]
    vendedor: Vendedor


class EdicionPanel(Esquema):
    """Cambios del equipo sobre una publicación ajena. Lo que no viene, no cambia."""

    titulo: Titulo | None = None
    descripcion: Descripcion | None = None
    estado: Estado | None = None
    precio: Annotated[int, Field(ge=1, le=MAX_PRECIO)] | None = None
    # Para cambiar de categoría se envían las dos (la subcategoría si la categoría tiene).
    categoria: Annotated[str, Field(min_length=1, max_length=130)] | None = None
    subcategoria: Annotated[str, Field(min_length=1, max_length=130)] | None = None
    quitar_fotos: Annotated[list[str], Field(max_length=MAX_FOTOS)] = []


EstadoReporte = Literal["pendientes", "resueltos", "todos"]


class FiltroReportes(Esquema):
    estado: EstadoReporte = "pendientes"
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=100)] = 20


class Persona(Esquema):
    id: str
    nombre: str


class PublicacionReportada(Esquema):
    id: str
    titulo: str
    situacion: Situacion


class ResenaReportada(Esquema):
    estrellas: float
    texto: str | None
    calificado: str  # sobre quién se escribió
    oculta: bool


class ReportePanel(Esquema):
    id: str
    # «publicacion»: se reportó una publicación (`publicacion` viene llena) · «usuario»: una persona ·
    # «resena»: el comentario de una reseña (`resena` viene llena).
    tipo: Literal["publicacion", "usuario", "resena"]
    motivo: str
    detalle: str | None
    creado_en: datetime
    resuelto_en: datetime | None
    resolucion: str | None
    publicacion: PublicacionReportada | None
    # Se reportó desde un chat y el equipo puede leerlo.
    con_conversacion: bool = False
    reportante: Persona | None
    # El dueño de la publicación, la persona reportada o quien escribió la reseña.
    vendedor: Persona
    resena: ResenaReportada | None = None


class MensajeReportado(Esquema):
    """Un renglón del chat que acompaña a un reporte. Sin autor: es un aviso del sistema."""

    autor: str | None
    texto: str
    creado_en: datetime


class PaginaReportes(Esquema):
    items: list[ReportePanel]
    total: int
    pagina: int
    por_pagina: int


MotivoModeracion = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]


class Ocultacion(Esquema):
    """Por qué el equipo oculta una publicación. Se le muestra y se le envía al vendedor."""

    motivo: MotivoModeracion


class PendienteRevision(Esquema):
    """Lo que el administrador mira antes de aprobar o rechazar."""

    id: str
    titulo: str
    descripcion: str
    estado: str
    precio: int
    ciudad: str
    categoria: str  # «Ciclismo › Bicicletas»
    ficha: list[tuple[str, str]]
    fotos: list[str]
    recorte: str | None = None  # la imagen que sale en las tarjetas; si falta, es la primera foto
    vendedor: Vendedor
    enviada_en: datetime
    es_edicion: bool  # ya se había aprobado antes
    version: datetime  # se devuelve al decidir: si cambió, hay que volver a mirarla


class PaginaRevision(Esquema):
    items: list[PendienteRevision]
    total: int
    pagina: int
    por_pagina: int


class FiltroRevision(Esquema):
    pagina: Annotated[int, Field(ge=1, le=100_000)] = 1
    por_pagina: Annotated[int, Field(ge=1, le=50)] = 10


class Aprobacion(Esquema):
    version: datetime


class Rechazo(Aprobacion):
    """El motivo se le muestra al vendedor y se le envía por correo y push."""

    motivo: MotivoModeracion


class Resolucion(Esquema):
    """descartar: el reporte no procede · ocultar: se oculta la publicación · suspender: además, la cuenta.

    Ocultar y suspender exigen motivo: se le muestra a la persona afectada. A un usuario reportado
    solo se le puede descartar o suspender.
    """

    accion: Literal["descartar", "ocultar", "suspender"]
    motivo: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)] | None = None
