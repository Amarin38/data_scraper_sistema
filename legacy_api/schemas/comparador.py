from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import BaseModel, Field

from legacy_api.schemas.estadisticas_schema import CoberturaOut, PrevisionOut
from shared.core.enums import CabecerasEnum, TipoMovEnum
from shared.repositories.comparador_repository import (
    MAX_IDS,
)


class DuracionResumenOut(BaseModel):
    Mediana: float | None = None  # años
    N: int = 0
    UltimoCambio: date | None = None
    Curva: list[list[float]] = []  # [años, fracción que sigue sin cambiarse]
    Corte: float | None = None


class ResumenRepuestoOut(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Conjunto: str | None
    Condicion: str
    Critico: bool
    SinUso: bool
    Stock: Decimal
    FechaExistencia: date | None
    Minimo: Decimal | None
    Maximo: Decimal | None
    Reponer: Decimal | None
    IndiceGlobal: Decimal | None
    Previsto3: float | None  # consumo previsto en los próximos 3/6/12 meses
    Previsto6: float | None
    Previsto12: float | None
    Cobertura: CoberturaOut
    Duracion: DuracionResumenOut
    Serie: list[PrevisionOut]  # consumo histórico (36 m) + previsión


class FichasFiltrosIn(BaseModel):
    ids: list[Annotated[int, Field(ge=1, lt=10**9)]] = Field(
        min_length=1, max_length=MAX_IDS
    )
    deposito: CabecerasEnum | None = None
    movimiento: TipoMovEnum | None = None
    interno: int | None = Field(None, ge=1)
    fecha_desde: date | None = None
    fecha_hasta: date | None = None


class FichasIn(FichasFiltrosIn):
    limit: int = Field(50, ge=1, le=1000)
    cursor_valor: date | None = None
    cursor_id: int | None = None
