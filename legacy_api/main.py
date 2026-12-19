from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from legacy_api.v1.router import api_router
from shared.repositories.garantias.comun import Conflicto, Invalido, NoEncontrado

app = FastAPI(title="API Estadisticas DOTA")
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
