import uuid
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime
from typing import TypedDict

from sqlalchemy import and_, exists, func, or_, select
from sqlalchemy.orm import Session, selectinload

from shared.core.enums import (
    CabecerasGarantiaEnum,
    EstadoGarantiaEnum,
    SeccionEnum,
    TipoAvisoEnum,
    TipoFechaEnum,
)
from shared.core.enums import (
    CategoriaResolucionEnum as C,
)
from shared.db.models import UsuarioModel
from shared.db.models.garantias import (
    CodigoResolucionModel,
    GarantiaEnvioModel,
    GarantiaItemModel,
    GarantiaModel,
    GarantiaResolucionModel,
)
from shared.db.models.repuesto_model import RepuestoModel
from shared.repositories import aviso_repository as avisos
from shared.repositories import numerador_repository as numerador
from shared.repositories.garantias import codigo_resolucion_repository as codigos
from shared.repositories.garantias import proveedor_repository as proveedores

from .comun import Conflicto, Invalido, guardar, hoy_local, primero

# estado por categoría del código de resolución
ANIOS_COLOCACION = 2  # la fecha de colocación puede ir hasta 2 años atrás

PENDIENTES = (C.PENDIENTE,)
RESUELTAS = (C.RECONOCIDA,)
RECHAZADAS = (C.NO_RECONOCIDA,)
ANULADAS = (C.ANULADA,)
SIN_FALLAS = (C.SIN_FALLA,)

_FECHAS_RESOLUCION = {
    TipoFechaEnum.RECEPCION: GarantiaResolucionModel.FechaRecepcion,
    TipoFechaEnum.RETIRO: GarantiaResolucionModel.FechaRetiroProveedor,
    TipoFechaEnum.ENTREGA: GarantiaResolucionModel.FechaEntregaProveedor,
}


@dataclass(frozen=True)
class FiltroGarantias:
    """Filtros de la lista. Los de repuesto se cumplen todos en un mismo ítem."""

    id_usuario: int | None = None  # solo las de ese usuario (pañol)
    id_garantia: int | None = None
    cabecera: CabecerasGarantiaEnum | None = None
    pendientes: EstadoGarantiaEnum | None = None
    fecha: TipoFechaEnum = TipoFechaEnum.INGRESO  # a qué fecha se aplican desde/hasta
    desde: datetime | None = None
    hasta: datetime | None = None  # exclusivo
    id_item: int | None = None  # IDGarantiaItem: la fila de ese repuesto en la garantía
    id_viejo: int | None = None  # IDsViejos: ID del sistema anterior
    repuesto: str | None = None  # código (115.14, 115.1…) o descripción
    legajo: str | None = None  # contiene (sin distinguir mayúsculas)
    interno: int | None = None
    linea: int | None = None
    falla: str | None = None
    proveedor: str | None = None  # nombre o código


class GarantiaResumen(TypedDict):
    IDGarantia: int
    FechaIngreso: datetime
    Cabecera: CabecerasGarantiaEnum | None
    Legajo: str | None
    Resultados: dict[int, int]  # IDCodigo → repuestos
    Mails: dict[str, int]  # {Enviados, Fallidos}
    Coinciden: (
        list[int] | None
    )  # ítems que cumplen los filtros de repuesto (None: sin esos filtros)


def obtener(db: Session, id_garantia: int) -> GarantiaModel:
    consulta = _con_detalle().where(GarantiaModel.IDGarantia == id_garantia)
    return primero(db, consulta, "Garantía")


