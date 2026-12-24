from collections.abc import AsyncGenerator
from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from shared.db.session import SessionLocal


async def get_db() -> AsyncGenerator[Session, None]:
    # async a propósito: el cierre corre en el event loop y no necesita un hilo del threadpool.
    # Sync, con los 40 hilos esperando conexión, los pedidos terminados no podían devolver la suya
    # y la API se trababa (prueba de carga del 20/12, ver seguridad.md).
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


DB = Annotated[Session, Depends(get_db)]
