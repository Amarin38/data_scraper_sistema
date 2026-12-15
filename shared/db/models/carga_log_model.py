from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func, text
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class CargaLogModel(dbbase):
    """Una fila por corrida de `update-db.sh` (la escribe el script, no la API)."""

    __tablename__ = "carga_log"

    IDCarga: Mapped[int] = mapped_column(Integer, primary_key=True)
    Modo: Mapped[str] = mapped_column(String(30), nullable=False)
    Entorno: Mapped[str] = mapped_column(
        String(10), nullable=False, server_default=text("'prod'")
    )
    Inicio: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    Fin: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    Codigo: Mapped[int | None] = mapped_column(Integer)