def crear(
    db: Session,
    *,
    id_usuario: int,
    items: list[dict],
    legajo: str | None = None,
    clave_envio: uuid.UUID | None = None,
) -> tuple[GarantiaModel, bool]:
    """Guarda el envío: garantía + ítems + resoluciones en EN_CURSO + avisos
    para los revisores, todo o nada.

    Devuelve (garantía, creada). Si la clave de envío ya existe (doble clic,
    reintento), devuelve la que ya estaba con creada=False.
    """
    if not items:
        raise Invalido("La garantía no tiene repuestos")

    hoy = hoy_local()
    if any(i.get("FechaColocadoDesde") and i["FechaColocadoDesde"] > hoy for i in items):
        raise Invalido("La fecha de colocación no puede ser futura")
    if any(
        i.get("FechaColocadoHasta")
        and not i["FechaColocadoDesde"] <= i["FechaColocadoHasta"] <= hoy
        for i in items
    ):
        raise Invalido("«Colocado hasta» tiene que estar entre «Colocado desde» y hoy")
    minimo = _hace_anios(hoy, ANIOS_COLOCACION)
    if any(i.get("FechaColocadoDesde") and i["FechaColocadoDesde"] < minimo for i in items):
        raise Invalido(f"La fecha de colocación no puede tener más de {ANIOS_COLOCACION} años")

    if clave_envio is not None:
        previa = _buscar_por_clave(db, clave_envio, id_usuario)
        if previa is not None:
            return previa, False

    with guardar(
        db,
        duplicado="La garantía ya se estaba guardando",
        sin_referencia="Algún repuesto no existe",
        fuera_de_rango="Cantidad o legajo fuera de rango",
    ):
        # números sin huecos: si algo falla, el rollback los devuelve
        id_garantia = numerador.reservar(db, "garantia")
        primer_item = numerador.reservar(db, "garantia_item", len(items))
        inicial = codigos.id_inicial(db)  # P-1
        garantia = GarantiaModel(
            IDGarantia=id_garantia,
            IDUsuario=id_usuario,
            Legajo=legajo,
            ClaveEnvio=clave_envio,
            items=[
                _nuevo_item(datos, primer_item + n, inicial) for n, datos in enumerate(items)
            ],
        )
        db.add(garantia)
        db.flush()
        avisos.crear_para_seccion(
            db,
            TipoAvisoEnum.GARANTIA_NUEVA,
            id_garantia,
            SeccionEnum.GARANTIAS_REVISION,
        )
    return obtener(db, id_garantia), True


def listar(
    db: Session, filtro: FiltroGarantias, *, limite: int = 50, offset: int = 0
) -> tuple[list[GarantiaResumen], int]:
    """Resumen de garantías (sin ítems), más nuevas primero.

    Cada una trae cuántos repuestos hay en cada resultado; el detalle va por obtener().
    """
    filtros = _filtros(filtro)

    total = db.execute(
        select(func.count()).select_from(GarantiaModel).where(*filtros)
    ).scalar_one()

    filas = db.execute(
        select(
            GarantiaModel.IDGarantia,
            GarantiaModel.FechaIngreso,
            GarantiaModel.Legajo,
            UsuarioModel.Cabecera,
        )
        .join(UsuarioModel, UsuarioModel.IDUsuario == GarantiaModel.IDUsuario)
        .where(*filtros)
        .order_by(GarantiaModel.FechaIngreso.desc(), GarantiaModel.IDGarantia.desc())
        .limit(limite)
        .offset(offset)
    ).all()

    conteos: dict[int, dict[int, int]] = defaultdict(dict)
    ids = [f.IDGarantia for f in filas]
    if ids:
        for id_garantia, resultado, cantidad in db.execute(
            select(
                GarantiaItemModel.IDGarantia,
                GarantiaResolucionModel.IDCodigo,
                func.count(),
            )
            .join(
                GarantiaResolucionModel,
                GarantiaResolucionModel.IDGarantiaItem
                == GarantiaItemModel.IDGarantiaItem,
            )
            .where(GarantiaItemModel.IDGarantia.in_(ids))
            .group_by(GarantiaItemModel.IDGarantia, GarantiaResolucionModel.IDCodigo)
        ):
            conteos[id_garantia][resultado] = cantidad

    # mails al pañol: enviados (sin error pendiente) y fallidos
    mails: dict[int, dict[str, int]] = {}
    if ids:
        r = GarantiaResolucionModel
        for id_garantia, enviados, fallidos in db.execute(
            select(
                GarantiaItemModel.IDGarantia,
                func.count(r.MailEnviado).filter(r.MailError.is_(None)),
                func.count(r.MailError),
            )
            .join(r, r.IDGarantiaItem == GarantiaItemModel.IDGarantiaItem)
            .where(GarantiaItemModel.IDGarantia.in_(ids))
            .group_by(GarantiaItemModel.IDGarantia)
        ):
            mails[id_garantia] = {"Enviados": enviados, "Fallidos": fallidos}

    # con filtros de repuesto: qué ítems de cada garantía los cumplen
    coinciden: dict[int, list[int]] | None = None
    condiciones = _condiciones_item(filtro)
    if condiciones and ids:
        coinciden = defaultdict(list)
        for id_garantia, id_item in db.execute(
            select(GarantiaItemModel.IDGarantia, GarantiaItemModel.IDGarantiaItem)
            .where(GarantiaItemModel.IDGarantia.in_(ids), *condiciones)
            .order_by(GarantiaItemModel.IDGarantiaItem)
        ):
            coinciden[id_garantia].append(id_item)

    resumenes: list[GarantiaResumen] = [
        {
            "IDGarantia": f.IDGarantia,
            "FechaIngreso": f.FechaIngreso,
            "Cabecera": f.Cabecera,
            "Legajo": f.Legajo,
            "Resultados": conteos[f.IDGarantia],
            "Coinciden": None if coinciden is None else coinciden[f.IDGarantia],
            "Mails": mails.get(f.IDGarantia, {"Enviados": 0, "Fallidos": 0}),
        }
        for f in filas
    ]
    return resumenes, total


