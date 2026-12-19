"""Piezas comunes de los repos de garantías: errores, fecha local y forma de guardar."""

from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import Select
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError


class NoEncontrado(LookupError):
    """→ 404"""


class Conflicto(RuntimeError):
    """Versión vieja o dato duplicado → 409"""


class Invalido(ValueError):
    """Regla de negocio o dato fuera de rango → 422"""


_DUPLICADO = "23505"
_SIN_REFERENCIA = "23503"
_FUERA_DE_RANGO = ("23514", "22001")  # CHECK que falla, texto más largo que la columna

CAMBIO_AJENO = "El registro cambió desde que lo abriste"

# Argentina no tiene horario de verano: UTC-3 fijo, sin depender de tzdata en el contenedor
ZONA_AR = timezone(timedelta(hours=-3), "ART")


def hoy_local() -> date:
    return datetime.now(ZONA_AR).date()


def buscar[T](db: Session, model: type[T], id_: Any, nombre: str) -> T:
    """db.get o NoEncontrado."""
    obj = db.get(model, id_)
    if obj is None:
        raise NoEncontrado(f"{nombre} inexistente")
    return obj


def primero(db: Session, consulta: Select, nombre: str) -> Any:
    """Primer resultado de la consulta o NoEncontrado."""
    obj = db.scalar(consulta)
    if obj is None:
        raise NoEncontrado(f"{nombre} inexistente")
    return obj


def aplicar_cambios(obj: Any, cambios: dict, permitidos: frozenset[str]) -> None:
    """Asigna solo los campos permitidos; si viene otro, no toca nada."""
    no_editables = set(cambios) - permitidos
    if no_editables:
        raise Invalido(f"Campos no editables: {sorted(no_editables)}")
    for campo, valor in cambios.items():
        setattr(obj, campo, valor)


def controlar_version(obj: Any, version_leida: int) -> None:
    """Bloqueo optimista: el cliente tiene que mandar la versión que leyó."""
    if obj.Version != version_leida:
        raise Conflicto(CAMBIO_AJENO)


@contextmanager
def guardar(
    db: Session,
    *,
    duplicado: str = "Dato duplicado",
    sin_referencia: str = "Referencia inexistente",
    fuera_de_rango: str = "Dato fuera de rango",
) -> Iterator[None]:
    """Commit al salir del bloque. Ante cualquier error hace rollback y,
    si vino de la base, lo traduce a NoEncontrado, Conflicto o Invalido."""
    try:
        yield
        db.commit()
    except (
        StaleDataError
    ) as e:  # otro guardó la misma fila entre la lectura y el commit
        db.rollback()
        raise Conflicto(CAMBIO_AJENO) from e
    except DBAPIError as e:
        db.rollback()
        estado = getattr(e.orig, "sqlstate", None)
        if estado == _DUPLICADO:
            raise Conflicto(duplicado) from e
        if estado == _SIN_REFERENCIA:
            raise NoEncontrado(sin_referencia) from e
        if estado in _FUERA_DE_RANGO:
            raise Invalido(fuera_de_rango) from e
        raise
    except Exception:
        db.rollback()
        raise
