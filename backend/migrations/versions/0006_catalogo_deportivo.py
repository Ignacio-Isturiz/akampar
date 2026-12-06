"""Catálogo deportivo: 11 categorías (Tiro deportivo entre las primeras) con sus subcategorías.

Las categorías de la primera carga que ya no son principales (Camping, Pesca, Senderismo y Escalada)
se desactivan, no se borran: pueden tener publicaciones. Ciclismo y Acuáticos se conservan con su
dirección y sus atributos, y se les añaden las subcategorías nuevas.
"""

import re
import unicodedata
import uuid
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"

TALLAS = ["XS", "S", "M", "L", "XL"]
CALZADO = ("Número de calzado", "numero", [])
TALLA_ROPA = ("Talla de ropa", "lista", TALLAS)

# (nombre, slug, [(subcategoría, [atributos propios], slug_anterior)]). `slug_anterior` es la
# subcategoría que ya existía y se renombra en lugar de crearse otra, para no perder publicaciones.
CATALOGO = [
    (
        "Fútbol y deportes de equipo",
        "futbol",
        [
            ("Fútbol", [], None),
            ("Baloncesto", [], None),
            ("Voleibol", [], None),
            ("Béisbol y softbol", [], None),
            ("Rugby y otros", [], None),
        ],
    ),
    # Sin armas de fuego: las tiendas de aplicaciones restringen esa venta. Se amplía desde el panel.
    (
        "Tiro deportivo",
        "tiro-deportivo",
        [
            ("Dianas y accesorios", [], None),
            ("Protección auditiva y visual", [], None),
            ("Tiro con arco", [], None),
            ("Ropa y estuches", [("Talla de ropa", "lista", TALLAS)], None),
        ],
    ),
    (
        "Ciclismo",
        "ciclismo",
        [
            ("Bicicletas", [], "ciclismo-bicicletas"),
            ("Cascos y protección", [], "ciclismo-cascos"),
            ("Ropa de ciclismo", [], "ciclismo-ropa-y-calzado"),
            ("Repuestos y componentes", [], None),
            ("Accesorios", [], "ciclismo-accesorios-y-repuestos"),
        ],
    ),
    (
        "Running y atletismo",
        "running",
        [
            ("Calzado", [CALZADO], None),
            ("Ropa deportiva", [TALLA_ROPA], None),
            ("Relojes y GPS", [], None),
            ("Accesorios", [], None),
        ],
    ),
    (
        "Gimnasio y fitness",
        "gimnasio",
        [
            ("Pesas y mancuernas", [("Peso (kg)", "numero", [])], None),
            ("Máquinas", [], None),
            ("Yoga y pilates", [], None),
            ("Crossfit y funcional", [], None),
            ("Suplementos", [], None),
        ],
    ),
    (
        "Deportes acuáticos",
        "acuaticos",
        [
            ("Natación", [], None),
            ("Buceo y snorkel", [], None),
            ("Surf y paddle", [], "acuaticos-tablas-de-paddle"),
            ("Pesca", [("Longitud (m)", "numero", [])], None),
            # Se conservan: el kayak es de los artículos más buscados.
            ("Kayaks", [], "acuaticos-kayaks"),
            ("Chalecos", [], "acuaticos-chalecos"),
            ("Remos", [], "acuaticos-remos"),
        ],
    ),
    (
        "Montaña y camping",
        "montana-y-camping",
        [
            ("Carpas y dormir", [("Capacidad (personas)", "numero", [])], None),
            ("Mochilas", [("Capacidad (litros)", "numero", [])], None),
            ("Senderismo", [], None),
            ("Escalada", [], None),
            ("Cocina de camping", [], None),
        ],
    ),
    (
        "Deportes de raqueta",
        "raqueta",
        [
            ("Tenis", [], None),
            ("Pádel", [], None),
            ("Squash", [], None),
            ("Ping pong y bádminton", [], None),
        ],
    ),
    (
        "Patinaje y ruedas",
        "patinaje",
        [
            ("Patines", [CALZADO], None),
            ("Patinetas", [], None),
            ("Scooters", [], None),
        ],
    ),
    (
        "Combate y artes marciales",
        "combate",
        [
            ("Boxeo", [], None),
            ("MMA", [], None),
            ("Karate y taekwondo", [], None),
            ("Protecciones", [TALLA_ROPA], None),
        ],
    ),
    (
        "Deportes de invierno",
        "invierno",
        [
            ("Esquí y snowboard", [], None),
            ("Ropa térmica", [TALLA_ROPA], None),
        ],
    ),
]
VIEJAS = ("camping", "pesca", "senderismo", "escalada")

