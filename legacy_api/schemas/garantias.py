import uuid
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from shared.core.enums import (
    CabecerasGarantiaEnum,
    CategoriaResolucionEnum,
    FormaResolucionEnum,
)


class _DesdeORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------ entrada


# texto obligatorio: sin espacios a los costados y no vacío
def _texto(maximo: int):
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=maximo)
    ]


class GarantiaItemIn(BaseModel):
    """Carga del pañol: todo obligatorio (el histórico puede tener vacíos, la carga nueva no)."""

    IDRepuesto: int
    Cantidad: int = Field(gt=0, le=100_000)
    Linea: int = Field(gt=0, le=2_147_483_647)  # integer de Postgres
    Interno: int = Field(gt=0, le=2_147_483_647)
    FechaColocadoDesde: date
    FechaColocadoHasta: date | None = None  # si se sacó del coche otro día
    Detalle: _texto(1000)


class GarantiaIn(BaseModel):
    ClaveEnvio: uuid.UUID  # la genera el front al abrir el formulario
    Legajo: Annotated[  # siempre en mayúsculas
        str,
        StringConstraints(
            strip_whitespace=True, to_upper=True, min_length=1, max_length=10
        ),
    ]
    Items: list[GarantiaItemIn] = Field(min_length=1, max_length=50)


class ResolucionIn(BaseModel):
    """PUT: estado completo de la resolución, incluida la lista de proveedores."""

    Version: int
    IDCodigo: int
    FechaRecepcion: date | None = None
    FechaRetiroProveedor: date | None = None
    FechaEntregaProveedor: date | None = None
    Motivo: str | None = Field(default=None, max_length=2000)
    Proveedores: list[int] = Field(default_factory=list, max_length=10)


# ------------------------------------------------------------------ salida


class ProveedorOut(_DesdeORM):
    IDProveedor: int
    Codigo: int | None
    RazonSocial: str
    CUIT: str | None
    Localidad: str | None
    Mail: str | None
    Telefono: str | None
    FechaActualizado: date
    Activo: bool


class CodigoResolucionOut(_DesdeORM):
    IDCodigo: int
    Codigo: str
    Descripcion: str
    Categoria: CategoriaResolucionEnum
    Tono: str
    Activo: bool


class RepuestoGarantiaOut(_DesdeORM):
    IDRepuesto: int
    Familia: str
    Articulo: str
    Descripcion: str | None


class RepuestoBusquedaOut(BaseModel):
    IDRepuesto: int
    Codigo: str
    Descripcion: str | None


class ResolucionOut(_DesdeORM):
    IDCodigo: int
    FormaResolucion: FormaResolucionEnum | None
    FechaRecepcion: date | None
    FechaRetiroProveedor: date | None
    FechaEntregaProveedor: date | None
    Motivo: str | None
    Actualizado: datetime
    Version: int
    MailEnviado: datetime | None = None
    MailError: str | None = None


class GarantiaItemOut(_DesdeORM):
    IDGarantiaItem: int
    IDsViejos: int | None
    repuesto: RepuestoGarantiaOut = Field(serialization_alias="Repuesto")
    Cantidad: int
    Linea: int | None
    Interno: int | None
    FechaColocadoDesde: date | None
    FechaColocadoHasta: date | None
    Detalle: str | None
    resolucion: ResolucionOut = Field(serialization_alias="Resolucion")
    Proveedores: list[
        ProveedorOut
    ]  # propiedad del model: [e.proveedor for e in envios]


class GarantiaOut(_DesdeORM):
    IDGarantia: int
    FechaIngreso: datetime
    Cabecera: CabecerasGarantiaEnum | None  # propiedad del model: usuario.Cabecera
    Legajo: str | None
    items: list[GarantiaItemOut] = Field(serialization_alias="Items")


class GarantiaResumenOut(BaseModel):
    """Fila de la lista: sin ítems; el detalle se pide al desplegar."""

    IDGarantia: int
    FechaIngreso: datetime
    Cabecera: CabecerasGarantiaEnum | None
    Legajo: str | None
    Resultados: dict[int, int]  # cuántos repuestos hay en cada resultado
    Coinciden: list[int] | None = None  # ítems que cumplen los filtros de repuesto
    Nuevo: bool = False  # aviso sin ver para este usuario
    Mails: dict[str, int] | None = None  # {Enviados, Fallidos}


class GarantiasPagina(BaseModel):
    items: list[GarantiaResumenOut]
    total: int


# ------------------------------------------------------------------ vista del pañol
# El pañol ve lo que mandó y, de la resolución, solo el código y el motivo:
# sin proveedores ni fechas de recepción, retiro o entrega.


class ResolucionPanolOut(_DesdeORM):
    IDCodigo: int
    Motivo: str | None


class GarantiaItemPanolOut(_DesdeORM):
    IDGarantiaItem: int
    IDsViejos: int | None
    repuesto: RepuestoGarantiaOut = Field(serialization_alias="Repuesto")
    Cantidad: int
    Linea: int | None
    Interno: int | None
    FechaColocadoDesde: date | None
    FechaColocadoHasta: date | None
    Detalle: str | None
    resolucion: ResolucionPanolOut = Field(serialization_alias="Resolucion")


class GarantiaPanolOut(_DesdeORM):
    IDGarantia: int
    FechaIngreso: datetime
    Cabecera: CabecerasGarantiaEnum | None
    Legajo: str | None
    items: list[GarantiaItemPanolOut] = Field(serialization_alias="Items")
