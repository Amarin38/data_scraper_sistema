from datetime import date

from dateutil.relativedelta import relativedelta
from sqlalchemy import (
    Numeric,
    and_,
    case,
    cast,
    delete,
    func,
    insert,
    literal,
    select,
    update,
)

from shared.core.constants import TODAY
from shared.core.enums import CabecerasEnum
from shared.db.models.existencia_stock_model import ExistenciaStockModel
from shared.db.models.ficha_stock_model import FichaStockModel
from shared.db.models.repuesto_model import RepuestoModel, codigo_expr
from shared.db.views.consumo_mensual_deposito import t as consumo_dep
from shared.repositories.base_repository import BaseRepository

MIN_MESES_CON_DATOS = 6
DEPOSITO_EXISTENCIA = "Megabus"
MESES_SIN_USO = 24


def rango_meses(desde: date | None, hasta: date | None, defecto: int = 12):
    """(ini, fin, n): meses cerrados, fin exclusivo, nunca incluye el mes actual."""
    hoy_mes = date.today().replace(day=1)
    if hasta:
        fin = min(hasta.replace(day=1) + relativedelta(months=1), hoy_mes)
    else:
        fin = hoy_mes
    ini = desde.replace(day=1) if desde else fin - relativedelta(months=defecto)
    n = (fin.year - ini.year) * 12 + fin.month - ini.month
    return ini, fin, n


def ventana_precalculada(mm: dict) -> bool:
    """True si el pedido usa el depósito y la ventana que la carga ya dejó calculados."""
    ini, fin, _ = rango_meses(None, None)
    return mm["deposito"] == DEPOSITO_EXISTENCIA and (mm["ini"], mm["fin"]) == (
        ini,
        fin,
    )


# columnas por las que se puede ordenar (lista cerrada: nunca se arma SQL con texto del usuario)
ORDEN_PERMITIDO = (
    "Codigo",
    "Descripcion",
    "Condicion",
    "Conjunto",
    "Critico",
    "FechaExistencia",
    "Stock",
    "Minimo",
    "Maximo",
    "Reponer",
)


def limite_sin_uso() -> date:
    return date.today().replace(day=1) - relativedelta(months=MESES_SIN_USO)


