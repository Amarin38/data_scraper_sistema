from datetime import datetime

from pydantic import BaseModel


class ActualizacionOut(BaseModel):
    ultima_carga: datetime | None
    ultimo_movimiento: str | None  # fecha del último movimiento de ficha_stock
    en_curso: bool
