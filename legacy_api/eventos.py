"""Hub de eventos SSE compartido entre procesos con LISTEN/NOTIFY de Postgres.

publicar() manda un NOTIFY al canal `eventos`; cada proceso de la API lo escucha en un hilo
con su propia conexión y reparte a sus conexiones SSE según las secciones del usuario.
Se puede llamar desde endpoints síncronos (threadpool).
"""

import asyncio
import contextlib
import json
import logging
import threading
import time
from dataclasses import dataclass, field

import psycopg
from sqlalchemy import make_url, text

from shared.core.constants import DATABASE_URL_POSTGRESQL
from shared.db.session import engine

CANAL = "eventos"
_MAX_COLA = 100  # una conexión trabada no acumula memoria sin fin
log = logging.getLogger("uvicorn.error")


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
        self._hilo: threading.Thread | None = None

    def iniciar(self, loop: asyncio.AbstractEventLoop) -> None:
        """Una vez por proceso (lifespan): escucha el canal en un hilo propio."""
        self._loop = loop
        if self._hilo is None:
            self._hilo = threading.Thread(target=self._escuchar, name="eventos-listen", daemon=True)
            self._hilo.start()

    def conectar(self, secciones: set[str]) -> Conexion:
        self._loop = asyncio.get_running_loop()
        conexion = Conexion(frozenset(secciones))
        self._conexiones.add(conexion)
        return conexion

    def desconectar(self, conexion: Conexion) -> None:
        self._conexiones.discard(conexion)

    def publicar(self, seccion: str, evento: str, datos: dict) -> None:
        seccion, evento = getattr(seccion, "value", seccion), getattr(evento, "value", evento)
        carga = json.dumps({"s": seccion, "e": evento, "d": datos}, ensure_ascii=False)
        try:
            with engine.begin() as c:
                c.execute(text("SELECT pg_notify(:canal, :carga)"), {"canal": CANAL, "carga": carga})
        except Exception:
            log.exception("No se pudo publicar el evento %s", evento)

    def _escuchar(self) -> None:
        dsn = make_url(DATABASE_URL_POSTGRESQL).set(drivername="postgresql").render_as_string(hide_password=False)
        while True:
            try:
                with psycopg.connect(dsn, autocommit=True) as conn:
                    conn.execute(f"LISTEN {CANAL}")
                    while True:
                        for aviso in conn.notifies(timeout=60):
                            self._recibir(aviso.payload)
            except Exception:
                log.exception("Escucha de eventos caída; reintento en 5 s")
                time.sleep(5)

    def _recibir(self, carga: str) -> None:
        if self._loop is None or not self._conexiones:
            return
        p = json.loads(carga)
        mensaje = f"event: {p['e']}\ndata: {json.dumps(p['d'], ensure_ascii=False)}\n\n"
        self._loop.call_soon_threadsafe(self._repartir, p["s"], mensaje)

    def _repartir(self, seccion: str, mensaje: str) -> None:
        for conexion in list(self._conexiones):
            if seccion in conexion.secciones:
                # cliente que no lee: se pierde el evento, no la API
                with contextlib.suppress(asyncio.QueueFull):
                    conexion.cola.put_nowait(mensaje)


hub = Hub()