class ExistenciaStockRepository(BaseRepository[ExistenciaStockModel]):
    model = ExistenciaStockModel
    codigo_col = codigo_expr()

    def _select_base(self, mm: dict | None = None):
        stock = func.coalesce(self.model.Stock, 0)

        exprs = {
            "Codigo": self.codigo_col,
            "Descripcion": RepuestoModel.Descripcion,
            "Condicion": RepuestoModel.Condicion,
            "Conjunto": RepuestoModel.Conjunto,
            "Critico": RepuestoModel.Critico,
            "FechaExistencia": self.model.FechaExistencia,
            "Stock": stock,
        }

        if mm is None:
            nulo = cast(literal(None), Numeric)
            exprs.update({"Minimo": nulo, "Maximo": nulo, "Reponer": nulo})
            demanda = None
        else:
            if ventana_precalculada(mm):
                # sin join ni agregado: columnas llenadas por insert_existencia
                total = self.model.Consumo12Meses
                meses = self.model.MesesConDatos
                demanda = None
            else:
                # rango o depósito distintos del de por defecto: se agrega al vuelo
                c = consumo_dep.c
                demanda = (
                    select(
                        c.IDRepuesto,
                        func.sum(c.consumo).label("Total"),
                        func.count().label("Meses"),
                    )
                    .where(
                        c.Deposito == mm["deposito"],
                        c.mes >= mm["ini"],
                        c.mes < mm["fin"],
                    )
                    .group_by(c.IDRepuesto)
                    .subquery("demanda")
                )
                total, meses = demanda.c.Total, demanda.c.Meses

            # total * meses / n (y no total / n * meses): evita errores de redondeo en ceil
            aplica = meses >= mm["min_datos"]
            minimo = case((aplica, func.ceil(total * mm["meses_min"] / mm["n"])))
            maximo = case((aplica, func.ceil(total * mm["meses_max"] / mm["n"])))
            exprs.update(
                {
                    "Minimo": minimo,
                    "Maximo": maximo,
                    "Reponer": case((stock < minimo, maximo - stock), else_=0),
                }
            )

        limite = date.today().replace(day=1) - relativedelta(months=MESES_SIN_USO)
        sin_uso = func.coalesce(self.model.UltimoConsumo < limite, True)

        stmt = (
            select(
                RepuestoModel.IDRepuesto,
                exprs["Codigo"].label("Codigo"),
                RepuestoModel.Descripcion,
                RepuestoModel.Condicion,
                RepuestoModel.Conjunto,
                RepuestoModel.Critico,
                stock.label("Stock"),
                self.model.FechaExistencia,
                exprs["Minimo"].label("Minimo"),
                exprs["Maximo"].label("Maximo"),
                exprs["Reponer"].label("Reponer"),
                self.model.UltimoConsumo,
                sin_uso.label("SinUso"),
            )
            .select_from(RepuestoModel)
            .outerjoin(
                self.model,
                and_(
                    self.model.IDRepuesto == RepuestoModel.IDRepuesto,
                    self.model.Cabecera == CabecerasEnum.MEGABUS,
                ),
            )
        )
        if demanda is not None:
            stmt = stmt.outerjoin(
                demanda, demanda.c.IDRepuesto == RepuestoModel.IDRepuesto
            )

        stmt._orden_exprs = exprs  # expresiones por nombre, para ordenar
        # True si mínimo/máximo salen solo de columnas de existencia_stock (sin agregado al vuelo)
        stmt._precalculado = mm is None or ventana_precalculada(mm)
        return stmt

    def _filtrar(
        self,
        stmt,
        conjunto,
        descripcion,
        codigo,
        con_max_min=False,
        critico=False,
        incluir_sin_uso=False,
    ):
        if conjunto:
            stmt = stmt.where(RepuestoModel.Conjunto == conjunto)

        if descripcion:
            for palabra in descripcion.split():
                stmt = stmt.where(
                    RepuestoModel.Descripcion.icontains(palabra, autoescape=True)
                )
        if codigo:
            stmt = stmt.where(self.codigo_col.ilike(f"%{codigo}%"))

        if critico:
            stmt = stmt.where(RepuestoModel.Critico.is_(True))

        if con_max_min:
            # solo los que tienen mínimo y máximo (suficientes meses con datos)
            stmt = stmt.where(
                stmt.selected_columns.Minimo.is_not(None),
                stmt.selected_columns.Reponer != 0,
            ).order_by(stmt.selected_columns.Reponer.desc())

        if not incluir_sin_uso:
            stmt = stmt.where(self.model.UltimoConsumo >= limite_sin_uso())

        sin_filtros = not (
            conjunto
            or descripcion
            or codigo
            or con_max_min
            or critico
            or not incluir_sin_uso
        )
        total_stmt = None
        if sin_filtros:
            total_stmt = select(func.count()).select_from(RepuestoModel)
        elif (
            getattr(stmt, "_precalculado", False)
            and not (conjunto or descripcion or codigo or critico)
            and (not incluir_sin_uso or con_max_min)
        ):
            # Sin filtros sobre repuesto, y los que quedan (UltimoConsumo, mínimo/máximo)
            # descartan los repuestos sin fila de Megabus. (IDRepuesto, Cabecera) es único
            # y IDRepuesto FK: cada fila de Megabus tiene exactamente un repuesto, así que
            # la cuenta sale de existencia_stock sola, sin el join.
            total_stmt = (
                select(func.count())
                .select_from(self.model)
                .where(self.model.Cabecera == CabecerasEnum.MEGABUS)
            )
            if not incluir_sin_uso:
                total_stmt = total_stmt.where(
                    self.model.UltimoConsumo >= limite_sin_uso()
                )
            if con_max_min:
                total_stmt = total_stmt.where(
                    stmt.selected_columns.Minimo.is_not(None),
                    stmt.selected_columns.Reponer != 0,
                )

        return stmt, total_stmt

    def _orden(self, stmt, orden: str | None, direccion: str):
        """Orden pedido por el usuario; siempre desempata por IDRepuesto."""
        exprs = getattr(stmt, "_orden_exprs", {})
        if orden not in ORDEN_PERMITIDO or orden not in exprs:
            return None
        col = exprs[orden]
        col = col.desc() if direccion == "desc" else col.asc()
        return (col.nulls_last(), RepuestoModel.IDRepuesto.asc())

    def get_existencias(
        self,
        db,
        descripcion,
        codigo,
        conjunto,
        limit,
        page,
        mm=None,
        con_max_min=False,
        orden=None,
        direccion="asc",
        critico=False,
        incluir_sin_uso=False,
    ):
        stmt, total_stmt = self._filtrar(
            self._select_base(mm),
            conjunto,
            descripcion,
            codigo,
            con_max_min,
            critico,
            incluir_sin_uso,
        )
        order_cols = self._orden(stmt, orden, direccion) or (
            RepuestoModel.Descripcion.asc(),
            RepuestoModel.IDRepuesto.asc(),
        )

        return self._paginar_offset(
            db,
            stmt,
            limit,
            page,
            order_cols=order_cols,
            total_stmt=total_stmt,
        )

    def stmt_exportar(
        self,
        conjunto,
        descripcion,
        codigo,
        mm=None,
        con_max_min=False,
        orden=None,
        direccion="asc",
        critico=False,
        incluir_sin_uso=False,
    ):
        stmt, _ = self._filtrar(
            self._select_base(mm),
            conjunto,
            descripcion,
            codigo,
            con_max_min,
            critico,
            incluir_sin_uso,
        )
        order_cols = self._orden(stmt, orden, direccion) or (
            self.codigo_col.desc(),
            RepuestoModel.IDRepuesto.asc(),
        )
        return stmt.order_by(None).order_by(*order_cols)

    def por_ids(self, db, ids: list[int], mm: dict | None = None) -> list[dict]:
        """Las mismas columnas que el listado, solo para estos repuestos."""
        stmt = self._select_base(mm).where(RepuestoModel.IDRepuesto.in_(ids))
        return [dict(f) for f in db.execute(stmt).mappings().all()]

    def stock_actual(self, db, id_repuesto: int):
        """(Stock, FechaExistencia) del repuesto, o (None, None) si no hay fila."""
        fila = db.execute(
            select(self.model.Stock, self.model.FechaExistencia)
            .where(
                self.model.IDRepuesto == id_repuesto,
                self.model.Cabecera == CabecerasEnum.MEGABUS,
            )
            .order_by(self.model.FechaExistencia.desc())
            .limit(1)
        ).first()
        return (fila[0], fila[1]) if fila else (None, None)

    def insert_existencia(self, db, cabecera: CabecerasEnum) -> int:
        """Reemplaza las filas de `cabecera` en existencia_stock con la suma de ficha_stock."""
        f = FichaStockModel
        c = consumo_dep.c

        ultimo = (
            select(c.IDRepuesto, func.max(c.mes).label("Ultimo"))
            .where(c.consumo > 0)
            .group_by(c.IDRepuesto)
            .cte("ultimo")
        )

        suma = (
            select(
                f.IDRepuesto,
                func.sum(f.Cantidad),
                literal(TODAY),
                literal(cabecera.value).cast(self.model.Cabecera.type),
                func.max(ultimo.c.Ultimo),
            )
            .select_from(f)
            .outerjoin(ultimo, ultimo.c.IDRepuesto == f.IDRepuesto)
            .where(f.Deposito == cabecera)
            .group_by(f.IDRepuesto)
        )

        sin_ficha = select(
            ultimo.c.IDRepuesto,
            literal(0),
            literal(TODAY),
            literal(cabecera.value).cast(self.model.Cabecera.type),
            ultimo.c.Ultimo,
        ).where(
            ultimo.c.Ultimo >= limite_sin_uso(),
            ultimo.c.IDRepuesto.not_in(
                select(f.IDRepuesto).where(f.Deposito == cabecera).distinct()
            ),
        )
        union = suma.union_all(sin_ficha).subquery("existencias")

        # solo las filas de este depósito (TRUNCATE borraría todos y bloquea las lecturas)
        db.execute(delete(self.model).where(self.model.Cabecera == cabecera))
        db.execute(
            insert(self.model).from_select(
                ["IDRepuesto", "Stock", "FechaExistencia", "Cabecera", "UltimoConsumo"],
                select(union),
            )
        )

        # Demanda de la ventana por defecto (la misma que usa el listado sin parámetros)
        ini, fin, _ = rango_meses(None, None)
        demanda = (
            select(
                c.IDRepuesto,
                func.sum(c.consumo).label("Total"),
                func.count().label("Meses"),
            )
            .where(c.Deposito == cabecera.value, c.mes >= ini, c.mes < fin)
            .group_by(c.IDRepuesto)
            .cte("demanda")
        )
        db.execute(
            update(self.model)
            .where(
                self.model.IDRepuesto == demanda.c.IDRepuesto,
                self.model.Cabecera == cabecera,
            )
            .values(Consumo12Meses=demanda.c.Total, MesesConDatos=demanda.c.Meses)
        )

        n = db.scalar(
            select(func.count())
            .select_from(self.model)
            .where(self.model.Cabecera == cabecera)
        )
        if n == 0:
            db.rollback()  # deshace el DELETE
            raise RuntimeError(
                f"ficha_stock no tiene filas para '{cabecera.value}': "
                f"existencia_stock de '{cabecera.value}' no se modificó"
            )
        db.commit()
        return n
