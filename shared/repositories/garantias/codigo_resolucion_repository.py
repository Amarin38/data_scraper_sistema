from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.db.models.garantias import CODIGO_INICIAL, CodigoResolucionModel


def listar(db: Session) -> list[CodigoResolucionModel]:
    """Todo el catálogo (también los dados de baja: los usan resoluciones viejas).
    Ordenado como el desplegable: categoría (orden del enum) y después Orden."""
    return list(
        db.scalars(
            select(CodigoResolucionModel).order_by(
                CodigoResolucionModel.Categoria,
                CodigoResolucionModel.Orden,
                CodigoResolucionModel.Codigo,
            )
        )
    )


def id_inicial(db: Session) -> int:
    """IDCodigo de P-1, con el que nace cada repuesto."""
    id_codigo = db.scalar(
        select(CodigoResolucionModel.IDCodigo).where(
            CodigoResolucionModel.Codigo == CODIGO_INICIAL
        )
    )
    if id_codigo is None:
        raise RuntimeError(f"Falta el código {CODIGO_INICIAL} en codigo_resolucion")
    return id_codigo
