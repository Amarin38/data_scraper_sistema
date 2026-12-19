from sqlalchemy import select

from shared.db.models.repuesto_model import RepuestoModel, codigo_expr

MAX_IDS = 50_000


class ComparadorRepository:
    """Consumo mensual de los repuestos elegidos: una fila por repuesto, una columna por mes."""

    codigo_col = codigo_expr()

    def ids_por_filtro(
        self,
        db,
        conjunto: str | None,
        descripcion: str | None,
        codigo: str | None,
        critico: bool,
    ) -> list[int]:
        """IDs de los repuestos que cumplen los filtros (mismos criterios que el listado)."""
        rep = RepuestoModel
        stmt = select(rep.IDRepuesto).order_by(rep.IDRepuesto).limit(MAX_IDS)
        if conjunto:
            stmt = stmt.where(rep.Conjunto == conjunto)
        for palabra in (descripcion or "").split():
            stmt = stmt.where(rep.Descripcion.icontains(palabra, autoescape=True))
        if codigo:
            stmt = stmt.where(self.codigo_col.ilike(f"%{codigo}%"))
        if critico:
            stmt = stmt.where(rep.Critico.is_(True))
        return list(db.scalars(stmt))
