"""Panel de administración (rol, suspensión, segundo paso, auditoría) y catálogo con su carga inicial."""

import re
import unicodedata
import uuid

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"


def _lista(nombre: str, *opciones: str) -> tuple:
    return (nombre, "lista", list(opciones))


def _numero(nombre: str) -> tuple:
    return (nombre, "numero", [])


TALLAS = ("XS", "S", "M", "L", "XL")
MARCA = ("Marca", "texto", [])

# (categoría, slug, [(subcategoría, [atributos propios])]). Los de la principal se heredan.
CATALOGO = [
    (
        "Ciclismo",
        "ciclismo",
        [
            (
                "Bicicletas",
                [
                    _lista("Talla del marco", *TALLAS),
                    _lista("Rin", "16", "20", "24", "26", "27.5", "29", "700c"),
                    _lista("Material del marco", "Aluminio", "Carbono", "Acero", "Titanio"),
                ],
            ),
            ("Cascos", [_lista("Talla del casco", "S", "M", "L", "XL")]),
            ("Ropa y calzado", []),
            ("Accesorios y repuestos", []),
        ],
    ),
    (
        "Camping",
        "camping",
        [
            ("Carpas", [_numero("Capacidad (personas)")]),
            ("Sacos y colchonetas", [_numero("Temperatura de confort (°C)")]),
            ("Cocina de campamento", []),
            ("Iluminación", []),
        ],
    ),
    (
        "Pesca",
        "pesca",
        [
            ("Cañas", [_numero("Longitud (m)")]),
            ("Carretes", []),
            ("Señuelos y accesorios", []),
        ],
    ),
    (
        "Senderismo",
        "senderismo",
        [
            ("Botas y calzado", [_numero("Número de calzado")]),
            ("Morrales", [_numero("Capacidad (litros)")]),
            ("Bastones", []),
            ("Ropa técnica", [_lista("Talla de ropa", *TALLAS)]),
        ],
    ),
    (
        "Escalada",
        "escalada",
        [
            ("Arneses", [_lista("Talla del arnés", *TALLAS)]),
            ("Pies de gato", [_numero("Número de calzado")]),
            ("Cuerdas", [_numero("Longitud (m)")]),
            ("Cascos y seguros", []),
        ],
    ),
    (
        "Acuáticos",
        "acuaticos",
        [
            ("Kayaks", [_numero("Plazas")]),
            ("Tablas de paddle", [_numero("Longitud (pies)")]),
            ("Chalecos", [_lista("Talla del chaleco", *TALLAS)]),
            ("Remos", []),
        ],
    ),
]


def _slug(texto: str) -> str:
    # Copia local: una migración no depende del código de la aplicación, que puede cambiar.
    plano = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", plano).strip("-")


def _texto(nombre: str, largo: int, opcional: bool = False, **kw) -> sa.Column:
    return sa.Column(nombre, sa.String(largo), nullable=opcional, **kw)


def _entero(nombre: str, **kw) -> sa.Column:
    return sa.Column(nombre, sa.Integer, nullable=False, **kw)


def _logico(nombre: str, **kw) -> sa.Column:
    return sa.Column(nombre, sa.Boolean, nullable=False, **kw)


def _fecha(nombre: str, opcional: bool = False) -> sa.Column:
    return sa.Column(nombre, sa.DateTime(timezone=True), nullable=opcional)


def _referencia(nombre: str, destino: str, al_borrar: str, opcional: bool = False) -> sa.Column:
    clave = sa.ForeignKey(destino, ondelete=al_borrar)
    return sa.Column(nombre, sa.String(36), clave, nullable=opcional, index=True)


def _tablas_panel() -> None:
    op.add_column("usuarios", _logico("es_admin", server_default=sa.false()))
    op.add_column("usuarios", _fecha("suspendido_en", True))
    op.add_column("usuarios", _texto("motivo_suspension", 300, True))
    op.add_column("sesiones", _texto("ambito", 10, server_default="usuario"))
    op.create_table(
        "desafios_admin",
        _texto("id", 36, primary_key=True),
        _referencia("usuario_id", "usuarios.id", "CASCADE"),
        _texto("hash_codigo", 64),
        _entero("intentos"),
        _fecha("vence_en"),
    )
    op.create_table(
        "auditoria",
        _entero("id", primary_key=True, autoincrement=True),
        _referencia("admin_id", "usuarios.id", "SET NULL", True),
        _texto("accion", 40),
        _texto("objeto_id", 36, index=True),
        _fecha("creada_en"),
    )


def _tablas_catalogo() -> tuple[sa.Table, sa.Table]:
    categorias = op.create_table(
        "categorias",
        _texto("id", 36, primary_key=True),
        _referencia("padre_id", "categorias.id", "NO ACTION", True),
        _texto("nombre", 60),
        _texto("slug", 130, unique=True),
        _entero("orden"),
        _logico("activa"),
    )
    atributos = op.create_table(
        "atributos",
        _texto("id", 36, primary_key=True),
        _referencia("categoria_id", "categorias.id", "RESTRICT"),
        _texto("nombre", 60),
        _texto("clave", 60),
        _texto("tipo", 10),
        sa.Column("opciones", sa.JSON, nullable=False),
        _logico("obligatorio"),
        _entero("orden"),
        _logico("activo"),
        sa.UniqueConstraint("categoria_id", "clave"),
    )
    return categorias, atributos


def _categoria(nombre: str, slug: str, orden: int, padre_id: str | None = None) -> dict:
    return {
        "id": str(uuid.uuid4()),
        "padre_id": padre_id,
        "nombre": nombre,
        "slug": slug,
        "orden": orden,
        "activa": True,
    }


def _atributo(categoria_id: str, orden: int, definicion: tuple) -> dict:
    nombre, tipo, opciones = definicion
    return {
        "id": str(uuid.uuid4()),
        "categoria_id": categoria_id,
        "nombre": nombre,
        "clave": _slug(nombre),
        "tipo": tipo,
        "opciones": opciones,
        "obligatorio": False,
        "orden": orden,
        "activo": True,
    }


def _filas_iniciales() -> tuple[list[dict], list[dict]]:
    categorias, atributos = [], []
    for posicion, (nombre, slug, hijas) in enumerate(CATALOGO):
        principal = _categoria(nombre, slug, posicion)
        categorias.append(principal)
        atributos.append(_atributo(principal["id"], 0, MARCA))
        for orden, (hija, propios) in enumerate(hijas):
            fila = _categoria(hija, f"{slug}-{_slug(hija)}", orden, principal["id"])
            categorias.append(fila)
            atributos.extend(_atributo(fila["id"], i + 1, a) for i, a in enumerate(propios))
    return categorias, atributos


def upgrade() -> None:
    _tablas_panel()
    tabla_categorias, tabla_atributos = _tablas_catalogo()
    categorias, atributos = _filas_iniciales()
    op.bulk_insert(tabla_categorias, categorias)
    op.bulk_insert(tabla_atributos, atributos)


def downgrade() -> None:
    for tabla in ("atributos", "categorias", "auditoria", "desafios_admin"):
        op.drop_table(tabla)
    op.drop_column("sesiones", "ambito")
    for columna in ("motivo_suspension", "suspendido_en", "es_admin"):
        op.drop_column("usuarios", columna)
