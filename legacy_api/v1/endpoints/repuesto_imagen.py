from typing import Annotated
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, Path
from fastapi.responses import FileResponse, Response

from legacy_api import imagenes_repuesto as imagenes
from legacy_api.deps import DB
from legacy_api.cache import cachear
from legacy_api.schemas.repuesto_imagen_schema import RepuestoImagenOut
from shared.repositories.repuesto_imagen_repository import RepuestoImagenRepository

router = APIRouter(prefix="/repuestos", tags=["repuestos"])
repo = RepuestoImagenRepository()


@router.get("/{id_repuesto}/imagenes", response_model=list[RepuestoImagenOut])
@cachear(list[RepuestoImagenOut], ttl=60)
def listar_imagenes(id_repuesto: int, db: DB):
    codigo = repo.codigo(db, id_repuesto)
    if codigo is None:
        raise HTTPException(404, "Repuesto no encontrado")
    return [RepuestoImagenOut(orden=o) for o in imagenes.ordenes(codigo)]


@router.get("/{id_repuesto}/imagenes/{orden}", response_class=Response)
def obtener_imagen(id_repuesto: int, orden: Annotated[int, Path(ge=1)], db: DB):
    codigo = repo.codigo(db, id_repuesto)
    nombre = imagenes.archivo(codigo, orden) if codigo else None
    if nombre is None:
        raise HTTPException(404, "Imagen no encontrada")

    if imagenes.ACCEL:
        # el API autentica y decide; nginx entrega el archivo (ver location /_imagenes/)
        return Response(headers={"X-Accel-Redirect": f"/_imagenes/{quote(nombre)}"})
    return FileResponse(
        imagenes.DIRECTORIO / nombre,
        media_type="image/webp",
        headers={"Cache-Control": "private, no-cache"},
    )
