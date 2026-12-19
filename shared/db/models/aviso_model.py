from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class AvisoModel(dbbase):
    """Aviso pendiente de un usuario sobre un recurso: se muestra "NUEVO" hasta que lo abre."""

    __tablename__ = "aviso"

    IDUsuario: Mapped[int] = mapped_column(
        ForeignKey("usuario.IDUsuario", ondelete="CASCADE"), primary_key=True
    )
    Tipo: Mapped[str] = mapped_column(String(30), primary_key=True)  # TipoAvisoEnum
    IDRecurso: Mapped[int] = mapped_column(Integer, primary_key=True)
    Creado: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
