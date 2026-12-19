from datetime import date

from sqlalchemy import Boolean, Date, Integer, String, func, text
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from shared.db.session import dbbase


class ProveedorModel(dbbase):
    __tablename__ = "proveedor"

    IDProveedor: Mapped[int] = mapped_column(primary_key=True)
    Codigo: Mapped[int | None] = mapped_column(Integer, unique=True)
    RazonSocial: Mapped[str] = mapped_column(String(120), nullable=False)
    CUIT: Mapped[str | None] = mapped_column(String(13))
    Localidad: Mapped[str | None] = mapped_column(String(60))
    Mail: Mapped[str | None] = mapped_column(String(100))
    Telefono: Mapped[str | None] = mapped_column(String(20))
    FechaActualizado: Mapped[date] = mapped_column(Date, server_default=func.current_date())
    Activo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )
