from datetime import datetime

from pydantic import BaseModel


class DiscoOut(BaseModel):
    nombre: str
    montado: bool
    total: int | None = None
    libre: int | None = None


class BackupOut(BaseModel):
    fecha: datetime
    bytes: int
    cantidad: int


class MemoriaOut(BaseModel):
    total: int
    libre: int


class ServidorOut(BaseModel):
    """Estado de la Raspberry. `disponible` es False donde no hay archivo (test)."""

    disponible: bool
    fecha: datetime | None = None
    discos: list[DiscoOut] = []
    backup: BackupOut | None = None
    temperatura: float | None = None
    alimentacion: int | None = None  # bits de `vcgencmd get_throttled`
    memoria: MemoriaOut | None = None
    carga: float | None = None
    nucleos: int | None = None
    encendida: int | None = None  # segundos
    fallidos: list[str] | None = None
