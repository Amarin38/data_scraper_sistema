import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Index, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from shared.db.session import dbbase

if TYPE_CHECKING:
    from shared.db.models.usuario_model import UsuarioModel

    from .garantia_item_model import GarantiaItemModel


class GarantiaModel(dbbase):
    """Un envío del pañolero. Inmutable."""

    __tablename__ = "garantia"
    __table_args__ = (
        Index("ix_garantia_fecha", "FechaIngreso"),
        Index("ix_garantia_usuario", "IDUsuario"),
    )

    IDGarantia: Mapped[int] = mapped_column(primary_key=True)
    FechaIngreso: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    IDUsuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.IDUsuario"), nullable=False
    )  # el usuario es la cabecera que solicita
    Legajo: Mapped[str | None] = mapped_column(String(10))
    ClaveEnvio: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, unique=True
    )  # NULL en las históricas

    usuario: Mapped[UsuarioModel] = relationship(viewonly=True)
    items: Mapped[list[GarantiaItemModel]] = relationship(
        back_populates="garantia", order_by="GarantiaItemModel.IDGarantiaItem"
    )

    @property
    def Cabecera(self):
        """Para la API: la cabecera sale del usuario."""
        return self.usuario.Cabecera
