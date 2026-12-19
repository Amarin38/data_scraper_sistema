"""Cabeceras (sección Maestros). No se borran: se desactivan con `Activa`."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.db.models import CabeceraModel
from shared.repositories.garantias.comun import (
    aplicar_cambios,
    buscar,
    guardar,
    hoy_local,
)

CAMPOS_EDITABLES = frozenset(
    {
        "Nombre",
        "Deposito",
        "Interno",
        "Externa",
        "CochesTotales",
        "Mail",
        "Contrasena",
        "Activa",
    }
)
_ERRORES = {
    "duplicado": "Ya existe una cabecera con ese nombre",
    "fuera_de_rango": "Dato fuera de rango (coches totales no puede ser negativo)",
}


def listar(db: Session) -> list[CabeceraModel]:
    return list(
        db.scalars(
            select(CabeceraModel).order_by(
                CabeceraModel.Activa.desc(), CabeceraModel.Nombre
            )
        )
    )


def crear(db: Session, datos: dict) -> CabeceraModel:
    cabecera = CabeceraModel()
    with guardar(db, **_ERRORES):
        aplicar_cambios(cabecera, datos, CAMPOS_EDITABLES)
        cabecera.FechaActualizado = hoy_local()
        db.add(cabecera)
    return cabecera


def actualizar(db: Session, id_cabecera: int, cambios: dict) -> CabeceraModel:
    cabecera = buscar(db, CabeceraModel, id_cabecera, "Cabecera")
    with guardar(db, **_ERRORES):
        aplicar_cambios(cabecera, cambios, CAMPOS_EDITABLES)
        cabecera.FechaActualizado = hoy_local()
    return cabecera
