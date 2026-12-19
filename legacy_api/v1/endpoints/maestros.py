"""Sección Maestros: proveedores, cabeceras y líneas.
El permiso (`maestros`) lo pone el router y se configura en Admin → Permisos."""

from typing import Annotated

from fastapi import APIRouter, Path, Query, status

from legacy_api.deps import DB
from legacy_api.schemas.garantias import ProveedorOut
from legacy_api.schemas.maestros import (
    MAX_INT,
    MAX_SMALLINT,
    CabeceraIn,
    CabeceraOut,
    CabeceraPatch,
    LineaIn,
    LineaOut,
    LineaPatch,
    ProveedoresPagina,
    ProveedorIn,
    ProveedorPatch,
)
from shared.db.models import LineaModel
from shared.repositories import cabecera_repository as cabeceras
from shared.repositories import linea_repository as lineas
from shared.repositories.garantias import proveedor_repository as proveedores

router = APIRouter(prefix="/maestros", tags=["maestros"])

IdEntero = Annotated[int, Path(ge=1, le=MAX_INT)]
IdCabecera = Annotated[int, Path(ge=1, le=MAX_SMALLINT)]


def _linea(linea: LineaModel, cabecera: str) -> LineaOut:
    return LineaOut(
        IDLinea=linea.IDLinea,
        Numero=linea.Numero,
        IDCabecera=linea.IDCabecera,
        Cabecera=cabecera,
        Cantidad=linea.Cantidad,
        InternosDesde=linea.InternosDesde,
        InternosHasta=linea.InternosHasta,
        FechaActualizado=linea.FechaActualizado,
    )


# ---------------------------------------------------------------- proveedores
@router.get("/proveedores", response_model=ProveedoresPagina)
def listar_proveedores(
    db: DB,
    buscar: Annotated[str | None, Query(max_length=120)] = None,
    activo: bool | None = None,
    page: Annotated[int, Query(ge=1, le=10_000)] = 1,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
):
    items, total = proveedores.paginar(
        db, buscar_texto=buscar, activo=activo, limite=limit, offset=(page - 1) * limit
    )
    return {"items": items, "total": total}


@router.get("/proveedores/siguiente-codigo")
def siguiente_codigo_proveedor(db: DB) -> dict[str, int]:
    return {"Codigo": proveedores.siguiente_codigo(db)}


@router.post(
    "/proveedores", response_model=ProveedorOut, status_code=status.HTTP_201_CREATED
)
def crear_proveedor(body: ProveedorIn, db: DB):
    return proveedores.crear(db, body.model_dump())


@router.patch("/proveedores/{id_proveedor}", response_model=ProveedorOut)
def actualizar_proveedor(id_proveedor: IdEntero, body: ProveedorPatch, db: DB):
    return proveedores.actualizar(db, id_proveedor, body.model_dump(exclude_unset=True))


@router.delete("/proveedores/{id_proveedor}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_proveedor(id_proveedor: IdEntero, db: DB):
    proveedores.borrar(db, id_proveedor)


# ---------------------------------------------------------------- cabeceras
@router.get("/cabeceras", response_model=list[CabeceraOut])
def listar_cabeceras(db: DB):
    return cabeceras.listar(db)


@router.post(
    "/cabeceras", response_model=CabeceraOut, status_code=status.HTTP_201_CREATED
)
def crear_cabecera(body: CabeceraIn, db: DB):
    return cabeceras.crear(db, body.model_dump())


@router.patch("/cabeceras/{id_cabecera}", response_model=CabeceraOut)
def actualizar_cabecera(id_cabecera: IdCabecera, body: CabeceraPatch, db: DB):
    return cabeceras.actualizar(db, id_cabecera, body.model_dump(exclude_unset=True))


# ---------------------------------------------------------------- líneas
@router.get("/lineas", response_model=list[LineaOut])
def listar_lineas(
    db: DB, cabecera: Annotated[int | None, Query(ge=1, le=MAX_SMALLINT)] = None
):
    return [_linea(linea, nombre) for linea, nombre in lineas.listar(db, cabecera)]


@router.post("/lineas", response_model=LineaOut, status_code=status.HTTP_201_CREATED)
def crear_linea(body: LineaIn, db: DB):
    return _linea(*lineas.crear(db, body.model_dump()))


@router.patch("/lineas/{id_linea}", response_model=LineaOut)
def actualizar_linea(id_linea: IdEntero, body: LineaPatch, db: DB):
    return _linea(*lineas.actualizar(db, id_linea, body.model_dump(exclude_unset=True)))


@router.delete("/lineas/{id_linea}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_linea(id_linea: IdEntero, db: DB):
    lineas.borrar(db, id_linea)
