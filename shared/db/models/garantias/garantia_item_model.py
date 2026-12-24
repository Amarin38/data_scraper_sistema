from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from shared.db.session import dbbase

if TYPE_CHECKING:
    from shared.db.models.repuesto_model import RepuestoModel

    from .garantia_envio_model import GarantiaEnvioModel
    from .garantia_model import GarantiaModel
    from .garantia_resolucion_model import GarantiaResolucionModel
    from .proveedor_model import ProveedorModel


class GarantiaItemModel(dbbase):
    """Un repuesto dentro del envío. Inmutable."""

    __tablename__ = "garantia_item"
    __table_args__ = (
        Index(
            "ix_garantia_item_garantia", "IDGarantia"
        ),  # Postgres no indexa las FK solo
        Index("ix_garantia_item_repuesto", "IDRepuesto"),  # estadísticas por repuesto
        CheckConstraint('"Cantidad" > 0', name="ck_garantia_item_cantidad"),
    )

    IDGarantiaItem: Mapped[int] = mapped_column(primary_key=True)
    IDGarantia: Mapped[int] = mapped_column(
        ForeignKey("garantia.IDGarantia"), nullable=False
    )
    IDRepuesto: Mapped[int] = mapped_column(
        ForeignKey("repuesto.IDRepuesto"), nullable=False
    )
    Cantidad: Mapped[int] = mapped_column(Integer, nullable=False)
    Linea: Mapped[int | None] = mapped_column(Integer)
    Interno: Mapped[int | None] = mapped_column(Integer)
    FechaColocadoDesde: Mapped[date | None] = mapped_column(Date)
    FechaColocadoHasta: Mapped[date | None] = mapped_column(Date)
    IDsViejos: Mapped[int | None] = mapped_column()  # ID del sistema anterior (se puede repetir)
    Detalle: Mapped[str | None] = mapped_column(Text)
    IDPlanilla: Mapped[int | None] = mapped_column(
        Integer, unique=True
    )  # fila de la planilla corregida

    garantia: Mapped[GarantiaModel] = relationship(back_populates="items")
    repuesto: Mapped[RepuestoModel] = relationship(viewonly=True)
    resolucion: Mapped[GarantiaResolucionModel] = relationship(back_populates="item")
    envios: Mapped[list[GarantiaEnvioModel]] = relationship(back_populates="item")

    @property
    def Proveedores(self) -> list[ProveedorModel]:
        """Para la API: los proveedores que intervinieron en el ítem."""
        return [envio.proveedor for envio in self.envios]
