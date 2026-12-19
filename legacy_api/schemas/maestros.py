"""Schemas de la sección Maestros: proveedores, cabeceras y líneas."""

import re
from datetime import date
from typing import Annotated, ClassVar

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

from legacy_api.schemas.garantias import ProveedorOut

MAX_INT = 2_147_483_647
MAX_SMALLINT = 32_767
RANGO_INVALIDO = "Rango inválido: 'desde' tiene que ser menor o igual que 'hasta'"

_PREFIJOS_CUIT = {"20", "23", "24", "25", "26", "27", "30", "33", "34"}
_PESOS_CUIT = (5, 4, 3, 2, 7, 6, 5, 4, 3, 2)


def _cuit(valor: str) -> str:
    """Con o sin guiones; devuelve XX-XXXXXXXX-X si el dígito verificador cierra."""
    d = re.sub(r"\D", "", valor)
    if len(d) != 11 or d[:2] not in _PREFIJOS_CUIT:
        raise ValueError("CUIT inválido")
    resto = 11 - sum(int(x) * p for x, p in zip(d[:10], _PESOS_CUIT, strict=True)) % 11
    if (0 if resto == 11 else resto) != int(d[10]):
        raise ValueError("CUIT inválido: el dígito verificador no corresponde")
    return f"{d[:2]}-{d[2:10]}-{d[10]}"


def _mayus(maximo: int):
    return StringConstraints(
        strip_whitespace=True, to_upper=True, min_length=1, max_length=maximo
    )


TRazonSocial = Annotated[str, _mayus(120)]
TNombreCabecera = Annotated[str, _mayus(40)]
TNumeroLinea = Annotated[str, _mayus(10)]
TLocalidad = Annotated[str, _mayus(60)]
TELEFONO_AR = (
    r"^\+54 (9 )?\d{2,4} \d{2,4}-\d{4}$"  # +54 11 1234-5678, +54 9 11 1234-5678
)
TTelefono = Annotated[
    str, StringConstraints(strip_whitespace=True, max_length=20, pattern=TELEFONO_AR)
]
TMail = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        max_length=100,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    ),
]
TContrasena = Annotated[str, StringConstraints(min_length=1, max_length=100)]
TCuit = Annotated[str, AfterValidator(_cuit)]
TCodigo = Annotated[int, Field(ge=1, le=MAX_INT)]
TEntero = Annotated[int, Field(ge=0, le=MAX_INT)]
TDeposito = Annotated[int, Field(ge=0, le=MAX_SMALLINT)]
TIdCabecera = Annotated[int, Field(ge=1, le=MAX_SMALLINT)]


class _Parcial(BaseModel):
    """PATCH: viaja solo lo que cambia; `null` vacía el campo, salvo los obligatorios."""

    OBLIGATORIOS: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="after")
    def _obligatorios_con_valor(self):
        vacios = [
            c
            for c in self.OBLIGATORIOS
            if c in self.model_fields_set and getattr(self, c) is None
        ]
        if vacios:
            raise ValueError(f"No pueden quedar vacíos: {', '.join(vacios)}")
        return self


def _controlar_rango(m):
    if (
        m.InternosDesde is not None
        and m.InternosHasta is not None
        and m.InternosDesde > m.InternosHasta
    ):
        raise ValueError(RANGO_INVALIDO)
    return m


# ---------------------------------------------------------------- proveedores
class ProveedorIn(BaseModel):
    Codigo: TCodigo | None = None
    RazonSocial: TRazonSocial
    CUIT: TCuit | None = None
    Localidad: TLocalidad | None = None
    Mail: TMail | None = None
    Telefono: TTelefono | None = None
    Activo: bool = True


class ProveedorPatch(_Parcial):
    OBLIGATORIOS: ClassVar[tuple[str, ...]] = ("RazonSocial", "Activo")

    Codigo: TCodigo | None = None
    RazonSocial: TRazonSocial | None = None
    CUIT: TCuit | None = None
    Localidad: TLocalidad | None = None
    Mail: TMail | None = None
    Telefono: TTelefono | None = None
    Activo: bool | None = None


class ProveedoresPagina(BaseModel):
    items: list[ProveedorOut]
    total: int


# ---------------------------------------------------------------- cabeceras
class CabeceraIn(BaseModel):
    Nombre: TNombreCabecera
    Deposito: TDeposito | None = None
    Interno: TEntero | None = None
    Externa: bool = False
    CochesTotales: TEntero | None = None
    Mail: TMail | None = None
    Contrasena: TContrasena | None = None
    Activa: bool = True


class CabeceraPatch(_Parcial):
    OBLIGATORIOS: ClassVar[tuple[str, ...]] = ("Nombre", "Externa", "Activa")

    Nombre: TNombreCabecera | None = None
    Deposito: TDeposito | None = None
    Interno: TEntero | None = None
    Externa: bool | None = None
    CochesTotales: TEntero | None = None
    Mail: TMail | None = None
    Contrasena: TContrasena | None = None
    Activa: bool | None = None


class CabeceraOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    IDCabecera: int
    Nombre: str
    Deposito: int | None
    Interno: int | None
    Externa: bool
    CochesTotales: int | None
    Mail: str | None
    Contrasena: str | None
    Activa: bool
    FechaActualizado: date


# ---------------------------------------------------------------- líneas
class LineaIn(BaseModel):
    Numero: TNumeroLinea
    IDCabecera: TIdCabecera
    Cantidad: TEntero | None = None
    InternosDesde: TEntero | None = None
    InternosHasta: TEntero | None = None

    @model_validator(mode="after")
    def _rango(self):
        return _controlar_rango(self)


class LineaPatch(_Parcial):
    OBLIGATORIOS: ClassVar[tuple[str, ...]] = ("Numero", "IDCabecera")

    Numero: TNumeroLinea | None = None
    IDCabecera: TIdCabecera | None = None
    Cantidad: TEntero | None = None
    InternosDesde: TEntero | None = None
    InternosHasta: TEntero | None = None

    @model_validator(mode="after")
    def _rango(self):
        return _controlar_rango(
            self
        )  # si viene uno solo, lo controla el CHECK de la base


class LineaOut(BaseModel):
    IDLinea: int
    Numero: str
    IDCabecera: int
    Cabecera: str
    Cantidad: int | None
    InternosDesde: int | None
    InternosHasta: int | None
    FechaActualizado: date
