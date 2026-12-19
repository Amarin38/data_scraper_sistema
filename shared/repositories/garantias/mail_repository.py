"""Datos para el mail de un repuesto al pañol y registro del resultado del envío."""

import re
import unicodedata
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from shared.db.models.cabecera_model import CabeceraModel
from shared.db.models.garantias import (
    CodigoResolucionModel,
    GarantiaItemModel,
    GarantiaModel,
    GarantiaResolucionModel,
)
from shared.repositories.garantias import garantia_repository as garantias
from shared.repositories.garantias import garantia_resolucion_repository as resoluciones

from .comun import buscar, guardar

_MAX_ERROR = 300  # largo de la columna MailError


def _clave(texto: str) -> str:
    """'TG Calzada' == 'TG CALZADA' == 'tg-calzada' (sin acentos ni signos)."""
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def datos(
    db: Session, id_item: int
) -> tuple[GarantiaModel, GarantiaItemModel, CodigoResolucionModel]:
    resolucion = buscar(db, GarantiaResolucionModel, id_item, "Ítem")
    garantia = garantias.obtener(db, resolucion.item.IDGarantia)
    item = next(i for i in garantia.items if i.IDGarantiaItem == id_item)
    codigo = buscar(db, CodigoResolucionModel, resolucion.IDCodigo, "Código de resolución")
    return garantia, item, codigo


def mail_cabecera(db: Session, cabecera: str | None) -> str | None:
    """Mail de la tabla `cabecera` para la cabecera del usuario (se comparan los nombres
    sin mayúsculas, acentos ni signos: el usuario guarda el valor del enum)."""
    if not cabecera:
        return None
    buscada = _clave(cabecera)
    for nombre, mail in db.execute(select(CabeceraModel.Nombre, CabeceraModel.Mail)):
        if _clave(nombre) == buscada:
            return mail
    return None


def _marcar(db: Session, id_item: int, **valores) -> GarantiaResolucionModel:
    """UPDATE directo: no sube la Version (el revisor puede seguir editando sin 409)
    ni toca Actualizado (el envío no cambia la resolución)."""
    r = GarantiaResolucionModel
    with guardar(db):
        db.execute(
            update(r)
            .where(r.IDGarantiaItem == id_item)
            .values(**valores, Actualizado=r.Actualizado)
        )
    return resoluciones.obtener(db, id_item)


def marcar_enviado(db: Session, id_item: int) -> GarantiaResolucionModel:
    return _marcar(db, id_item, MailEnviado=datetime.now(UTC), MailError=None)


def marcar_error(db: Session, id_item: int, motivo: str) -> GarantiaResolucionModel:
    """Guarda el motivo del último fallo; MailEnviado queda con el último envío bueno."""
    return _marcar(db, id_item, MailError=motivo[:_MAX_ERROR])