def buscar_repuestos(db: Session, texto: str, limite: int = 1000) -> list[dict]:
    """Para el buscador del pañol: por descripción o por código (115.14, 115.1…, 115)."""
    familia = func.ltrim(RepuestoModel.Familia, "0")
    articulo = func.ltrim(RepuestoModel.Articulo, "0")
    filas = db.execute(
        select(
            RepuestoModel.IDRepuesto,
            familia.label("f"),
            articulo.label("a"),
            RepuestoModel.Descripcion,
        )
        .where(_condicion_repuesto(texto))
        .order_by(RepuestoModel.Familia, RepuestoModel.Articulo)
        .limit(limite)
    ).all()
    return [
        {
            "IDRepuesto": r.IDRepuesto,
            "Codigo": f"{r.f or '0'}.{r.a or '0'}",
            "Descripcion": r.Descripcion,
        }
        for r in filas
    ]


# ------------------------------------------------------------------ internos


def _condicion_repuesto(texto: str):
    """Código (115.14, 115.1…, 115) o descripción. La usan el buscador y el filtro."""
    texto = texto.strip()
    familia = func.ltrim(RepuestoModel.Familia, "0")
    articulo = func.ltrim(RepuestoModel.Articulo, "0")

    partes = texto.split(".")
    if (
        len(partes) == 2
        and partes[0].isdigit()
        and (partes[1].isdigit() or partes[1] == "")
    ):
        condicion = familia == (partes[0].lstrip("0") or "0")
        if partes[1]:
            condicion = and_(
                condicion, articulo.startswith(partes[1].lstrip("0") or "0")
            )
        return condicion
    if texto.isdigit():
        return or_(
            familia == (texto.lstrip("0") or "0"),
            RepuestoModel.Descripcion.icontains(texto, autoescape=True),
        )
    return RepuestoModel.Descripcion.icontains(texto, autoescape=True)


def _condicion_proveedor(texto: str):
    """La misma regla que el buscador de proveedores."""
    return proveedores.condicion_busqueda(texto)


def _con_detalle():
    """Garantía con usuario, ítems, repuesto, resolución y proveedores, sin N+1."""
    return select(GarantiaModel).options(
        selectinload(GarantiaModel.usuario),
        selectinload(GarantiaModel.items).options(
            selectinload(GarantiaItemModel.repuesto),
            selectinload(GarantiaItemModel.resolucion),
            selectinload(GarantiaItemModel.envios).selectinload(
                GarantiaEnvioModel.proveedor
            ),
        ),
    )


def _nuevo_item(datos: dict, id_item: int, id_codigo: int) -> GarantiaItemModel:
    """Cada ítem nace con su número y su resolución en EN_CURSO."""
    return GarantiaItemModel(
        IDGarantiaItem=id_item, **datos, resolucion=GarantiaResolucionModel(IDCodigo=id_codigo)
    )


def _buscar_por_clave(
    db: Session, clave: uuid.UUID, id_usuario: int
) -> GarantiaModel | None:
    fila = db.execute(
        select(GarantiaModel.IDGarantia, GarantiaModel.IDUsuario).where(
            GarantiaModel.ClaveEnvio == clave
        )
    ).first()
    if fila is None:
        return None
    if fila.IDUsuario != id_usuario:
        raise Conflicto("Clave de envío repetida")
    return obtener(db, fila.IDGarantia)


