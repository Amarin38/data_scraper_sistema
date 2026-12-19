from datetime import date, datetime

from sqlalchemy import String
from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    String,
    text,
)
from sqlalchemy import Enum as SAEnum
from sqlalchemy.orm import Mapped, mapped_column

from shared.core.enums import CabecerasGarantiaEnum, TipoUsuarioLoginEnum

from .. import dbbase


class UsuarioModel(dbbase):
    __tablename__ = "usuario"

    IDUsuario: Mapped[int] = mapped_column(primary_key=True)
    User: Mapped[str] = mapped_column(String(50), unique=True)
    PasswordHash: Mapped[str] = mapped_column(String(255))
    TipoUser: Mapped[TipoUsuarioLoginEnum] = mapped_column(
        SAEnum(
            TipoUsuarioLoginEnum,
            values_callable=lambda x: [e.value for e in x],
        ),
        default=TipoUsuarioLoginEnum.USER,
    )
    Activo: Mapped[bool] = mapped_column(Boolean, server_default=text("true"))
    UltimoLogin: Mapped[date | None] = mapped_column(Date)
    ModoNoche: Mapped[bool] = mapped_column(Boolean, server_default=text("false"))
    Acento: Mapped[str] = mapped_column(String(12), default="azul", server_default="azul")
    SesionDesde: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    Cabecera: Mapped[CabecerasGarantiaEnum | None] = mapped_column(
        SAEnum(
            CabecerasGarantiaEnum,
            name="cabecerasgarantiaenum",
            values_callable=lambda x: [e.value for e in x],
        )
    )
