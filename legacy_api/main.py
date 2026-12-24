from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
import asyncio

from fastapi.middleware.cors import CORSMiddleware

from legacy_api.eventos import hub
from legacy_api.concurrencia import LimiteConcurrencia
import logging
from sqlalchemy.exc import DataError
from fastapi.responses import JSONResponse

from legacy_api.v1.endpoints.inicio import calentar_datos_rapidos
from legacy_api.v1.router import api_router
from shared.repositories.garantias.comun import Conflicto, Invalido, NoEncontrado


@asynccontextmanager
async def lifespan(_: FastAPI):
    # avisos en tiempo real: cada proceso escucha el canal de Postgres (LISTEN/NOTIFY)
    hub.iniciar(asyncio.get_running_loop())
    # la caché de /inicio/datos-rapidos se calcula al arrancar (en un hilo: el arranque
    # no espera), así el primer usuario después de un deploy no paga ~600 ms
    calentar_datos_rapidos()
    yield


app = FastAPI(title="API Estadisticas DOTA", lifespan=lifespan)
app.include_router(api_router, prefix="/api/v1")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://192.168.68.50:5173",
        "http://100.72.116.128:5173",
        "http://100.72.116.128:4173",
        "http://192.168.68.50:4173",
    ],
    allow_methods=["GET", "PUT", "POST", "PATCH", "DELETE"],
    allow_headers=["*"],
)
app.add_middleware(LimiteConcurrencia)

# Errores de los repos → HTTP, con el mismo formato {"detail"} que el resto de la API
_CODIGOS_DOMINIO: dict[type[Exception], int] = {
    NoEncontrado: 404,
    Conflicto: 409,
    Invalido: 422,
}


async def _error_de_dominio(_: Request, exc: Exception) -> JSONResponse:
    return JSONResponse({"detail": str(exc)}, status_code=_CODIGOS_DOMINIO[type(exc)])


for _tipo in _CODIGOS_DOMINIO:
    app.add_exception_handler(_tipo, _error_de_dominio)


@app.exception_handler(DataError)
async def _dato_invalido(_request, exc: DataError) -> JSONResponse:
    """Número fuera de rango (22003), texto inválido para el tipo (22P02)…: es un dato del cliente → 422, no 500."""
    logging.getLogger("uvicorn.error").warning("DataError → 422: %s", exc.orig)
    return JSONResponse(status_code=422, content={"detail": "Valor fuera de rango o inválido"})
