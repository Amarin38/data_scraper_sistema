import re
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from legacy_api.deps import DB
from legacy_api.exports import exportacion, limpiar_nombre
from legacy_api.schemas.comparador import (
    FichasFiltrosIn,
    FichasIn,
    ResumenRepuestoOut,
)
from legacy_api.schemas.ficha_stock_schema import FichaStockOut, FichaStockPaginadoOut
from legacy_api.schemas.repuesto_schema import RepuestoOffsetOut
from pipeline.compute.prevision import ComputePrevision
from shared.core.enums import FormatoEnum
from shared.repositories.comparador_repository import ComparadorRepository
from shared.repositories.estadisticas import (
    DuracionRepuestosRepository,
    IndiceConsumoRepository,
    PrevisionRepository,
)
from shared.repositories.existencia_stock_repository import (
    DEPOSITO_EXISTENCIA,
    MIN_MESES_CON_DATOS,
    ExistenciaStockRepository,
    rango_meses,
)
from shared.repositories.ficha_stock_repository import FichaStockRepository
from shared.repositories.repuesto_repository import RepuestoRepository

router = APIRouter(prefix="/comparador", tags=["comparador"])
repo_repuesto = RepuestoRepository()
repo_existencia = ExistenciaStockRepository()
repo_prevision = PrevisionRepository()
repo_duracion = DuracionRepuestosRepository()
repo_indice = IndiceConsumoRepository()
repo_comparador = ComparadorRepository()
calculo_prevision = ComputePrevision()

MAX_RESUMEN = 4
# mismos valores por defecto que la página Repuestos: demanda de 12 meses, mínimo 1 y máximo 2 meses
MESES_MIN = 1
MESES_MAX = 2
ES_CODIGO = re.compile(r"^\d+(\.\d*)?$")  # igual que separarBusqueda del front
IDS = r"^\d{1,9}(,\d{1,9}){0,3}$"  # de 1 a 4 ids, cada uno de hasta 9 dígitos


def _minmax() -> dict:
    ini, fin, n = rango_meses(None, None)
    return {
        "ini": ini,
        "fin": fin,
        "n": n,
        "meses_min": MESES_MIN,
        "meses_max": MESES_MAX,
        "min_datos": min(MIN_MESES_CON_DATOS, max(1, n // 2)),
        "deposito": DEPOSITO_EXISTENCIA,
    }


def _previsto(serie: list[dict], n: int) -> float | None:
    prev = sorted(
        (f for f in serie if f["Tipo"] == "Prevision"), key=lambda f: f["Mes"]
    )
    if len(prev) < n:
        return None
    return float(sum(f["Cantidad"] for f in prev[:n]))


def _resumen(db, fila: dict) -> dict:
    id_repuesto = fila["IDRepuesto"]
    serie = repo_prevision.listar_por_repuesto(db, id_repuesto)
    indices = repo_indice.listar_por_repuesto(db, id_repuesto)
    return {
        **fila,
        "IndiceGlobal": indices[0]["IndiceGlobal"] if indices else None,
        "Previsto3": _previsto(serie, 3),
        "Previsto6": _previsto(serie, 6),
        "Previsto12": _previsto(serie, 12),
        "Cobertura": calculo_prevision.cobertura(db, id_repuesto, serie),
        "Duracion": repo_duracion.listar_por_repuesto(db, id_repuesto),
        "Serie": serie,
    }


@router.get(
    "/repuestos",
    response_model=RepuestoOffsetOut,
    summary="Busca repuestos por código o descripción (para elegir qué comparar).",
)
def buscar_repuestos(
    db: DB,
    buscar: Annotated[str, Query(min_length=1, max_length=60)],
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
):
    texto = buscar.strip()
    es_codigo = bool(ES_CODIGO.match(texto))
    return repo_repuesto.get_repuestos(
        db,
        None,
        None if es_codigo else texto,
        texto if es_codigo else None,
        False,
        limit,
        0,
    )


@router.get(
    "/resumen",
    response_model=list[ResumenRepuestoOut],
    summary="Resumen estadístico de hasta 4 repuestos, en el orden pedido.",
)
def resumen(
    db: DB,
    ids: Annotated[
        str, Query(pattern=IDS, description="IDRepuesto separados por coma (máx. 4)")
    ],
):
    pedidos = list(dict.fromkeys(int(i) for i in ids.split(",")))
    existencias = {
        f["IDRepuesto"]: f for f in repo_existencia.por_ids(db, pedidos, _minmax())
    }
    for i in pedidos:
        if i not in existencias:
            raise HTTPException(404, f"No existe el repuesto {i}")
    return [_resumen(db, existencias[i]) for i in pedidos]


@router.get(
    "/repuestos/ids",
    response_model=list[int],
    summary="IDs de los repuestos que cumplen los filtros (para agregarlos en bloque).",
)
def ids_por_filtro(
    db: DB,
    conjunto: str | None = None,
    descripcion: str | None = None,
    codigo: str | None = None,
    critico: bool = False,
):
    return repo_comparador.ids_por_filtro(db, conjunto, descripcion, codigo, critico)


repo_ficha = FichaStockRepository()

COLUMNAS_FICHA = [
    c for c in FichaStockOut.model_fields if c not in ("IDFichaStock", "IDRepuesto")
]


@router.post(
    "/fichas",
    response_model=FichaStockPaginadoOut,
    summary="Filas de la ficha de stock de varios repuestos.",
)
def fichas(db: DB, datos: FichasIn):
    return repo_ficha.get_ficha_por_ids(
        db,
        datos.ids,
        datos.deposito,
        datos.interno,
        datos.movimiento,
        datos.fecha_desde,
        datos.fecha_hasta,
        datos.limit,
        datos.cursor_valor,
        datos.cursor_id,
    )


@router.post("/fichas/exportar", summary="Exporta esas filas (xlsx, csv o json).")
def fichas_exportar(
    datos: FichasFiltrosIn,
    formato: FormatoEnum = FormatoEnum.CSV,
    nombre: str | None = None,
    validar: bool | None = False,
):
    stmt = repo_ficha.stmt_exportar_por_ids(
        datos.ids,
        datos.deposito,
        datos.interno,
        datos.movimiento,
        datos.fecha_desde,
        datos.fecha_hasta,
    )
    return exportacion(
        stmt,
        COLUMNAS_FICHA,
        formato,
        limpiar_nombre(nombre) or "comparador_fichas",
        validar=validar,
    )
