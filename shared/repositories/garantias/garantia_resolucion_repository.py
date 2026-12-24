from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session, selectinload

from shared.db.models.garantias import (
    CodigoResolucionModel,
    GarantiaEnvioModel,
    GarantiaItemModel,
    GarantiaResolucionModel,
)

from .comun import (
    Invalido,
    aplicar_cambios,
    buscar,
    controlar_version,
    guardar,
    hoy_local,
    primero,
)

CAMPOS_EDITABLES = frozenset(
    {
        "IDCodigo",
        "Motivo",
        "FechaRecepcion",
        "FechaRetiroProveedor",
        "FechaEntregaProveedor",
    }
)


def obtener(db: Session, id_item: int) -> GarantiaResolucionModel:
    consulta = (
        select(GarantiaResolucionModel)
        .options(
            selectinload(GarantiaResolucionModel.item)
            .selectinload(GarantiaItemModel.envios)
            .selectinload(GarantiaEnvioModel.proveedor)
        )
        .where(GarantiaResolucionModel.IDGarantiaItem == id_item)
    )
    return primero(db, consulta, "Ítem")


def actualizar(
    db: Session,
    id_item: int,
    *,
    version: int,
    cambios: dict,
    id_usuario: int,
    proveedores: list[int] | None = None,
) -> GarantiaResolucionModel:
    """Guarda lo que decide el revisor.

    version: la que leyó el cliente (bloqueo optimista).
    proveedores: lista completa de los que intervinieron; None = no tocarlos.
    """
    resolucion = buscar(db, GarantiaResolucionModel, id_item, "Ítem")
    controlar_version(resolucion, version)
    _controlar_codigo(db, resolucion, cambios)
    _controlar_fechas(resolucion, cambios)

    with guardar(db, sin_referencia="Proveedor o código de resolución inexistente"):
        aplicar_cambios(resolucion, cambios, CAMPOS_EDITABLES)
        resolucion.IDUsuario = id_usuario  # siempre hay UPDATE: la versión sube aunque solo cambien proveedores
        if proveedores is not None:
            _reemplazar_proveedores(db, id_item, set(proveedores))

    return obtener(db, id_item)


# ------------------------------------------------------------------ internos


def _valor_final(resolucion: GarantiaResolucionModel, cambios: dict, campo: str):
    """El valor que va a quedar: el que llega o, si no llega, el actual."""
    return cambios.get(campo, getattr(resolucion, campo))


def _controlar_codigo(
    db: Session, resolucion: GarantiaResolucionModel, cambios: dict
) -> None:
    """Un código nuevo tiene que existir y estar activo (el actual puede quedar aunque esté de baja)."""
    nuevo = cambios.get("IDCodigo")
    if nuevo is None or nuevo == resolucion.IDCodigo:
        return
    activo = db.scalar(
        select(CodigoResolucionModel.Activo).where(
            CodigoResolucionModel.IDCodigo == nuevo
        )
    )
    if activo is None:
        raise Invalido("Código de resolución inexistente")
    if not activo:
        raise Invalido("Ese código de resolución está dado de baja")


def _controlar_fechas(resolucion: GarantiaResolucionModel, cambios: dict) -> None:
    """Mismas reglas que el front (erroresFechas en formato.js)."""
    recepcion = _valor_final(resolucion, cambios, "FechaRecepcion")
    retiro = _valor_final(resolucion, cambios, "FechaRetiroProveedor")
    entrega = _valor_final(resolucion, cambios, "FechaEntregaProveedor")
    colocado = resolucion.item.FechaColocadoDesde

    hoy = hoy_local()
    for nombre, fecha in (
        ("recepción", recepcion),
        ("retiro", retiro),
        ("entrega", entrega),
    ):
        if fecha and fecha > hoy:
            raise Invalido(f"La fecha de {nombre} no puede ser futura")

    if recepcion and colocado and recepcion < colocado:
        raise Invalido("La recepción es anterior a la colocación del repuesto")
    if retiro and recepcion and retiro < recepcion:
        raise Invalido("El retiro es anterior a la recepción")
    if entrega and not retiro:
        raise Invalido("La entrega necesita la fecha de retiro")
    if entrega and retiro and entrega < retiro:
        raise Invalido("La entrega es anterior al retiro")


def _reemplazar_proveedores(db: Session, id_item: int, nuevos: set[int]) -> None:
    """Deja en garantia_envio exactamente los proveedores de `nuevos`."""
    db.execute(
        delete(GarantiaEnvioModel).where(
            GarantiaEnvioModel.IDGarantiaItem == id_item,
            GarantiaEnvioModel.IDProveedor.not_in(nuevos),
        )
    )
    if nuevos:
        filas = [{"IDGarantiaItem": id_item, "IDProveedor": p} for p in nuevos]
        db.execute(insert(GarantiaEnvioModel).values(filas).on_conflict_do_nothing())
