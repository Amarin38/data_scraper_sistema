from sqlalchemy import Boolean, CheckConstraint, SmallInteger, String, true
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from shared.core.enums import CategoriaResolucionEnum
from shared.db.session import dbbase

CODIGO_INICIAL = "P-1"  # con el que nace cada repuesto


class CodigoResolucionModel(dbbase):
    """Catálogo de resultados (P-x, GR-x, GNR-x, ERR-x). Lucas puede sumar o dar de baja."""

    __tablename__ = "codigo_resolucion"
    __table_args__ = (
        CheckConstraint(
            "\"Tono\" IN ('ok', 'cortesia', 'mal', 'pend', 'gris')",
            name="codigo_resolucion_Tono_check",
        ),
    )

    IDCodigo: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    Codigo: Mapped[str] = mapped_column(String(10), unique=True)
    Descripcion: Mapped[str] = mapped_column(String(100))
    Categoria: Mapped[CategoriaResolucionEnum] = mapped_column(
        SAEnum(
            CategoriaResolucionEnum,
            name="categoriaresolucionenum",
            values_callable=lambda e: [m.value for m in e],
            create_type=False,
        )
    )
    Tono: Mapped[str] = mapped_column(
        String(10)
    )  # ok · cortesia · mal · pend · gris (color del badge)
    Orden: Mapped[int] = mapped_column(SmallInteger, server_default="0")
    Activo: Mapped[bool] = mapped_column(Boolean, server_default=true())
