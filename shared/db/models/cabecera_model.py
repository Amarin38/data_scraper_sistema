from datetime import date

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    Index,
    Integer,
    SmallInteger,
    String,
    false,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class CabeceraModel(dbbase):
    """Cabecera (depósito) de la empresa o externa. No se borra: se desactiva (`Activa`).
    La contraseña es texto plano a pedido: solo la devuelve la sección Maestros."""

    __tablename__ = "cabecera"
    __table_args__ = (
        CheckConstraint('"CochesTotales" >= 0', name="cabecera_CochesTotales_check"),
        Index("ix_cabecera_deposito", "Deposito"),
    )

    IDCabecera: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    Nombre: Mapped[str] = mapped_column(String(40), unique=True)
    Deposito: Mapped[int | None] = mapped_column(SmallInteger)  # puede repetirse
    Interno: Mapped[int | None] = mapped_column(Integer)
    Externa: Mapped[bool] = mapped_column(Boolean, server_default=false())
    CochesTotales: Mapped[int | None] = mapped_column(Integer)  # estimado
    Mail: Mapped[str | None] = mapped_column(String(100))
    Contrasena: Mapped[str | None] = mapped_column(String(100))
    Activa: Mapped[bool] = mapped_column(Boolean, server_default=true())
    FechaActualizado: Mapped[date] = mapped_column(
        Date, server_default=func.current_date()
    )
