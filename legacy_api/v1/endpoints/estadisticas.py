from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from legacy_api.deps import DB
from legacy_api.cache import cachear
from legacy_api.schemas.estadisticas_schema import (
    CoberturaOut,
    CochesReincidentesOut,
    DuracionCabecerasOut,
    DuracionRepuestosOut,
    EstacionalidadOut,
    IndiceConsumoOut,
    PrevisionOut,
)
from pipeline.compute.estacionalidad import estacionalidad
from pipeline.compute.prevision import ComputePrevision
from shared.repositories.estadisticas import (
    DuracionRepuestosRepository,
    IndiceConsumoRepository,
    PrevisionRepository,
)
from shared.repositories.ficha_stock_repository import FichaStockRepository

router = APIRouter(prefix="/estadisticas", tags=["estadisticas"])
repo_indice = IndiceConsumoRepository()
repo_prevision = PrevisionRepository()
repo_duraciones = DuracionRepuestosRepository()
repo_ficha = FichaStockRepository()
calculo_prevision = ComputePrevision()
DESDE_HISTORIAL = date(2000, 1, 1)


@router.get(
    "/indices-consumo/{id_repuesto}",
    response_model=list[IndiceConsumoOut],
    status_code=200,
    summary="Devuelve los indices de consumo de un repuesto.",
)
@cachear(list[IndiceConsumoOut])
def mostrar_indices(id_repuesto: int, db: DB):
    return repo_indice.listar_por_repuesto(db, id_repuesto)


## PREVISIONES
def _filas_prevision(db, id_repuesto, consumo_desde, consumo_hasta):
    if consumo_desde is None and consumo_hasta is None:
        return repo_prevision.listar_por_repuesto(db, id_repuesto)
    if consumo_desde and consumo_hasta and consumo_desde > consumo_hasta:
        raise HTTPException(422, "«desde» es posterior a «hasta»")
    return calculo_prevision.prevision_simulada(
        db, id_repuesto, consumo_desde, consumo_hasta
    )


@router.get(
    "/previsiones/{id_repuesto}",
    response_model=list[PrevisionOut],
    status_code=200,
    summary="Devuelve las previsiones de un repuesto (guardadas, o recalculadas si se pasa un rango de consumo).",
)
@cachear(list[PrevisionOut])
def mostrar_previsiones(
    id_repuesto: int,
    db: DB,
    consumo_desde: date | None = None,
    consumo_hasta: date | None = None,
):
    return _filas_prevision(db, id_repuesto, consumo_desde, consumo_hasta)


@router.get(
    "/previsiones/{id_repuesto}/cobertura",
    response_model=CoberturaOut,
    status_code=200,
    summary="Stock actual, stock objetivo a 3/6/12 meses y fecha estimada de agotamiento.",
)
@cachear(CoberturaOut)
def mostrar_cobertura(
    id_repuesto: int,
    db: DB,
    consumo_desde: date | None = None,
    consumo_hasta: date | None = None,
):
    filas = _filas_prevision(db, id_repuesto, consumo_desde, consumo_hasta)
    return calculo_prevision.cobertura(db, id_repuesto, filas)


@router.get(
    "/estacionalidad/{id_repuesto}",
    response_model=EstacionalidadOut,
    status_code=200,
    summary="Consumo mensual por año de un repuesto, índice por mes y patrón estacional (mismo período que la previsión).",
)
@cachear(EstacionalidadOut)
def mostrar_estacionalidad(
    id_repuesto: int,
    db: DB,
    consumo_desde: date | None = None,
    consumo_hasta: date | None = None,
):
    if consumo_desde and consumo_hasta and consumo_desde > consumo_hasta:
        raise HTTPException(422, "«desde» es posterior a «hasta»")
    desde = consumo_desde or DESDE_HISTORIAL
    if desde.day > 1:
        desde = (desde.replace(day=1) + timedelta(days=32)).replace(day=1)
    filas = db.execute(repo_ficha.get_serie_mensual(desde, id_repuesto)).all()
    return estacionalidad([(f.Periodo, f.Cantidad) for f in filas], consumo_hasta)


## -------------------------------------------------------------------------


@router.get(
    "/duracion-repuestos/{id_repuesto}",
    response_model=DuracionRepuestosOut,
    status_code=200,
    summary="Devuelve la duracion de un repuesto.",
)
@cachear(DuracionRepuestosOut)
def mostrar_duraciones(
    id_repuesto: int,
    db: DB,
    patentado_desde: date | None = None,
    patentado_hasta: date | None = None,
):
    return repo_duraciones.listar_por_repuesto(
        db, id_repuesto, patentado_desde, patentado_hasta
    )


@router.get(
    "/coches-reincidentes/{id_repuesto}",
    response_model=CochesReincidentesOut,
    status_code=200,
    summary="Devuelve los coches reincidentes dada la duración de los repuestos.",
)
@cachear(CochesReincidentesOut)
def mostrar_reincidentes(id_repuesto: int, db: DB):
    return repo_duraciones.listar_coches_reincidentes(db, id_repuesto)


@router.get(
    "/duracion-cabeceras/{id_repuesto}",
    response_model=DuracionCabecerasOut,
)
@cachear(DuracionCabecerasOut)
def mostrar_duracion_cabeceras(
    id_repuesto: int,
    db: DB,
    patentado_desde: date | None = None,
    patentado_hasta: date | None = None,
):
    return repo_duraciones.listar_por_cabecera(
        db, id_repuesto, patentado_desde, patentado_hasta
    )
