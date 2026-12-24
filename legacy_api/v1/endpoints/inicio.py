import threading
from datetime import date
from time import monotonic
from typing import Annotated

from dateutil.relativedelta import relativedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, select

from legacy_api.auth import USUARIO
from legacy_api.deps import DB
from legacy_api.schemas.inicio_schema import (
    DatosRapidosOut,
    RepuestoBusquedaOut,
    RepuestoFijadoOut,
)
from legacy_api.v1.endpoints.usuario_preferencia import requiere_panel
from shared.core.constants import REPUESTOS_IMPORTACION, desde_1, hoy_mes
from shared.core.enums import CabecerasEnum
from shared.core.paneles import paneles_permitidos
from shared.db.models.estadisticas.prevision_model import PrevisionModel
from shared.db.models.existencia_stock_model import ExistenciaStockModel
from shared.db.models.ficha_stock_model import FichaStockModel
from shared.db.models.repuesto_model import RepuestoModel
from shared.db.views.consumo_mensual import t as cm
from shared.db.views.gasto_mensual import t as gm
from shared.db.views.gasto_mensual_deposito import t as gd
from shared.db.session import SessionLocal
from shared.repositories.repuesto_fijado_repository import RepuestoFijadoRepository

router = APIRouter(prefix="/inicio", tags=["inicio"])

ficha = FichaStockModel
repuestos = RepuestoModel
existencias = ExistenciaStockModel
prevision = PrevisionModel

_cache = {"t": 0.0, "datos": None}
TTL = 600
_refrescando = threading.Lock()


def _recalcular(esperar: bool = False) -> None:
    """Recalcula la caché con una sesión propia. Nunca hay dos recálculos a la vez:
    sin `esperar`, si ya hay uno en curso no hace nada; con `esperar`, aguarda a que
    termine y solo recalcula si sigue vacía."""
    if not _refrescando.acquire(blocking=esperar):
        return
    try:
        if esperar and _cache["datos"] is not None:
            return  # lo calculó otro hilo mientras esperábamos
        with SessionLocal() as db:
            _cache["datos"] = get_all(db)
            _cache["t"] = monotonic()
    finally:
        _refrescando.release()


def calentar_datos_rapidos() -> None:
    """Recalcula en un hilo aparte (arranque de la API o caché vencida)."""
    if not _refrescando.locked():
        threading.Thread(target=_recalcular, name="datos-rapidos", daemon=True).start()

# a qué panel del front pertenece cada clave de /datos-rapidos (para filtrar por permiso)
_PANEL_DE_CLAVE = {
    "mayor_stock": "gasto",
    "mayor_gasto": "gasto",
    "crit_sin_exist": "criticos",
    "importar": "importar",
    "importar_6": "importar",
    "importar_12": "importar",
    "gasto_cab_1": "gasto_cabeceras",
    "gasto_cab_12": "gasto_cabeceras",
    "gasto_cab_24": "gasto_cabeceras",
}


codigo_col = func.concat(repuestos.Familia, ".", repuestos.Articulo).label("Codigo")
consumo = func.sum(-ficha.Cantidad).label("Cantidad")


@router.get(
    "/datos-rapidos",
    response_model=DatosRapidosOut,
    status_code=200,
    summary="Devuelve los datos rápidos del sistema",
)
def get_datos_rapidos(user: USUARIO):
    # stale-while-revalidate: vencida, se responde con lo que hay y se recalcula atrás;
    # vacía (antes de que termine el calentamiento del arranque), se espera al cálculo
    if _cache["datos"] is None:
        _recalcular(esperar=True)
    elif monotonic() - _cache["t"] > TTL:  # type: ignore
        calentar_datos_rapidos()
    # la caché es global; cada usuario recibe vacíos los paneles que su rol no puede ver
    ok = paneles_permitidos(user.TipoUser)
    return {
        clave: (valor if _PANEL_DE_CLAVE[clave] in ok else [])
        for clave, valor in _cache["datos"].items()  # type: ignore
    }


def get_all(db: DB):
    return {
        "mayor_stock": get_mayor_stock(db),
        "mayor_gasto": get_mayor_gasto(db),
        "crit_sin_exist": get_crit_sin_exist(db),
        "importar": get_importaciones(db, 3),
        "importar_6": get_importaciones(db, 6),
        "importar_12": get_importaciones(db, 12),
        "gasto_cab_1": get_gasto_cabeceras(db, 1),
        "gasto_cab_12": get_gasto_cabeceras(db, 12),
        "gasto_cab_24": get_gasto_cabeceras(db, 24),
    }


def get_mayor_stock(db: DB):
    stmt = (
        select(
            cm.c.IDRepuesto,
            codigo_col,
            repuestos.Descripcion,
            cm.c.consumo.label("Cantidad"),
        )
        .join(repuestos, repuestos.IDRepuesto == cm.c.IDRepuesto)
        .where(cm.c.mes == desde_1)
        .order_by(cm.c.consumo.desc())
        .limit(10)
    )

    return [dict(r) for r in db.execute(stmt).mappings().all()]


