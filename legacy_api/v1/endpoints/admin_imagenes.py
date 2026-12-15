import io
import os
import re
import threading

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import func, select

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.imagenes_repuesto import DIRECTORIO, archivo, codigos, ordenes
from legacy_api.schemas.admin import FaltanteOut, FaltantesOut, ImagenSubidaOut
from shared.db.models.existencia_stock_model import ExistenciaStockModel
from shared.db.models.repuesto_model import RepuestoModel, codigo_expr
from shared.repositories.repuesto_imagen_repository import RepuestoImagenRepository

router = APIRouter(prefix="/admin", tags=["admin"])

LIMITE_BYTES = 25 * 1024 * 1024
LADO_MAX = 1600  # igual que optimizar-imagenes.sh
CALIDAD = 80
Image.MAX_IMAGE_PIXELS = 60_000_000

_CODIGO = re.compile(
    r"[\w.\-]+"
)  # el nombre del archivo sale del código, nunca del cliente
_escribiendo = threading.Lock()


@router.get("/imagenes/faltantes", response_model=FaltantesOut)
def faltantes(
    db: DB,
    u: REQ_OWNER,
    limite: int = Query(60, ge=1, le=500),
    q: str = "",
):
    """Repuestos sin imagen, primero los de más consumo."""
    consumo = (
        select(func.coalesce(func.max(ExistenciaStockModel.Consumo12Meses), 0))
        .where(ExistenciaStockModel.IDRepuesto == RepuestoModel.IDRepuesto)
        .scalar_subquery()
    )
    codigo = codigo_expr()
    filas = db.execute(
        select(
            RepuestoModel.IDRepuesto, codigo, RepuestoModel.Descripcion, consumo
        ).order_by(consumo.desc(), codigo)
    ).all()
    con = codigos()
    sin = [f for f in filas if f[1] not in con]
    total_sin = len(sin)
    buscado = q.strip().lower()
    if buscado:
        sin = [
            f for f in sin if buscado in f[1].lower() or buscado in (f[2] or "").lower()
        ]
    return FaltantesOut(
        total=len(filas),
        con_imagen=len(filas) - total_sin,
        faltantes=[
            FaltanteOut(id=i, codigo=c, descripcion=d, consumo_12m=float(m))
            for i, c, d, m in sin[:limite]
        ],
    )


def _decodificar(datos: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(datos))
        img.load()  # decodifica entera: un archivo truncado falla acá
    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        SyntaxError,
        ValueError,
    ) as e:
        raise HTTPException(400, "El archivo no es una imagen válida") from e
    img = ImageOps.exif_transpose(img)
    img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
    img.thumbnail((LADO_MAX, LADO_MAX), Image.Resampling.LANCZOS)
    return img


def _guardar(codigo: str, datos: bytes) -> int:
    """Escribe la imagen como `codigo.webp` o la siguiente `codigo-N.webp`; devuelve N."""
    img = _decodificar(datos)
    try:
        with _escribiendo:
            existentes = ordenes(codigo)
            if not existentes:
                orden, nombre = 1, f"{codigo}.webp"
            else:
                if existentes == [1] and archivo(codigo, 1) == f"{codigo}.webp":
                    # al sumar una segunda, la suelta pasa a ser la n.º 1 (las numeradas ganan)
                    os.replace(
                        DIRECTORIO / f"{codigo}.webp", DIRECTORIO / f"{codigo}-1.webp"
                    )
                orden = max(existentes) + 1
                nombre = f"{codigo}-{orden}.webp"
            tmp = DIRECTORIO / f".{nombre}.tmp"
            img.save(tmp, "WEBP", quality=CALIDAD, method=4)
            os.replace(
                tmp, DIRECTORIO / nombre
            )  # rename atómico: la carpeta conserva el inodo
    except OSError as e:
        raise HTTPException(
            503, "No se puede escribir en la carpeta de imágenes (¿solo lectura?)"
        ) from e
    return orden


@router.post("/imagenes/{id_repuesto}", response_model=ImagenSubidaOut, status_code=201)
async def subir_imagen(id_repuesto: int, request: Request, db: DB, u: REQ_OWNER):
    """El cuerpo es el archivo crudo (sin multipart); se convierte a WebP de 1600 px."""
    codigo = await run_in_threadpool(RepuestoImagenRepository().codigo, db, id_repuesto)
    if codigo is None:
        raise HTTPException(404, "No existe ese repuesto")
    if not _CODIGO.fullmatch(codigo):
        raise HTTPException(
            400, "El código del repuesto no sirve como nombre de archivo"
        )
    largo = int(request.headers.get("content-length") or 0)
    if not 0 < largo <= LIMITE_BYTES:
        raise HTTPException(413, "La imagen tiene que pesar hasta 25 MB")
    datos = await request.body()
    return ImagenSubidaOut(orden=await run_in_threadpool(_guardar, codigo, datos))
