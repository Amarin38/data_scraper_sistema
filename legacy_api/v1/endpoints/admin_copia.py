import os
from pathlib import Path

from fastapi import APIRouter, HTTPException
from sqlalchemy import text

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.estado_carga import en_curso
from legacy_api.schemas.admin import CopiaIn, CopiaOut

router = APIRouter(prefix="/admin", tags=["admin"])

# La API no toca Docker: deja un archivo y systemd (copiar-test.path) lanza el script en el host.
DIRECTORIO = Path(os.getenv("SOLICITUDES_DIR", "/solicitudes"))
PEDIDO = DIRECTORIO / "copiar-test"
ESTADO = DIRECTORIO / "copiar-test.estado"
BASE_TEST = "estadisticas_dota_test"


def _estado() -> dict[str, str]:
    try:
        lineas = ESTADO.read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        return {}
    return dict(l.split("=", 1) for l in lineas if "=" in l)


@router.get("/copia-test", response_model=CopiaOut)
def estado_copia(u: REQ_OWNER):
    e = _estado()
    return CopiaOut(
        disponible=DIRECTORIO.is_dir(),
        pendiente=PEDIDO.exists(),
        estado=e.get("estado"),
        inicio=e.get("inicio"),
        fin=e.get("fin"),
        mensaje=e.get("mensaje"),
        dump=e.get("dump"),
    )


@router.post("/copia-test", status_code=202)
def pedir_copia(body: CopiaIn, db: DB, u: REQ_OWNER):
    if not DIRECTORIO.is_dir():
        raise HTTPException(503, "La copia a test solo está disponible en producción")
    if db.scalar(text("SELECT current_database()")).endswith("_test"):
        raise HTTPException(409, "Este entorno ya es el de pruebas")
    if body.confirmar != BASE_TEST:
        raise HTTPException(400, f"Para confirmar, escribí {BASE_TEST}")
    if en_curso(db):
        raise HTTPException(409, "Hay una carga de datos en curso")
    if PEDIDO.exists() or _estado().get("estado") == "corriendo":
        raise HTTPException(409, "Ya hay una copia en curso")
    PEDIDO.write_text(f"{u.User}\n", encoding="utf-8")
    return {"pedida": True}
