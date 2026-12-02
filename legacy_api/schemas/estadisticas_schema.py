from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from shared.core.enums import CabecerasEnum


class IndiceConsumoOut(BaseModel):
    IDRepuesto: int
    Familia: str
    Articulo: str
    Descripcion: str
    Deposito: CabecerasEnum
    Unidades: int
    Coches: int
    Indice: Decimal
    IndiceGlobal: Decimal
    IndiceRelativo: Decimal
    FechaIndice: date

    model_config = ConfigDict(from_attributes=True)


class PrevisionOut(BaseModel):
    IDRepuesto: int
    Mes: str
    Cantidad: Decimal
    Tipo: str
    Min: Decimal | None = None
    Max: Decimal | None = None
    Aviso: str | None = None

    model_config = ConfigDict(from_attributes=True)


class CoberturaOut(BaseModel):
    Stock: Decimal | None
    FechaStock: date | None
    Nivel: float
    Objetivo3: int | None
    Objetivo6: int | None
    Objetivo12: int | None
    MesesCubiertos: int
    Agotamiento: date | None

    model_config = ConfigDict(from_attributes=True)


class DuracionRepuestosOut(BaseModel):
    Media: Decimal | None
    Desvio: Decimal | None
    N: int
    Fallas30: int = 0
    Exposicion: Decimal | None = None
    UltimoCambio: date | None = None
    Mediana: Decimal | None = None
    P25: Decimal | None = None
    P75: Decimal | None = None
    Curva: list[list[float]] = []
    Banda: list[list[float]] = []
    Censuras: list[list[float]] = []
    Corte: float | None = None

    model_config = ConfigDict(from_attributes=True)


class DuracionRepuestosOLDOut(BaseModel):
    Media: Decimal | None
    Desvio: Decimal | None
    Exposicion: Decimal | None = None
    N: int

    model_config = ConfigDict(from_attributes=True)


class CocheReincidenteOut(BaseModel):
    Dominio: str
    Fallas: int
    Anios: float
    PorAnio: float

    model_config = ConfigDict(from_attributes=True)


class CochesReincidentesOut(BaseModel):
    Promedio: float | None = None
    Coches: list[CocheReincidenteOut] = []

    model_config = ConfigDict(from_attributes=True)


class AnioEstacionalidadOut(BaseModel):
    Anio: int
    Meses: list[float | None]
    Relativos: list[float | None]
    Completo: bool


class EstacionalidadOut(BaseModel):
    Anios: list[AnioEstacionalidadOut] = []
    Indices: list[float | None] = []
    Patron: str  # marcada | leve | sin_patron | pocos_datos


class CabeceraDuracionOut(BaseModel):
    Cabecera: str
    Cambios: int
    Supera: float  # fracción (0–1) de repuestos que duran más que la mediana global
    Inf: float
    Sup: float


class DuracionCabecerasOut(BaseModel):
    Referencia: float | None = None  # mediana global, en años
    Cabeceras: list[CabeceraDuracionOut] = []
