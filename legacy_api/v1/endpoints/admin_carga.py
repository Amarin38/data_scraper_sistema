from fastapi import APIRouter
from sqlalchemy import select, text
from sqlalchemy.exc import SQLAlchemyError

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.estado_carga import en_curso
from legacy_api.schemas.admin import CargaOut, CargasOut, FechaDatosOut
from shared.db.models.carga_log_model import CargaLogModel

router = APIRouter(prefix="/admin", tags=["admin"])

# (tabla, columna de fecha): hasta cuándo llegan los datos de cada una
_FECHAS = (
    ("ficha_stock", "FechaMov"),
    ("existencia_stock", "FechaExistencia"),
    ("indice_consumo", "FechaIndice"),
)


def _maximo(db: DB, tabla: str, columna: str) -> str | None:
    try:
        valor = db.scalar(text(f'SELECT max("{columna}") FROM "{tabla}"'))
    except SQLAlchemyError:
        db.rollback()
        return None
    return valor.isoformat() if valor else None


@router.get("/cargas", response_model=CargasOut)
def cargas(db: DB, u: REQ_OWNER):
    try:
        filas = db.scalars(
            select(CargaLogModel).order_by(CargaLogModel.IDCarga.desc()).limit(30)
        ).all()
    except SQLAlchemyError:  # la tabla se crea con el primer deploy
        db.rollback()
        filas = []
    return CargasOut(
        en_curso=en_curso(db),
        cargas=[
            CargaOut(
                id=c.IDCarga,
                modo=c.Modo,
                entorno=c.Entorno,
                inicio=c.Inicio,
                fin=c.Fin,
                codigo=c.Codigo,
                segundos=int((c.Fin - c.Inicio).total_seconds()) if c.Fin else None,
            )
            for c in filas
        ],
        fechas=[
            FechaDatosOut(tabla=t, columna=c, valor=_maximo(db, t, c))
            for t, c in _FECHAS
        ],
    )
