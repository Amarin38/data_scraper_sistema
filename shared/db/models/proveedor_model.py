from datetime import datetime

from sqlalchemy import DateTime, String, UniqueConstraint, func
from sqlalchemy.orm import (
    Mapped,
    mapped_column,
)

from shared.db.session import dbbase


class ProveedorModel(dbbase):
    __tablename__ = "proveedor"

    IDProveedor: Mapped[int] = mapped_column(primary_key=True)
    Codigo: Mapped[str] = mapped_column(String(20))
    Nombre: Mapped[str] = mapped_column(String(50))
    Actualizado: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    __table_args__ = (UniqueConstraint(Codigo, Nombre),)