CATEGORIAS = sa.table(
    "categorias",
    *(sa.column(c) for c in ("id", "padre_id", "nombre", "slug", "orden", "activa")),
    sa.column("creada_en", sa.DateTime(timezone=True)),
)
ATRIBUTOS = sa.table(
    "atributos",
    *(sa.column(c) for c in ("id", "categoria_id", "nombre", "clave", "tipo")),
    sa.column("opciones", sa.JSON),
    *(sa.column(c) for c in ("obligatorio", "orden", "activo")),
)


def _slug(texto: str) -> str:
    plano = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plano).strip("-")


def _existentes() -> dict[str, str]:
    return {slug: i for i, slug in op.get_bind().execute(sa.select(CATEGORIAS.c.id, CATEGORIAS.c.slug))}


def _guardar_categoria(existentes: dict, nombre: str, slug: str, orden: int, padre_id: str | None) -> str:
    """Crea la categoría o, si ya existía con ese slug, la renombra, la ordena y la activa."""
    valores = {"nombre": nombre, "orden": orden, "activa": True, "padre_id": padre_id}
    if slug in existentes:
        op.execute(CATEGORIAS.update().where(CATEGORIAS.c.id == existentes[slug]).values(**valores))
        return existentes[slug]
    fila = {"id": str(uuid.uuid4()), "slug": slug, "creada_en": datetime.now(UTC), **valores}
    op.execute(CATEGORIAS.insert().values(**fila))
    existentes[slug] = fila["id"]
    return fila["id"]


def _agregar_atributos(categoria_id: str, definiciones: list, primero: int) -> None:
    claves = {
        c
        for (c,) in op.get_bind().execute(sa.select(ATRIBUTOS.c.clave).where(ATRIBUTOS.c.categoria_id == categoria_id))
    }
    for orden, (nombre, tipo, opciones) in enumerate(definiciones, start=primero):
        if _slug(nombre) in claves:
            continue
        op.execute(
            ATRIBUTOS.insert().values(
                id=str(uuid.uuid4()),
                categoria_id=categoria_id,
                nombre=nombre,
                clave=_slug(nombre),
                tipo=tipo,
                opciones=opciones,
                obligatorio=False,
                orden=orden,
                activo=True,
            )
        )


def _cargar_subcategorias(existentes: dict, principal_id: str, slug: str, subs: list) -> None:
    for orden, (nombre, atributos, anterior) in enumerate(subs, start=1):
        destino = anterior if anterior in existentes else f"{slug}-{_slug(nombre)}"
        sub_id = _guardar_categoria(existentes, nombre, destino, orden, principal_id)
        _agregar_atributos(sub_id, atributos, 1000)
    _numerar_atributos_de(principal_id)


def _numerar_atributos_de(principal_id: str) -> None:
    """Deja los atributos de cada subcategoría en 1, 2, 3… sin huecos."""
    conexion = op.get_bind()
    hijas = [i for (i,) in conexion.execute(sa.select(CATEGORIAS.c.id).where(CATEGORIAS.c.padre_id == principal_id))]
    for categoria_id in hijas:
        consulta = sa.select(ATRIBUTOS.c.id).where(ATRIBUTOS.c.categoria_id == categoria_id).order_by(ATRIBUTOS.c.orden)
        for numero, (atributo_id,) in enumerate(conexion.execute(consulta).all(), start=1):
            op.execute(ATRIBUTOS.update().where(ATRIBUTOS.c.id == atributo_id).values(orden=numero))


def upgrade() -> None:
    existentes = _existentes()
    for posicion, (nombre, slug, subs) in enumerate(CATALOGO, start=1):
        principal_id = _guardar_categoria(existentes, nombre, slug, posicion, None)
        _agregar_atributos(principal_id, [("Marca", "texto", [])], 1)
        _cargar_subcategorias(existentes, principal_id, slug, subs)
    # Las que dejan de ser principales quedan al final y ocultas, con sus publicaciones intactas.
    for orden, slug in enumerate(VIEJAS, start=len(CATALOGO) + 1):
        if slug in existentes:
            op.execute(CATEGORIAS.update().where(CATEGORIAS.c.slug == slug).values(orden=orden, activa=False))


def downgrade() -> None:
    """Los datos del catálogo se gestionan desde el panel: no se deshacen."""
