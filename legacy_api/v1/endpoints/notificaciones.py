"""Avisos "NUEVO" (genéricos por tipo) y stream SSE de eventos."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Cookie, Response, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse

from legacy_api.auth import COOKIE, USUARIO, usuario_actual
from legacy_api.deps import DB
from legacy_api.eventos import hub
from shared.core.enums import TipoAvisoEnum
from shared.db.session import SessionLocal
from shared.repositories import aviso_repository as avisos
from shared.repositories.permisos_repository import secciones_de

router = APIRouter(tags=["notificaciones"])

_PING_SEGUNDOS = 15  # nginx/Cloudflare no cortan una conexión que manda algo seguido


@router.get("/avisos/{tipo}", response_model=list[int])
def avisos_pendientes(tipo: TipoAvisoEnum, db: DB, u: USUARIO):
    """IDs de recursos de ese tipo que el usuario todavía no abrió."""
    return sorted(avisos.pendientes(db, u.IDUsuario, tipo))


@router.delete("/avisos/{tipo}/{id_recurso}", status_code=status.HTTP_204_NO_CONTENT)
def marcar_visto(tipo: TipoAvisoEnum, id_recurso: int, db: DB, u: USUARIO):
    avisos.borrar(db, u.IDUsuario, tipo, id_recurso)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _secciones(token: str | None) -> set[str]:
    """Valida la sesión con una conexión corta: el stream no retiene una del pool."""
    with SessionLocal() as db:
        u = usuario_actual(db, token)  # 401 si no hay sesión válida
        return {getattr(s, "value", s) for s in secciones_de(db, u.TipoUser)}


@router.get("/eventos", include_in_schema=False)
async def eventos(token: Annotated[str | None, Cookie(alias=COOKIE)] = None):
    secciones = await run_in_threadpool(_secciones, token)

    async def flujo():
        conexion = hub.conectar(secciones)
        try:
            yield "retry: 5000\n\n"  # si se corta, el navegador reintenta a los 5 s
            while True:
                try:
                    yield await asyncio.wait_for(conexion.cola.get(), _PING_SEGUNDOS)
                except TimeoutError:
                    yield ": ping\n\n"
        finally:
            hub.desconectar(conexion)

    return StreamingResponse(
        flujo(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
