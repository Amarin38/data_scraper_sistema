from sqlalchemy import Date, Text, cast, column, func, select, table

from shared.core.enums import TipoMovEnum
from shared.db.models.ficha_stock_model import FichaStockModel as ficha
from shared.db.models.repuesto_model import RepuestoModel
from shared.db.views._ddl import CreateMatView

NOMBRE = "gasto_mensual_deposito"

_deposito = cast(ficha.Deposito, Text).label("Deposito")
_mes = cast(func.date_trunc("month", ficha.FechaMov), Date).label("mes")
_gasto = (-func.sum(ficha.Cantidad * func.coalesce(ficha.PrecioUnitario, 0))).label(
    "gasto"
)

# sin transferencias: el gasto real está en el depósito donde se usa el repuesto
SELECT = (
    select(_deposito, _mes, _gasto)
    .join(RepuestoModel, RepuestoModel.IDRepuesto == ficha.IDRepuesto)
    .where(
        ficha.TipoMov == TipoMovEnum.SALIDA,
        ficha.Deposito.is_not(None),
        ficha.DepositoTransfer.is_(None),
        RepuestoModel.Conjunto.not_in(["SERVICIOS"]),
    )
    .group_by(_deposito, _mes)
)

CREAR = [
    CreateMatView(NOMBRE, SELECT),
    f'CREATE UNIQUE INDEX IF NOT EXISTS ux_{NOMBRE} ON {NOMBRE} ("Deposito", mes)',
]

t = table(NOMBRE, column("Deposito"), column("mes"), column("gasto"))
