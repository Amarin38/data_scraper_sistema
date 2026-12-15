from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.schemas.admin import (
    ConsultaGuardadaIn,
    ConsultaGuardadaOut,
    HistorialOut,
)
from shared.db.models.consulta_guardada_model import ConsultaGuardadaModel
from shared.db.models.consulta_sql_log_model import ConsultaSqlLogModel
from shared.db.models.usuario_model import UsuarioModel

router = APIRouter(prefix="/admin", tags=["admin"])

_MAX_SQL = 20_000  # caracteres de cada consulta que se devuelven en el historial


@router.get("/historial", response_model=list[HistorialOut])
def historial(db: DB, u: REQ_OWNER, limite: int = Query(100, ge=1, le=500)):
    log = ConsultaSqlLogModel
    filas = db.execute(
        select(
            log.IDLog,
            UsuarioModel.User,
            func.left(log.Sql, _MAX_SQL + 1),
            log.Escritura,
            log.Ms,
            log.Filas,
            log.Error,
            log.Fecha,
        )
        .join(UsuarioModel, UsuarioModel.IDUsuario == log.IDUsuario, isouter=True)
        .order_by(log.IDLog.desc())
        .limit(limite)
    ).all()
    return [
        HistorialOut(
            id=id_log,
            usuario=usuario or "?",
            sql=sql[:_MAX_SQL],
            truncado=len(sql) > _MAX_SQL,
            escritura=escritura,
            ms=ms,
            filas=filas_,
            error=error,
            fecha=fecha,
        )
        for id_log, usuario, sql, escritura, ms, filas_, error, fecha in filas
    ]


def _guardada(c: ConsultaGuardadaModel) -> ConsultaGuardadaOut:
    return ConsultaGuardadaOut(
        id=c.IDConsulta, nombre=c.Nombre, sql=c.Sql, fecha=c.Fecha
    )


@router.get("/consultas", response_model=list[ConsultaGuardadaOut])
def listar_consultas(db: DB, u: REQ_OWNER):
    cs = db.scalars(
        select(ConsultaGuardadaModel).order_by(ConsultaGuardadaModel.Nombre)
    )
    return [_guardada(c) for c in cs]


@router.post("/consultas", response_model=ConsultaGuardadaOut, status_code=201)
def guardar_consulta(body: ConsultaGuardadaIn, db: DB, u: REQ_OWNER):
    c = ConsultaGuardadaModel(
        IDUsuario=u.IDUsuario, Nombre=body.nombre.strip(), Sql=body.sql
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return _guardada(c)


@router.delete("/consultas/{id_consulta}", status_code=204)
def borrar_consulta(id_consulta: int, db: DB, u: REQ_OWNER):
    c = db.get(ConsultaGuardadaModel, id_consulta)
    if not c:
        raise HTTPException(404, "No existe esa consulta")
    db.delete(c)
    db.commit()
