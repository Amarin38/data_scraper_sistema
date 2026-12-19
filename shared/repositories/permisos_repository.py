"""Secciones habilitadas por rol, con un caché corto para no consultar en cada request."""

import time

from sqlalchemy import delete, insert, select
from sqlalchemy.orm import Session

from shared.core.enums import SeccionEnum as Seccion
from shared.core.enums import TipoUsuarioLoginEnum as Rol
from shared.db.models import RolSeccionModel

ROLES_CONFIGURABLES = tuple(r for r in Rol if r != Rol.OWNER)
_TTL_SEGUNDOS = 30.0
_VALIDAS = {s.value for s in Seccion}
_cache: dict[Rol, tuple[float, frozenset[Seccion]]] = {}


def secciones_de(
    db: Session, rol: Rol, *, usar_cache: bool = True
) -> frozenset[Seccion]:
    """El Owner ve todo; el resto, lo que diga la tabla."""
    if rol == Rol.OWNER:
        return frozenset(Seccion)

    ahora = time.monotonic()
    guardado = _cache.get(rol)
    if usar_cache and guardado and ahora - guardado[0] < _TTL_SEGUNDOS:
        return guardado[1]

    valores = db.scalars(
        select(RolSeccionModel.Seccion).where(RolSeccionModel.Rol == rol)
    )
    secciones = frozenset(Seccion(v) for v in valores if v in _VALIDAS)
    _cache[rol] = (ahora, secciones)
    return secciones


def guardar(db: Session, permisos: dict[Rol, list[Seccion]]) -> None:
    """Reemplaza las secciones de los roles recibidos. El Owner se ignora."""
    roles = [r for r in permisos if r != Rol.OWNER]
    filas = [
        {"Rol": rol, "Seccion": seccion.value}
        for rol in roles
        for seccion in set(permisos[rol])
    ]
    try:
        db.execute(delete(RolSeccionModel).where(RolSeccionModel.Rol.in_(roles)))
        if filas:
            db.execute(insert(RolSeccionModel), filas)
        db.commit()
    except Exception:
        db.rollback()
        raise
    _cache.clear()
