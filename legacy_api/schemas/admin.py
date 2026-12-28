from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from shared.core.enums import CabecerasGarantiaEnum, SeccionEnum, TipoUsuarioLoginEnum

Rol = Literal["Owner", "Admin", "User"]


# ---------- consola SQL ----------
class SqlIn(BaseModel):
    sql: str = Field(min_length=1, max_length=100_000)
    escritura: bool = False


class SqlOut(BaseModel):
    columnas: list[str]
    filas: list[list]
    truncado: bool
    afectadas: int | None
    ms: int


# ---------- esquema ----------
class ColumnaOut(BaseModel):
    nombre: str
    tipo: str
    acepta_nulos: bool
    pk: bool


class TablaOut(BaseModel):
    nombre: str
    tipo: str
    filas_estimadas: int
    bytes: int
    columnas: list[ColumnaOut]


class RelacionOut(BaseModel):
    tabla: str
    columna: str
    ref_tabla: str
    ref_columna: str
    real: bool  # False = deducida por nombre de columna, no hay FK en la base


class EsquemaOut(BaseModel):
    tablas: list[TablaOut]
    relaciones: list[RelacionOut]


# ---------- historial y consultas guardadas ----------
class HistorialOut(BaseModel):
    id: int
    usuario: str
    sql: str
    truncado: bool  # el SQL es más largo que lo que se devuelve
    escritura: bool
    ms: int
    filas: int | None
    error: str | None
    fecha: datetime


class ConsultaGuardadaIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    sql: str = Field(min_length=1, max_length=100_000)


class ConsultaGuardadaOut(BaseModel):
    id: int
    nombre: str
    sql: str
    fecha: datetime


# ---------- salud de la base ----------
class ConexionOut(BaseModel):
    pid: int
    usuario: str
    origen: str
    estado: str | None
    segundos: int
    consulta: str
    aplicacion: str


class TablaSaludOut(BaseModel):
    tabla: str
    bytes: int
    filas_vivas: int
    filas_muertas: int
    ultimo_autovacuum: datetime | None
    ultimo_analyze: datetime | None


class IndiceSinUsoOut(BaseModel):
    indice: str
    tabla: str
    bytes: int


class SaludOut(BaseModel):
    base: str
    bytes_base: int
    version: str
    max_conexiones: int
    shared_buffers: str
    work_mem: str
    stats_desde: datetime | None
    conexiones: list[ConexionOut]
    tablas: list[TablaSaludOut]
    indices_sin_uso: list[IndiceSinUsoOut]


# ---------- cargas de datos ----------
class CargaOut(BaseModel):
    id: int
    modo: str
    entorno: str
    inicio: datetime
    fin: datetime | None
    codigo: int | None
    segundos: int | None


class FechaDatosOut(BaseModel):
    tabla: str
    columna: str
    valor: str | None


class CargasOut(BaseModel):
    en_curso: bool
    cargas: list[CargaOut]
    fechas: list[FechaDatosOut]


# ---------- calidad de datos ----------
class ChequeoOut(BaseModel):
    clave: str
    titulo: str
    n: int | None  # None si el chequeo falló o venció
    error: str | None
    detalle_sql: str  # consulta para ver los casos en la consola


class CalidadOut(BaseModel):
    chequeos: list[ChequeoOut]


# ---------- usuarios ----------
class UsuarioAdminOut(BaseModel):
    yo: bool = False  # es el usuario que consulta
    id: int
    usuario: str
    tipo: str
    cabecera: str | None
    activo: bool
    ultimo_login: date | None


class UsuarioNuevoIn(BaseModel):
    usuario: str = Field(min_length=3, max_length=50, pattern=r"^[a-z0-9_.-]+$")
    password: str = Field(min_length=8, max_length=128)
    tipo: TipoUsuarioLoginEnum = TipoUsuarioLoginEnum.USER
    cabecera: CabecerasGarantiaEnum | None = None  # obligatoria para Panol

    @field_validator("usuario", mode="before")
    @classmethod
    def _minuscula(cls, v):
        return v.strip().lower() if isinstance(v, str) else v


class UsuarioEditarIn(BaseModel):
    tipo: TipoUsuarioLoginEnum | None = None
    cabecera: CabecerasGarantiaEnum | None = (
        None  # mandar null la borra; no mandarla, no la toca
    )
    activo: bool | None = None
    password: str | None = Field(default=None, min_length=8, max_length=128)
    cerrar_sesiones: bool = False


class OpcionesUsuarioOut(BaseModel):
    roles: list[str]
    cabeceras: list[str]
    rol_con_cabecera: str  # el único rol que necesita cabecera


# ---------- imágenes de repuestos ----------
class FaltanteOut(BaseModel):
    id: int
    codigo: str
    descripcion: str | None
    consumo_12m: float


class FaltantesOut(BaseModel):
    total: int  # repuestos
    con_imagen: int
    faltantes: list[FaltanteOut]


class ImagenSubidaOut(BaseModel):
    orden: int


# ---------- copia producción → test ----------
class CopiaIn(BaseModel):
    confirmar: str


class CopiaOut(BaseModel):
    disponible: bool  # False en test: no hay carpeta de solicitudes
    pendiente: bool  # pedido hecho, el host todavía no lo tomó
    estado: str | None  # corriendo | ok | error
    inicio: str | None
    fin: str | None
    mensaje: str | None
    dump: str | None


# ---------- permisos ----------
class SeccionOut(BaseModel):
    id: str
    nombre: str


class PermisosOut(BaseModel):
    secciones: list[SeccionOut]
    roles: list[str]  # sin Owner: ve todo siempre
    permisos: dict[str, list[str]]  # rol -> secciones


class PermisosIn(BaseModel):
    permisos: dict[TipoUsuarioLoginEnum, list[SeccionEnum]]