def _tiene_base():
    return exists().where(
        GarantiaItemModel.IDGarantia == GarantiaModel.IDGarantia,
        GarantiaResolucionModel.IDGarantiaItem == GarantiaItemModel.IDGarantiaItem,
        CodigoResolucionModel.IDCodigo == GarantiaResolucionModel.IDCodigo,
    )


def _tiene_pendientes():
    """La garantía tiene al menos un ítem en EN_CURSO o FACTURADO."""
    return _tiene_base().where(CodigoResolucionModel.Categoria.in_(PENDIENTES))


def _tiene_resueltas():
    return _tiene_base().where(CodigoResolucionModel.Categoria.in_(RESUELTAS))


def _tiene_anuladas():
    return _tiene_base().where(CodigoResolucionModel.Categoria.in_(ANULADAS))


# filtro de Estado → categorías del código de resolución del ítem
_CATEGORIAS_ESTADO = {
    EstadoGarantiaEnum.PENDIENTE: PENDIENTES,
    EstadoGarantiaEnum.RESUELTA: RESUELTAS,
    EstadoGarantiaEnum.RECHAZADA: RECHAZADAS,
    EstadoGarantiaEnum.ANULADA: ANULADAS,
    EstadoGarantiaEnum.SIN_FALLA: SIN_FALLAS,
}


def _condiciones_item(f: FiltroGarantias) -> list:
    """Condiciones sobre un repuesto de la garantía (todas en el mismo ítem).
    También arman `Coinciden`: al abrir la garantía se ven solo esos ítems."""
    c = []
    categorias = _CATEGORIAS_ESTADO.get(f.pendientes)
    if categorias:
        c.append(
            GarantiaItemModel.resolucion.has(
                GarantiaResolucionModel.IDCodigo.in_(
                    select(CodigoResolucionModel.IDCodigo).where(
                        CodigoResolucionModel.Categoria.in_(categorias)
                    )
                )
            )
        )
    if f.id_item is not None:
        c.append(GarantiaItemModel.IDGarantiaItem == f.id_item)
    if f.id_viejo is not None:
        c.append(GarantiaItemModel.IDsViejos == f.id_viejo)
    if f.repuesto:
        c.append(GarantiaItemModel.repuesto.has(_condicion_repuesto(f.repuesto)))
    if f.interno is not None:
        c.append(GarantiaItemModel.Interno == f.interno)
    if f.linea is not None:
        c.append(GarantiaItemModel.Linea == f.linea)
    if f.falla:
        c.append(GarantiaItemModel.Detalle.icontains(f.falla.strip(), autoescape=True))
    if f.proveedor:
        c.append(
            GarantiaItemModel.envios.any(
                GarantiaEnvioModel.proveedor.has(_condicion_proveedor(f.proveedor))
            )
        )
    columna = _FECHAS_RESOLUCION.get(f.fecha)
    if columna is not None and (f.desde or f.hasta):
        rango = []
        if f.desde is not None:
            rango.append(columna >= f.desde.date())
        if f.hasta is not None:
            rango.append(columna < f.hasta.date())
        c.append(GarantiaItemModel.resolucion.has(and_(*rango)))
    return c


def _filtros(f: FiltroGarantias) -> list:
    filtros = []
    if f.id_usuario is not None:
        filtros.append(GarantiaModel.IDUsuario == f.id_usuario)
    if f.id_garantia is not None:
        filtros.append(GarantiaModel.IDGarantia == f.id_garantia)
    if f.legajo:
        filtros.append(GarantiaModel.Legajo.icontains(f.legajo.strip(), autoescape=True))
    if f.cabecera is not None:
        filtros.append(GarantiaModel.usuario.has(UsuarioModel.Cabecera == f.cabecera))
    if f.fecha == "ingreso":
        if f.desde is not None:
            filtros.append(GarantiaModel.FechaIngreso >= f.desde)
        if f.hasta is not None:
            filtros.append(GarantiaModel.FechaIngreso < f.hasta)
    item = _condiciones_item(f)
    if item:
        filtros.append(GarantiaModel.items.any(and_(*item)))
    return filtros


def _hace_anios(fecha: date, anios: int) -> date:
    """La misma fecha N años antes (el 29/2 pasa a 28/2)."""
    try:
        return fecha.replace(year=fecha.year - anios)
    except ValueError:
        return fecha.replace(year=fecha.year - anios, day=28)
