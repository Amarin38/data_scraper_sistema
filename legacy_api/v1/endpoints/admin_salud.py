from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import text

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.estado_carga import en_curso
from legacy_api.schemas.admin import (
    ConexionOut,
    IndiceSinUsoOut,
    SaludOut,
    TablaSaludOut,
)

router = APIRouter(prefix="/admin", tags=["admin"])

# Consultas fijas con la sesión normal: `consola_owner` no ve `pg_stat_activity` de otros roles.

_INFO = """
SELECT current_database(), pg_database_size(current_database()),
       current_setting('server_version'), current_setting('max_connections')::int,
       current_setting('shared_buffers'), current_setting('work_mem'),
       (SELECT stats_reset FROM pg_stat_database WHERE datname = current_database())"""

_CONEXIONES = """
SELECT pid, COALESCE(usename, ''), COALESCE(host(client_addr), 'local'), state,
       COALESCE(EXTRACT(EPOCH FROM now() - state_change)::int, 0),
       left(COALESCE(query, ''), 200), COALESCE(application_name, '')
FROM pg_stat_activity
WHERE datname = current_database() AND backend_type = 'client backend'
  AND pid <> pg_backend_pid()
ORDER BY state_change"""

_TABLAS = """
SELECT relname, pg_total_relation_size(relid), n_live_tup, n_dead_tup,
       last_autovacuum, GREATEST(last_analyze, last_autoanalyze)
FROM pg_stat_user_tables
ORDER BY 2 DESC LIMIT 15"""

_INDICES = """
SELECT s.indexrelname, s.relname, pg_relation_size(s.indexrelid)
FROM pg_stat_user_indexes s JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.idx_scan = 0 AND NOT i.indisunique AND NOT i.indisprimary
ORDER BY 3 DESC LIMIT 15"""

_CERRAR = """
SELECT pg_terminate_backend(pid) FROM pg_stat_activity
WHERE pid = :pid AND datname = current_database() AND backend_type = 'client backend'
  AND state = 'idle' AND pid <> pg_backend_pid()"""

_CERRAR_INACTIVAS = """
SELECT count(*) FILTER (WHERE pg_terminate_backend(pid)) FROM pg_stat_activity
WHERE datname = current_database() AND backend_type = 'client backend'
  AND state = 'idle' AND pid <> pg_backend_pid()
  AND state_change < now() - make_interval(mins => :minutos)"""


@router.get("/salud", response_model=SaludOut)
def salud(db: DB, u: REQ_OWNER):
    base, bytes_base, version, max_con, shared, work, stats = db.execute(
        text(_INFO)
    ).one()
    return SaludOut(
        base=base,
        bytes_base=bytes_base,
        version=version,
        max_conexiones=max_con,
        shared_buffers=shared,
        work_mem=work,
        stats_desde=stats,
        conexiones=[
            ConexionOut(
                pid=pid,
                usuario=usuario,
                origen=origen,
                estado=estado,
                segundos=segundos,
                consulta=consulta,
                aplicacion=aplicacion,
            )
            for pid, usuario, origen, estado, segundos, consulta, aplicacion in db.execute(
                text(_CONEXIONES)
            )
        ],
        tablas=[
            TablaSaludOut(
                tabla=t,
                bytes=b,
                filas_vivas=vivas,
                filas_muertas=muertas,
                ultimo_autovacuum=av,
                ultimo_analyze=an,
            )
            for t, b, vivas, muertas, av, an in db.execute(text(_TABLAS))
        ],
        indices_sin_uso=[
            IndiceSinUsoOut(indice=i, tabla=t, bytes=b)
            for i, t, b in db.execute(text(_INDICES))
        ],
    )


def _exigir_sin_carga(db: DB) -> None:
    if en_curso(db):
        raise HTTPException(
            409, "Hay una carga de datos en curso: esperá a que termine"
        )


@router.delete("/conexiones/{pid}")
def cerrar_conexion(pid: int, db: DB, u: REQ_OWNER):
    """Cierra una conexión inactiva (`idle`); nunca una activa ni una en transacción."""
    _exigir_sin_carga(db)
    if db.scalar(text(_CERRAR), {"pid": pid}) is None:
        raise HTTPException(409, "La conexión ya no está inactiva")
    return {"cerrada": True}


@router.post("/conexiones/cerrar-inactivas")
def cerrar_inactivas(db: DB, u: REQ_OWNER, minutos: int = Query(5, ge=1, le=1440)):
    _exigir_sin_carga(db)
    return {"cerradas": db.scalar(text(_CERRAR_INACTIVAS), {"minutos": minutos})}
