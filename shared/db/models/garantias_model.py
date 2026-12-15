from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, SmallInteger, String
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from shared.core.enums import CabecerasEnum, EstadoResolucionEnum
from shared.db.session import dbbase


class GarantiaModel(dbbase):
    __tablename__ = "garantia"

    IDGarantias: Mapped[int] = mapped_column(primary_key=True)
    IDRepuesto: Mapped[int | None] = mapped_column(ForeignKey("repuesto.IDRepuesto"))
    IDProveedor: Mapped[int] = mapped_column(ForeignKey("proveedor.IDProveedor"))
    FechaColocado: Mapped[date | None] = mapped_column(Date)
    FechaIngreso: Mapped[date | None] = mapped_column(Date)
    FechaRecepcion: Mapped[date | None] = mapped_column(Date)
    FechaEntradaProveedor: Mapped[date | None] = mapped_column(Date)
    FechaRetornoProveedor: Mapped[date | None] = mapped_column(Date)
    Cabecera: Mapped[CabecerasEnum | None] = mapped_column(
        SAEnum(CabecerasEnum, values_callable=lambda x: [e.value for e in x])
    )
    Email: Mapped[str | None] = mapped_column(String(50))
    Legajo: Mapped[str | None] = mapped_column(String(5))
    Linea: Mapped[int | None] = mapped_column(SmallInteger)
    Interno: Mapped[int | None] = mapped_column(SmallInteger)
    Cantidad: Mapped[int | None] = mapped_column(Integer)
    Detalle: Mapped[str | None] = mapped_column(String(200))
    CodigoProvedor: Mapped[str | None] = mapped_column(String(30))
    EstadoResolucion: Mapped[EstadoResolucionEnum | None] = mapped_column(
        SAEnum(EstadoResolucionEnum, values_callable=lambda x: [e.value for e in x])
    )
    MotivoResolucion: Mapped[str | None] = mapped_column(String(200))
