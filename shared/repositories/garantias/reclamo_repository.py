"""Repuestos que cada proveedor retiró en garantía y no entregó, y registro de los reclamos."""

from dataclasses import dataclass
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from shared.db.models import UsuarioModel
from shared.db.models.garantias import (
    CodigoResolucionModel,
    GarantiaEnvioModel,
    GarantiaItemModel,
    GarantiaModel,
    GarantiaResolucionModel,
    ProveedorModel,
)
from shared.db.models.garantias.reclamo_proveedor_model import ReclamoProveedorModel
from shared.db.models.repuesto_model import RepuestoModel

from .comun import ZONA_AR, guardar

CODIGOS_RECLAMO = ("P-3", "GNR-5")  # En curso y Facturado


@dataclass(frozen=True)
class Pendiente:
    IDProveedor: int
    RazonSocial: str
    Mail: str | None
    IDGarantia: int
    IDGarantiaItem: int
    Familia: str
    Articulo: str
    Descripcion: str | None
    Cantidad: int
    Estado: str  # descripción del código: En curso, Facturado
    Retiro: date  # fecha de retiro del proveedor: desde ahí se cuentan los días
    Cabecera: str | None


def pendientes(db: Session, id_proveedor: int | None = None) -> list[Pendiente]:
    """Ítems En curso o Facturados con fecha de retiro, sin fecha de entrega y con al menos un proveedor
    activo asignado (un ítem con dos proveedores aparece en los dos reclamos)."""
    consulta = (
        select(
            ProveedorModel.IDProveedor,
            ProveedorModel.RazonSocial,
            ProveedorModel.Mail,
            GarantiaItemModel.IDGarantia,
            GarantiaItemModel.IDGarantiaItem,
            RepuestoModel.Familia,
            RepuestoModel.Articulo,
            RepuestoModel.Descripcion,
            GarantiaItemModel.Cantidad,
            CodigoResolucionModel.Descripcion.label("Estado"),
            GarantiaResolucionModel.FechaRetiroProveedor.label("Retiro"),
            UsuarioModel.Cabecera,
        )
        .select_from(GarantiaEnvioModel)
        .join(ProveedorModel, ProveedorModel.IDProveedor == GarantiaEnvioModel.IDProveedor)
        .join(GarantiaItemModel, GarantiaItemModel.IDGarantiaItem == GarantiaEnvioModel.IDGarantiaItem)
        .join(
            GarantiaResolucionModel,
            GarantiaResolucionModel.IDGarantiaItem == GarantiaItemModel.IDGarantiaItem,
        )
        .join(CodigoResolucionModel, CodigoResolucionModel.IDCodigo == GarantiaResolucionModel.IDCodigo)
        .join(GarantiaModel, GarantiaModel.IDGarantia == GarantiaItemModel.IDGarantia)
        .join(UsuarioModel, UsuarioModel.IDUsuario == GarantiaModel.IDUsuario)
        .join(RepuestoModel, RepuestoModel.IDRepuesto == GarantiaItemModel.IDRepuesto)
        .where(
            CodigoResolucionModel.Codigo.in_(CODIGOS_RECLAMO),
            GarantiaResolucionModel.FechaRetiroProveedor.is_not(None),  # el proveedor lo tiene
            GarantiaResolucionModel.FechaEntregaProveedor.is_(None),  # y todavía no lo devolvió
            ProveedorModel.Activo,
        )
        .order_by(ProveedorModel.IDProveedor, GarantiaResolucionModel.FechaRetiroProveedor)
    )
    if id_proveedor is not None:
        consulta = consulta.where(ProveedorModel.IDProveedor == id_proveedor)

    return [
        Pendiente(**{**f._asdict(), "Cabecera": getattr(f.Cabecera, "value", f.Cabecera)})
        for f in db.execute(consulta)
    ]


def ultimos_enviados(db: Session) -> dict[int, date]:
    """Fecha local del último reclamo que salió bien, por proveedor."""
    filas = db.execute(
        select(ReclamoProveedorModel.IDProveedor, func.max(ReclamoProveedorModel.Fecha))
        .where(ReclamoProveedorModel.Error.is_(None))
        .group_by(ReclamoProveedorModel.IDProveedor)
    )
    return {id_: fecha.astimezone(ZONA_AR).date() for id_, fecha in filas}


def registrar(
    db: Session, id_proveedor: int, *, destino: str | None, repuestos: int, error: str | None
) -> None:
    with guardar(db):
        db.add(
            ReclamoProveedorModel(
                IDProveedor=id_proveedor,
                Destino=(destino or None) and destino[:300],
                Repuestos=repuestos,
                Error=(error or None) and error[:300],
            )
        )
