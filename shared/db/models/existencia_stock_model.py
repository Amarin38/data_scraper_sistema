from datetime import date
from decimal import Decimal

from sqlalchemy import (
    DECIMAL,
    Date,
    ForeignKey,
    SmallInteger,
    UniqueConstraint,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from shared.core.enums import CabecerasEnum

from .. import dbbase


class ExistenciaStockModel(dbbase):
    __tablename__ = "existencia_stock"

    IDRepuesto: Mapped[int] = mapped_column(
        ForeignKey("repuesto.IDRepuesto"), primary_key=True
    )
    Cabecera: Mapped[str] = mapped_column(
        SAEnum(CabecerasEnum, values_callable=lambda x: [e.value for e in x]),
        primary_key=True,
    )
    Stock: Mapped[Decimal | None] = mapped_column(DECIMAL(10, 2))
    FechaExistencia: Mapped[date] = mapped_column(Date)
    UltimoConsumo: Mapped[date | None] = mapped_column(Date)
    Consumo12Meses: Mapped[Decimal | None] = mapped_column(DECIMAL(12, 2))
    MesesConDatos: Mapped[int | None] = mapped_column(SmallInteger)

    __table_args__ = (
        UniqueConstraint(
            "IDRepuesto", "Cabecera", name="uq_existencia_repuesto_cabecera"
        ),
    )
