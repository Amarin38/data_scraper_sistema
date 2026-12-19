from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    SmallInteger,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from shared.core.enums import FormaResolucionEnum
from shared.db.session import dbbase

if TYPE_CHECKING:
    from shared.db.models.garantias import GarantiaItemModel


def _valores(e):
    return [m.value for m in e]


class GarantiaResolucionModel(dbbase):
    """Lo que decide el revisor. 1 a 1 con el ítem; nace en P-1 (en curso) junto con el ítem."""

    __tablename__ = "garantia_resolucion"
    __table_args__ = (Index("ix_garantia_resolucion_codigo", "IDCodigo"),)

    IDGarantiaItem: Mapped[int] = mapped_column(
        ForeignKey("garantia_item.IDGarantiaItem"), primary_key=True
    )
    IDCodigo: Mapped[int] = mapped_column(
        SmallInteger, ForeignKey("codigo_resolucion.IDCodigo"), nullable=False
    )
    FormaResolucion: Mapped[FormaResolucionEnum | None] = mapped_column(
        Enum(FormaResolucionEnum, name="formaresolucionenum", values_callable=_valores)
    )
    FechaRecepcion: Mapped[date | None] = mapped_column(Date)
    FechaRetiroProveedor: Mapped[date | None] = mapped_column(Date)
    FechaEntregaProveedor: Mapped[date | None] = mapped_column(Date)
    Motivo: Mapped[str | None] = mapped_column(Text)
    IDUsuario: Mapped[int | None] = mapped_column(ForeignKey("usuario.IDUsuario"))
    Actualizado: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    MailEnviado: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )  # último mail del repuesto a la cabecera
    MailError: Mapped[str | None] = mapped_column(String(300))  # último fallo
    Version: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )

    item: Mapped[GarantiaItemModel] = relationship(back_populates="resolucion")

    __mapper_args__ = {"version_id_col": Version}
