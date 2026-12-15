from fastapi import APIRouter

from legacy_api import estado_carga
from legacy_api.deps import DB
from legacy_api.schemas.datos import ActualizacionOut

router = APIRouter(prefix="/datos", tags=["datos"])


@router.get("/actualizacion", response_model=ActualizacionOut)
def actualizacion(db: DB):
    return estado_carga.actualizacion(db)
