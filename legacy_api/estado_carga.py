"""Estado de las cargas de datos (tabla `carga_log`, la escribe `update-db.sh`)."""

import time

from sqlalchemy import func, literal_column, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from shared.db.models.carga_log_model import CargaLogModel
from shared.db.models.ficha_stock_model import FichaStockModel

_VENTANA = literal_column("interval '6 hours'")
_TTL = 300  # segundos que se guarda en memoria
_cache: tuple[float, dict] | None = None


def en_curso(db: Session) -> bool:
    """Hay una carga sin cerrar de menos de 6 h (si `carga_log` no existe todavía: no)."""
    try:
        abiertas = db.scalar(
            select(func.count())
            .select_from(CargaLogModel)
            .where(
                CargaLogModel.Fin.is_(None),
                CargaLogModel.Inicio > func.now() - _VENTANA,
            )
        )
    except SQLAlchemyError:
        db.rollback()
        return False
    return bool(abiertas)


def actualizacion(db: Session) -> dict:
    """Datos para la barra del sitio: hasta cuándo llegan los datos."""
    global _cache
    if _cache and time.monotonic() - _cache[0] < _TTL:
        return _cache[1]
    try:
        ultima = db.scalar(
            select(func.max(CargaLogModel.Fin)).where(CargaLogModel.Codigo == 0)
        )
    except SQLAlchemyError:
        db.rollback()
        ultima = None
    movimiento = db.scalar(select(func.max(FichaStockModel.FechaMov)))
    datos = {
        "ultima_carga": ultima,
        "ultimo_movimiento": movimiento.isoformat() if movimiento else None,
        "en_curso": en_curso(db),
    }
    _cache = (time.monotonic(), datos)
    return datos
