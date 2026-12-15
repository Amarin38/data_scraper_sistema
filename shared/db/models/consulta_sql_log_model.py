from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class ConsultaSqlLogModel(dbbase):
    __tablename__ = "consulta_sql_log"

    IDLog: Mapped[int] = mapped_column(Integer, primary_key=True)
    IDUsuario: Mapped[int] = mapped_column(Integer, nullable=False)
    Sql: Mapped[str] = mapped_column(String, nullable=False)
    Escritura: Mapped[bool] = mapped_column(Boolean, nullable=False)
    Ms: Mapped[int] = mapped_column(Integer, nullable=False)
    Filas: Mapped[int | None] = mapped_column(Integer)
    Error: Mapped[str | None] = mapped_column(String)
    Fecha: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
