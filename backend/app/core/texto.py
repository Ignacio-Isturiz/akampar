"""Texto comparable: sin tildes ni mayúsculas, para buscar y para armar direcciones."""

import re
import unicodedata

_NO_ALFANUMERICO = re.compile(r"[^a-z0-9]+")

# Palabras que no ayudan a encontrar nada: se ignoran si la búsqueda trae otras.
VACIAS = frozenset(
    ["a", "al", "con", "de", "del", "el", "en", "la", "las", "lo", "los", "o",
     "para", "por", "sin", "su", "sus", "un", "una", "unos", "unas", "y"]
)  # fmt: skip


def plano(texto: str) -> str:
    """Minúsculas y sin tildes ni signos: «Bicicleta Rígida!» → «bicicleta rigida»."""
    ascii_ = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return " ".join(_NO_ALFANUMERICO.sub(" ", ascii_).split())


def a_slug(texto: str) -> str:
    return plano(texto).replace(" ", "-")


def raiz(palabra: str) -> str:
    """Quita el plural para que «botas» encuentre «bota» y «patines» encuentre «patín»."""
    if len(palabra) > 5 and palabra.endswith("es"):
        return palabra[:-2]
    if len(palabra) > 3 and palabra.endswith("s"):
        return palabra[:-1]
    return palabra


def terminos(texto: str) -> list[str]:
    """Las raíces de las palabras buscadas, sin repetir y sin palabras vacías (salvo que no haya otras)."""
    palabras = plano(texto).split()
    utiles = [p for p in palabras if p not in VACIAS] or palabras
    return list(dict.fromkeys(raiz(p) for p in utiles))
