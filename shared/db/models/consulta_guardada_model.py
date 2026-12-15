from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class ConsultaGuardadaModel(dbbase):
    __tablename__ = "consulta_guardada"

    IDConsulta: Mapped[int] = mapped_column(Integer, primary_key=True)
    IDUsuario: Mapped[int] = mapped_column(Integer, nullable=False)
    Nombre: Mapped[str] = mapped_column(String(100), nullable=False)
    Sql: Mapped[str] = mapped_column(String, nullable=False)
    Fecha: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
