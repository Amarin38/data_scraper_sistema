import json
import os
from pathlib import Path

from fastapi import APIRouter
from pydantic import ValidationError

from legacy_api.auth import REQ_OWNER
from legacy_api.schemas.servidor import ServidorOut

router = APIRouter(prefix="/admin", tags=["admin"])

# Lo escribe estado-servidor.py en el host, cada 5 minutos (la API no ve el host).
ARCHIVO = Path(os.getenv("SOLICITUDES_DIR", "/solicitudes")) / "servidor.json"


@router.get("/servidor", response_model=ServidorOut)
def servidor(u: REQ_OWNER):
    try:
        return ServidorOut(
            disponible=True, **json.loads(ARCHIVO.read_text(encoding="utf-8"))
        )
    except (OSError, ValueError, TypeError, ValidationError):
        return ServidorOut(disponible=False)
