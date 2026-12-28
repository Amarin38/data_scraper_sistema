from fastapi import APIRouter
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.esquema import leer_esquema
from legacy_api.schemas.admin import CalidadOut, ChequeoOut, RelacionOut

router = APIRouter(prefix="/admin", tags=["admin"])

def _normal(columna: str) -> str:
    """Mismo criterio que el envío: sin mayúsculas, acentos ni signos."""
    return (
        f"regexp_replace(translate(upper({columna}::text), 'ÁÉÍÓÚÜÑ', 'AEIOUUN'), "
        "'[^A-Z0-9]', '', 'g')"
    )


# a estos usuarios no les puede llegar el mail de sus garantías
_SIN_MAIL = f"""FROM usuario u WHERE u."Activo" AND u."Cabecera" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM cabecera c WHERE btrim(COALESCE(c."Mail", '')) <> ''
    AND {_normal('c."Nombre"')} = {_normal('u."Cabecera"')})"""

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
    (
        "mails_fallidos",
        "Mails de garantías que no salieron",
        """SELECT count(*) FROM garantia_resolucion WHERE "MailError" IS NOT NULL""",
        """SELECT "IDGarantiaItem", "MailError", "Actualizado" FROM garantia_resolucion
           WHERE "MailError" IS NOT NULL ORDER BY "Actualizado" DESC LIMIT 100""",
    ),
    (
        "cabeceras_sin_mail",
        "Usuarios activos con una cabecera sin mail en Maestros",
        f"SELECT count(*) {_SIN_MAIL}",
        f"""SELECT u."User", u."Cabecera" {_SIN_MAIL} ORDER BY 1 LIMIT 100""",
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
                f"{r.tabla}: {r.columna} que no existe en {r.ref_tabla}",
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
