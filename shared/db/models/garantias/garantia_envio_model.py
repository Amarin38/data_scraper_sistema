from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship

from shared.db.session import dbbase

if TYPE_CHECKING:
    from shared.db.models.garantias import GarantiaItemModel, ProveedorModel


class GarantiaEnvioModel(dbbase):
    """Proveedor que intervino en el ítem (uno o varios por ítem)."""

    __tablename__ = "garantia_envio"
    __table_args__ = (Index("ix_garantia_envio_proveedor", "IDProveedor"),)

    IDGarantiaItem: Mapped[int] = mapped_column(
        ForeignKey("garantia_item.IDGarantiaItem"), primary_key=True
    )
    IDProveedor: Mapped[int] = mapped_column(
        ForeignKey("proveedor.IDProveedor"), primary_key=True
    )

    item: Mapped[GarantiaItemModel] = relationship(back_populates="envios")
    proveedor: Mapped[ProveedorModel] = relationship()
