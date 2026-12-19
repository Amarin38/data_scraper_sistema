"""Hub de eventos SSE en memoria (la API corre con un solo worker).

Cada conexión guarda las secciones de su usuario al conectarse; publicar()
reparte a las conexiones que tienen la sección. Se puede llamar desde
endpoints síncronos (threadpool): el mensaje pasa al loop con call_soon_threadsafe.
"""

import asyncio
import contextlib
import json
from dataclasses import dataclass, field

_MAX_COLA = 100  # una conexión trabada no acumula memoria sin fin


@dataclass(eq=False)
class Conexion:
    secciones: frozenset[str]
    cola: asyncio.Queue[str] = field(
        default_factory=lambda: asyncio.Queue(maxsize=_MAX_COLA)
    )


class Hub:
    def __init__(self) -> None:
        self._conexiones: set[Conexion] = set()
        self._loop: asyncio.AbstractEventLoop | None = None

    def conectar(self, secciones: set[str]) -> Conexion:
        self._loop = asyncio.get_running_loop()
        conexion = Conexion(frozenset(secciones))
        self._conexiones.add(conexion)
        return conexion

    def desconectar(self, conexion: Conexion) -> None:
        self._conexiones.discard(conexion)

    def publicar(self, seccion: str, evento: str, datos: dict) -> None:
        if self._loop is None or not self._conexiones:
            return
        seccion, evento = getattr(seccion, "value", seccion), getattr(evento, "value", evento)
        mensaje = f"event: {evento}\ndata: {json.dumps(datos, ensure_ascii=False)}\n\n"
        self._loop.call_soon_threadsafe(self._repartir, seccion, mensaje)

    def _repartir(self, seccion: str, mensaje: str) -> None:
        for conexion in list(self._conexiones):
            if seccion in conexion.secciones:
                # cliente que no lee: se pierde el evento, no la API
                with contextlib.suppress(asyncio.QueueFull):
                    conexion.cola.put_nowait(mensaje)


hub = Hub()
