from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class ExistenciaStockOut(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Condicion: str | None = None
    Conjunto: str | None = None
    Critico: bool = False
    Stock: Decimal
    FechaExistencia: date | None = None
    Minimo: Decimal | None = None
    Maximo: Decimal | None = None
    Reponer: Decimal | None = None
    UltimoConsumo: date | None = None
    SinUso: bool = False

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def columnas_export(cls) -> list[str]:
        return [c for c in cls.model_fields if c != "IDRepuesto"]


class ExistenciaStockOffsetOut(BaseModel):
    items: list[ExistenciaStockOut]
    total: int
