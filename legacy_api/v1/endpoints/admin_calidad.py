from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.esquema import leer_esquema
from legacy_api.schemas.admin import CalidadOut, ChequeoOut, RelacionOut

router = APIRouter(prefix="/admin", tags=["admin"])

# (clave, título, SQL que cuenta los casos, SQL que los muestra)
_FIJOS = (
    (
        "stock_negativo",
        "Existencias con stock negativo",
        """SELECT count(*) FROM existencia_stock WHERE "Stock" < 0""",
        """SELECT * FROM existencia_stock WHERE "Stock" < 0 ORDER BY "Stock" LIMIT 100""",
    ),
    (
        "movimientos_futuros",
        "Movimientos de ficha con fecha futura",
        """SELECT count(*) FROM ficha_stock WHERE "FechaMov" > CURRENT_DATE + 1""",
        """SELECT * FROM ficha_stock WHERE "FechaMov" > CURRENT_DATE + 1
           ORDER BY "FechaMov" DESC LIMIT 100""",
    ),
    (
        "repuestos_sin_descripcion",
        "Repuestos sin descripción",
        """SELECT count(*) FROM repuesto
           WHERE "Descripcion" IS NULL OR btrim("Descripcion") = ''""",
        """SELECT * FROM repuesto WHERE "Descripcion" IS NULL OR btrim("Descripcion") = ''
           ORDER BY "IDRepuesto" LIMIT 100""",
    ),
)


def _q(nombre: str) -> str:
    return '"' + nombre.replace('"', '""') + '"'


def _huerfanos(relaciones: list[RelacionOut]) -> list[tuple[str, str, str, str]]:
    """Una unión deducida no tiene FK que la proteja: se cuentan las filas sin padre."""
    chequeos = []
    for r in relaciones:
        if r.real:
            continue
        hijo, col, padre, pcol = (
            _q(x) for x in (r.tabla, r.columna, r.ref_tabla, r.ref_columna)
        )
        cuerpo = (
            f"FROM {hijo} h WHERE h.{col} IS NOT NULL AND NOT EXISTS "
            f"(SELECT 1 FROM {padre} p WHERE p.{pcol} = h.{col})"
        )
        chequeos.append(
            (
                f"huerfanos_{r.tabla}_{r.columna}",
                f"{r.tabla}.{r.columna} sin {r.ref_tabla} (unión deducida)",
                f"SELECT count(*) {cuerpo}",
                f"SELECT h.* {cuerpo} LIMIT 100",
            )
        )
    return chequeos


def _correr(db: DB, clave: str, titulo: str, conteo: str, detalle: str) -> ChequeoOut:
    n, error = None, None
    db.rollback()  # transacción limpia: SET TRANSACTION tiene que ir primero
    try:
        db.execute(text("SET TRANSACTION READ ONLY"))
        db.execute(text("SET LOCAL statement_timeout = '30s'"))
        n = db.scalar(text(conteo))
    except SQLAlchemyError as e:
        error = str(getattr(e, "orig", e)).strip()
    finally:
        db.rollback()
    return ChequeoOut(clave=clave, titulo=titulo, n=n, error=error, detalle_sql=detalle)


@router.get("/calidad", response_model=CalidadOut)
def calidad(db: DB, u: REQ_OWNER):
    chequeos = [*_FIJOS, *_huerfanos(leer_esquema().relaciones)]
    return CalidadOut(chequeos=[_correr(db, *c) for c in chequeos])
