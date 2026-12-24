import asyncio
import os

from starlette.types import ASGIApp, Receive, Scope, Send

# Máximo de pedidos HTTP adentro de la API a la vez. Tiene que ser menor que el pool de
# conexiones (5 + 10) y que el threadpool de FastAPI (40): si no, con carga los hilos quedan
# esperando conexión y los pedidos que ya la tienen no consiguen hilo para terminar (bloqueo
# visto con k6 el 20/12). Los que sobran esperan acá, sin hilo ni conexión.
MAXIMO = int(os.getenv("API_CONCURRENCIA", "12"))
EXCLUIR = ("/api/v1/eventos", "/api/v1/salud")  # SSE (conexión larga) y chequeo de salud


class LimiteConcurrencia:
    def __init__(self, app: ASGIApp, maximo: int = MAXIMO) -> None:
        self.app = app
        self.semaforo = asyncio.Semaphore(maximo)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["path"].startswith(EXCLUIR):
            await self.app(scope, receive, send)
            return
        async with self.semaforo:
            await self.app(scope, receive, send)
