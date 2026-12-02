from decimal import Decimal

from pydantic import BaseModel, ConfigDict


class CriticosSinExist(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Stock: int | None = None

    model_config = ConfigDict(from_attributes=True)


class ArtMayorStock(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Cantidad: Decimal | None = None

    model_config = ConfigDict(from_attributes=True)


class ArtMayorGasto(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Gasto: Decimal | None = None

    model_config = ConfigDict(from_attributes=True)


class Importar(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Prevision: Decimal | None = None
    Stock: Decimal | None = None
    Faltante: Decimal | None = None

    model_config = ConfigDict(from_attributes=True)


class RepuestoFijadoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    IDRepuesto: int
    Codigo: str
    Descripcion: str
    Consumo: float
    Gasto: float

    model_config = ConfigDict(from_attributes=True)


class RepuestoBusquedaOut(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str

    model_config = ConfigDict(from_attributes=True)


class GastoCabecera(BaseModel):
    Deposito: str
    Gasto: Decimal

    model_config = ConfigDict(from_attributes=True)


class DatosRapidosOut(BaseModel):
    mayor_stock: list[ArtMayorStock]
    mayor_gasto: list[ArtMayorGasto]
    crit_sin_exist: list[CriticosSinExist]
    importar: list[Importar]
    importar_6: list[Importar] = []
    importar_12: list[Importar] = []
    gasto_cab_1: list[GastoCabecera] = []
    gasto_cab_12: list[GastoCabecera] = []
    gasto_cab_24: list[GastoCabecera] = []
