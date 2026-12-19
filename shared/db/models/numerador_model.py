from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from shared.db.session import dbbase


class NumeradorModel(dbbase):
    """Contadores sin huecos: se incrementan dentro de la transacción del alta,
    así un rollback devuelve el número (las secuencias de Postgres no lo hacen)."""

    __tablename__ = "numerador"

    Nombre: Mapped[str] = mapped_column(String(30), primary_key=True)
    Ultimo: Mapped[int] = mapped_column(Integer, nullable=False)
