from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.db.models.repuesto_model import RepuestoModel, codigo_expr


class RepuestoImagenRepository:
    def codigo(self, db: Session, id_repuesto: int) -> str | None:
        return db.scalar(
            select(codigo_expr()).where(RepuestoModel.IDRepuesto == id_repuesto)
        )
