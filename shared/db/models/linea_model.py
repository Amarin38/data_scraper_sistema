from datetime import date

from sqlalchemy import (
    CheckConstraint,
    Date,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class LineaModel(dbbase):
    """Línea de colectivo de una cabecera. Una línea puede tener varios rangos de internos."""

    __tablename__ = "linea"
    __table_args__ = (
        UniqueConstraint("Numero", "IDCabecera", "InternosDesde"),
        CheckConstraint('"Cantidad" >= 0', name="linea_Cantidad_check"),
        CheckConstraint(
            '"InternosDesde" IS NULL OR "InternosHasta" IS NULL OR "InternosDesde" <= "InternosHasta"',
            name="linea_check",
        ),
        Index("ix_linea_cabecera", "IDCabecera"),
    )

    IDLinea: Mapped[int] = mapped_column(Integer, primary_key=True)
    Numero: Mapped[str] = mapped_column(String(10))
    IDCabecera: Mapped[int] = mapped_column(
        SmallInteger, ForeignKey("cabecera.IDCabecera")
    )
    Cantidad: Mapped[int | None] = mapped_column(Integer)
    InternosDesde: Mapped[int | None] = mapped_column(Integer)
    InternosHasta: Mapped[int | None] = mapped_column(Integer)
    FechaActualizado: Mapped[date] = mapped_column(
        Date, server_default=func.current_date()
    )
