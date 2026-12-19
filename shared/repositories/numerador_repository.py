from sqlalchemy import update
from sqlalchemy.orm import Session

from shared.db.models import NumeradorModel


def reservar(db: Session, nombre: str, cantidad: int = 1) -> int:
    """Reserva `cantidad` números seguidos y devuelve el primero.

    No hace commit: el bloqueo de la fila dura hasta el commit/rollback de quien
    llama, y un rollback deja el contador como estaba (sin huecos).
    """
    ultimo = db.execute(
        update(NumeradorModel)
        .where(NumeradorModel.Nombre == nombre)
        .values(Ultimo=NumeradorModel.Ultimo + cantidad)
        .returning(NumeradorModel.Ultimo)
    ).scalar_one_or_none()
    if ultimo is None:
        raise RuntimeError(f"Falta el numerador '{nombre}' en la tabla numerador")
    return ultimo - cantidad + 1
