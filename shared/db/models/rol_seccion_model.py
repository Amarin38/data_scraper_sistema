from sqlalchemy import Enum as SAEnum
from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from shared.core.enums import TipoUsuarioLoginEnum
from shared.db.session import dbbase


class RolSeccionModel(dbbase):
    """Qué secciones ve cada rol. El Owner ve todo y no tiene filas."""

    __tablename__ = "rol_seccion"

    Rol: Mapped[TipoUsuarioLoginEnum] = mapped_column(
        SAEnum(
            TipoUsuarioLoginEnum,
            name="tipousuariologinenum",
            values_callable=lambda x: [e.value for e in x],
            create_type=False,
        ),
        primary_key=True,
    )
    Seccion: Mapped[str] = mapped_column(String(30), primary_key=True)
