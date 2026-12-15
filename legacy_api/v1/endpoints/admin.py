import time
from itertools import chain

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from legacy_api.auth import REQ_OWNER
from legacy_api.consola import ejecutar, exportar_csv
from legacy_api.deps import DB
from legacy_api.esquema import leer_esquema
from legacy_api.schemas.admin import EsquemaOut, SqlIn, SqlOut
from shared.db.models.consulta_sql_log_model import ConsultaSqlLogModel
from shared.db.models.usuario_model import UsuarioModel

router = APIRouter(prefix="/admin", tags=["admin"])


def _auditar(
    db: Session,
    u: UsuarioModel,
    sql: str,
    escritura: bool,
    ms: int,
    filas: int | None,
    error: str | None,
) -> None:
    db.add(
        ConsultaSqlLogModel(
            IDUsuario=u.IDUsuario,
            Sql=sql,
            Escritura=escritura,
            Ms=ms,
            Filas=filas,
            Error=error,
        )
    )
    db.commit()


@router.post("/sql", response_model=SqlOut)
def ejecutar_sql(body: SqlIn, db: DB, u: REQ_OWNER):
    t0 = time.perf_counter()
    resultado, error = None, None
    try:
        resultado = ejecutar(body.sql, body.escritura)
        return resultado
    except HTTPException as e:
        error = str(e.detail)
        raise
    finally:
        filas = None
        if resultado:
            filas = (
                resultado["afectadas"]
                if resultado["afectadas"] is not None
                else len(resultado["filas"])
            )
        ms = int((time.perf_counter() - t0) * 1000)
        _auditar(db, u, body.sql, body.escritura, ms, filas, error)


@router.post("/sql/csv")
def exportar_sql(body: SqlIn, db: DB, u: REQ_OWNER):
    """Descarga el resultado completo (solo lecturas, hasta 500.000 filas)."""
    flujo = exportar_csv(body.sql)
    try:
        primero = next(
            flujo
        )  # ejecuta la consulta: los errores salen acá, antes de responder
    except HTTPException as e:
        _auditar(db, u, body.sql, False, 0, None, str(e.detail))
        raise
    try:
        _auditar(db, u, body.sql, False, 0, None, None)
    except Exception:
        flujo.close()  # suelta el candado
        raise
    return StreamingResponse(
        chain([primero], flujo),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="consulta.csv"'},
    )


@router.get("/base")
def base(u: REQ_OWNER):
    return {"base": ejecutar("SELECT current_database()", False)["filas"][0][0]}


@router.get("/esquema", response_model=EsquemaOut)
def esquema(u: REQ_OWNER):
    return leer_esquema()