def get_mayor_gasto(db: DB):
    stmt = (
        select(
            gm.c.IDRepuesto,
            codigo_col,
            repuestos.Descripcion,
            gm.c.gasto.label("Gasto"),
        )
        .join(repuestos, repuestos.IDRepuesto == gm.c.IDRepuesto)
        .where(gm.c.mes == desde_1)
        .order_by(gm.c.gasto.desc())
        .limit(10)
    )

    return [dict(r) for r in db.execute(stmt).mappings().all()]


def get_crit_sin_exist(db: DB):
    stmt = (
        select(
            existencias.IDRepuesto,
            codigo_col,
            repuestos.Descripcion,
            existencias.Stock,
        )
        .join(repuestos, repuestos.IDRepuesto == existencias.IDRepuesto)
        .where(
            existencias.Cabecera == CabecerasEnum.MEGABUS,
            func.coalesce(existencias.Stock, 0) == 0,
            repuestos.Critico,
        )
        .order_by(repuestos.Descripcion.desc())
    )

    return [dict(r) for r in db.execute(stmt).mappings().all()]


def get_importaciones(db: DB, meses: int = 3):
    ini = hoy_mes
    fin = ini + relativedelta(months=meses)
    prevista = (
        select(
            prevision.IDRepuesto,
            func.sum(prevision.Cantidad).label("Prevision"),
        )
        .where(
            prevision.Periodo >= ini,
            prevision.Periodo < fin,
        )
        .group_by(prevision.IDRepuesto)
        .subquery()
    )
    stock = func.coalesce(existencias.Stock, 0)
    falta = prevista.c.Prevision - stock

    stmt = (
        select(
            repuestos.IDRepuesto,
            codigo_col,
            repuestos.Descripcion,
            prevista.c.Prevision,
            stock.label("Stock"),
            falta.label("Faltante"),
        )
        .join(prevista, prevista.c.IDRepuesto == repuestos.IDRepuesto)
        .outerjoin(
            existencias,
            and_(
                existencias.IDRepuesto == repuestos.IDRepuesto,
                existencias.Cabecera == CabecerasEnum.MEGABUS,
            ),
        )
        .where(
            falta > 0,
            codigo_col.in_(REPUESTOS_IMPORTACION),
        )
        .order_by(falta.desc())
    )
    return [dict(r) for r in db.execute(stmt).mappings().all()]


def get_gasto_cabeceras(db: DB, meses: int):
    """Gasto por depósito en los últimos `meses` meses completos (sin el mes en curso)."""
    ini = hoy_mes - relativedelta(months=meses)
    gasto = func.sum(gd.c.gasto)
    stmt = (
        select(gd.c.Deposito, gasto.label("Gasto"))
        .where(
            gd.c.mes >= ini,
            gd.c.mes < hoy_mes,
            gd.c.Deposito != CabecerasEnum.MEGABUS.value,
        )
        .group_by(gd.c.Deposito)
        .having(gasto > 0)
        .order_by(gasto.desc())
    )
    return [dict(r) for r in db.execute(stmt).mappings().all()]


@router.get(
    "/fijados",
    response_model=list[RepuestoFijadoOut],
    dependencies=[Depends(requiere_panel("fijados"))],
)
def listar_fijados(
    db: DB,
    user: USUARIO,
    desde: Annotated[int | None, Query(ge=2000, le=2100)] = None,
    hasta: Annotated[int | None, Query(ge=2000, le=2100)] = None,
):
    anio = date.today().year
    desde = anio - 2 if desde is None else desde
    hasta = anio - 1 if hasta is None else hasta
    if desde > hasta:
        raise HTTPException(422, "desde no puede ser mayor que hasta")
    return RepuestoFijadoRepository().listar(db, user.IDUsuario, desde, hasta)


@router.get(
    "/fijados/buscar",
    response_model=list[RepuestoBusquedaOut],
    dependencies=[Depends(requiere_panel("fijados"))],
)
def buscar_para_fijar(
    db: DB,
    _: USUARIO,
    q: Annotated[str, Query(min_length=2, max_length=60)],
):
    return RepuestoFijadoRepository().buscar(db, q.strip())


@router.put(
    "/fijados/{id_repuesto}",
    status_code=204,
    dependencies=[Depends(requiere_panel("fijados"))],
)
def fijar(id_repuesto: int, db: DB, user: USUARIO):
    if not RepuestoFijadoRepository().fijar(db, user.IDUsuario, id_repuesto):
        raise HTTPException(404, "Repuesto inexistente")


@router.delete(
    "/fijados/{id_repuesto}",
    status_code=204,
    dependencies=[Depends(requiere_panel("fijados"))],
)
def desfijar(id_repuesto: int, db: DB, user: USUARIO):
    RepuestoFijadoRepository().desfijar(db, user.IDUsuario, id_repuesto)
