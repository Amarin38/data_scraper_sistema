"""Índice en memoria de las imágenes de repuestos.

Nombres: `115.14.webp` (una sola imagen) o `115.14-1.webp`, `115.14-2.webp`, ...
Si existen numeradas para un código, ganan sobre la suelta.
El índice se reconstruye solo cuando cambia la fecha de la carpeta (alta, baja o renombre).
"""

import os
import re
from pathlib import Path
from threading import Lock

DIRECTORIO = Path(os.getenv("IMAGENES_DIR", "/imagenes"))
ACCEL = (
    os.getenv("IMAGENES_ACCEL") == "1"
)  # True: nginx entrega el archivo (X-Accel-Redirect)

_PATRON = re.compile(r"^(?P<codigo>.+?)(?:-(?P<orden>\d+))?\.webp$")

_cache: tuple[int, dict[str, dict[int, str]]] = (-1, {})
_lock = Lock()


def _construir() -> dict[str, dict[int, str]]:
    sueltas: dict[str, str] = {}
    numeradas: dict[str, dict[int, str]] = {}
    with os.scandir(DIRECTORIO) as it:
        for e in it:
            m = _PATRON.match(e.name)
            if not m or not e.is_file():
                continue
            if m["orden"] is None:
                sueltas[m["codigo"]] = e.name
            else:
                numeradas.setdefault(m["codigo"], {})[int(m["orden"])] = e.name
    indice = {c: {1: n} for c, n in sueltas.items()}
    indice.update(numeradas)
    return indice


def _indice() -> dict[str, dict[int, str]]:
    global _cache
    try:
        mtime = DIRECTORIO.stat().st_mtime_ns  # se lee antes de listar: un alta durante el listado se detecta en el próximo request
    except FileNotFoundError:
        return {}
    if _cache[0] != mtime:
        with _lock:
            if _cache[0] != mtime:
                _cache = (mtime, _construir())
    return _cache[1]


def ordenes(codigo: str) -> list[int]:
    return sorted(_indice().get(codigo, {}))


def archivo(codigo: str, orden: int) -> str | None:
    return _indice().get(codigo, {}).get(orden)


def codigos() -> frozenset[str]:
    """Códigos que tienen al menos una imagen."""
    return frozenset(_indice())
