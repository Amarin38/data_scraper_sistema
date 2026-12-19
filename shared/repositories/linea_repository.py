"""Líneas por cabecera (sección Maestros). Una línea puede tener varios rangos de internos."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from shared.db.models import CabeceraModel, LineaModel
from shared.repositories.garantias.comun import (
    aplicar_cambios,
    buscar,
    guardar,
    hoy_local,
)

CAMPOS_EDITABLES = frozenset(
    {"Numero", "IDCabecera", "Cantidad", "InternosDesde", "InternosHasta"}
)
_ERRORES = {
    "duplicado": "Esa cabecera ya tiene esa línea con el mismo 'internos desde'",
    "sin_referencia": "Cabecera inexistente",
    "fuera_de_rango": "Rango inválido: 'desde' tiene que ser menor o igual que 'hasta'",
}


def _nombre_cabecera(db: Session, id_cabecera: int) -> str:
    return db.scalar(
        select(CabeceraModel.Nombre).where(CabeceraModel.IDCabecera == id_cabecera)
    )


def listar(db: Session, id_cabecera: int | None = None) -> list[tuple[LineaModel, str]]:
    """(línea, nombre de la cabecera), por cabecera y número (57 antes que 100)."""
    consulta = (
        select(LineaModel, CabeceraModel.Nombre)
        .join(CabeceraModel, CabeceraModel.IDCabecera == LineaModel.IDCabecera)
        .order_by(
            CabeceraModel.Nombre,
            func.length(LineaModel.Numero),
            LineaModel.Numero,
            LineaModel.InternosDesde,
        )
    )
    if id_cabecera is not None:
        consulta = consulta.where(LineaModel.IDCabecera == id_cabecera)
    return list(db.execute(consulta).tuples())


def crear(db: Session, datos: dict) -> tuple[LineaModel, str]:
    linea = LineaModel()
    with guardar(db, **_ERRORES):
        aplicar_cambios(linea, datos, CAMPOS_EDITABLES)
        linea.FechaActualizado = hoy_local()
        db.add(linea)
    return linea, _nombre_cabecera(db, linea.IDCabecera)


def actualizar(db: Session, id_linea: int, cambios: dict) -> tuple[LineaModel, str]:
    linea = buscar(db, LineaModel, id_linea, "Línea")
    with guardar(db, **_ERRORES):
        aplicar_cambios(linea, cambios, CAMPOS_EDITABLES)
        linea.FechaActualizado = hoy_local()
    return linea, _nombre_cabecera(db, linea.IDCabecera)


def borrar(db: Session, id_linea: int) -> None:
    linea = buscar(db, LineaModel, id_linea, "Línea")
    with guardar(db):
        db.delete(linea)
