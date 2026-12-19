from sqlalchemy import String, case, cast, func, or_, select
from sqlalchemy.orm import Session

from shared.db.models.garantias import GarantiaEnvioModel, ProveedorModel

from .comun import Conflicto, aplicar_cambios, buscar, guardar, hoy_local

CAMPOS_EDITABLES = frozenset(
    {"Codigo", "RazonSocial", "CUIT", "Localidad", "Mail", "Telefono", "Activo"}
)
DUPLICADO = "Ya existe un proveedor con ese código"
EN_USO = "No se puede borrar: figura en garantías. Desactivalo en su lugar."
_MAX_DIGITOS = 9  # más dígitos no entran en un integer: no se compara como número


def _es_codigo(texto: str) -> bool:
    return texto.isdigit() and len(texto) <= _MAX_DIGITOS


def condicion_busqueda(texto: str):
    """Una sola barra, como los repuestos: con números, código exacto o que empiece
    así (13 → 13, 130, 1300…) o razón social que lo contenga; con letras, razón social."""
    texto = texto.strip()
    nombre = ProveedorModel.RazonSocial.icontains(texto, autoescape=True)
    if not texto.isdigit():
        return nombre
    return or_(cast(ProveedorModel.Codigo, String).startswith(texto), nombre)


def _orden(texto: str) -> tuple:
    """El código exacto primero; sin texto, por código."""
    if _es_codigo(texto):
        exacto = case((ProveedorModel.Codigo == int(texto), 0), else_=1)
        return (exacto, ProveedorModel.Codigo, ProveedorModel.RazonSocial)
    if texto:
        return (ProveedorModel.RazonSocial,)
    return (ProveedorModel.Codigo.nulls_last(), ProveedorModel.RazonSocial)


def listar(
    db: Session,
    *,
    buscar_texto: str | None = None,
    solo_activos: bool = True,
    limite: int = 50,
) -> list[ProveedorModel]:
    """Para el buscador de garantías: por código o por razón social."""
    texto = (buscar_texto or "").strip()
    consulta = select(ProveedorModel).order_by(*_orden(texto)).limit(limite)
    if solo_activos:
        consulta = consulta.where(ProveedorModel.Activo)
    if texto:
        consulta = consulta.where(condicion_busqueda(texto))
    return list(db.scalars(consulta))


def paginar(
    db: Session,
    *,
    buscar_texto: str | None = None,
    activo: bool | None = None,
    limite: int = 50,
    offset: int = 0,
) -> tuple[list[ProveedorModel], int]:
    """Para Maestros: página + total. `activo=None` trae activos e inactivos."""
    texto = (buscar_texto or "").strip()
    filtros = []
    if texto:
        filtros.append(condicion_busqueda(texto))
    if activo is not None:
        filtros.append(ProveedorModel.Activo.is_(activo))
    total = db.scalar(select(func.count()).select_from(ProveedorModel).where(*filtros))
    items = db.scalars(
        select(ProveedorModel)
        .where(*filtros)
        .order_by(*_orden(texto))
        .limit(limite)
        .offset(offset)
    )
    return list(items), total or 0


def siguiente_codigo(db: Session) -> int:
    """Código sugerido para un proveedor nuevo: el más alto + 1."""
    return (db.scalar(select(func.max(ProveedorModel.Codigo))) or 0) + 1


def crear(db: Session, datos: dict) -> ProveedorModel:
    proveedor = ProveedorModel()
    with guardar(db, duplicado=DUPLICADO):
        aplicar_cambios(proveedor, datos, CAMPOS_EDITABLES)
        proveedor.FechaActualizado = hoy_local()
        db.add(proveedor)
    return proveedor


def actualizar(db: Session, id_proveedor: int, cambios: dict) -> ProveedorModel:
    """También sirve para dar de baja: {"Activo": False}. No hay borrado."""
    proveedor = buscar(db, ProveedorModel, id_proveedor, "Proveedor")
    with guardar(db, duplicado=DUPLICADO):
        aplicar_cambios(proveedor, cambios, CAMPOS_EDITABLES)
        proveedor.FechaActualizado = hoy_local()
    return proveedor


def borrar(db: Session, id_proveedor: int) -> None:
    """Solo si no figura en ninguna garantía; si figura, se desactiva en lugar de borrarlo."""
    proveedor = buscar(db, ProveedorModel, id_proveedor, "Proveedor")
    en_uso = db.scalar(
        select(GarantiaEnvioModel.IDProveedor)
        .where(GarantiaEnvioModel.IDProveedor == id_proveedor)
        .limit(1)
    )
    if en_uso is not None:
        raise Conflicto(EN_USO)
    with guardar(db, sin_referencia=EN_USO):
        db.delete(proveedor)
