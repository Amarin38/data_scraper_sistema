from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Index, Integer, SmallInteger, String, func
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class ReclamoProveedorModel(dbbase):
    """Un intento de reclamo por mail a un proveedor (los repuestos que le faltan devolver).
    Error NULL = enviado. El último enviado define cuándo toca el próximo."""

    __tablename__ = "reclamo_proveedor"
    __table_args__ = (Index("ix_reclamo_proveedor_prov_fecha", "IDProveedor", "Fecha"),)

    IDReclamo: Mapped[int] = mapped_column(Integer, primary_key=True)
    IDProveedor: Mapped[int] = mapped_column(ForeignKey("proveedor.IDProveedor"), nullable=False)
    Fecha: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    Destino: Mapped[str | None] = mapped_column(String(300))
    Repuestos: Mapped[int] = mapped_column(SmallInteger, nullable=False)
    Error: Mapped[str | None] = mapped_column(String(300))
