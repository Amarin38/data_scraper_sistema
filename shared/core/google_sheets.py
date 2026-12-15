"""Lectura de Google Sheets con una cuenta de servicio y conversión de valores crudos."""

import enum
import os
import re
import unicodedata
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import cache
from urllib.parse import quote

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

_SCOPES = ("https://www.googleapis.com/auth/spreadsheets.readonly",)
_URL = "https://sheets.googleapis.com/v4/spreadsheets/{id}/values/{rango}"
_EPOCA = datetime(1899, 12, 30)  # día 0 de las fechas seriales de Sheets
_VERDADERO = {"si", "s", "true", "verdadero", "1", "x"}
_FALSO = {"no", "n", "false", "falso", "0"}


class SheetsError(RuntimeError):
    pass


@cache
def _sesion() -> AuthorizedSession:
    ruta = os.environ.get("GOOGLE_SA_JSON")
    if not ruta or not os.path.isfile(ruta):
        raise SheetsError("GOOGLE_SA_JSON no configurado o archivo inexistente")
    cred = service_account.Credentials.from_service_account_file(ruta, scopes=_SCOPES)
    return AuthorizedSession(cred)


def leer_valores(sheet_id: str, rango: str) -> list[list]:
    """Filas crudas: números como número y fechas como serial (no dependen del formato de la celda)."""
    r = _sesion().get(
        _URL.format(id=sheet_id, rango=quote(rango, safe="")),
        params={
            "valueRenderOption": "UNFORMATTED_VALUE",
            "dateTimeRenderOption": "SERIAL_NUMBER",
            "majorDimension": "ROWS",
        },
        timeout=30,
    )
    if r.status_code != 200:
        raise SheetsError(f"Google Sheets respondió {r.status_code}: {r.text[:200]}")
    return r.json().get("values", [])


def normalizar(texto) -> str:
    """'Fecha de Reclamo' == 'FechaDeReclamo' == 'fecha_de_reclamo'."""
    s = unicodedata.normalize("NFKD", str(texto)).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _decimal(v) -> Decimal:
    if isinstance(v, str):  # "1.234,56"
        v = v.strip().replace(".", "").replace(",", ".")
    return Decimal(str(v))


def convertir(v, tipo: type):
    """Valor crudo de Sheets -> tipo Python de la columna. ValueError si no se puede."""
    if v is None or (isinstance(v, str) and not v.strip()):
        return None
    if tipo is datetime:
        if isinstance(v, str):
            s = v.strip()
            for fmt in ("%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M", "%d/%m/%Y"):
                try:
                    return datetime.strptime(s, fmt)
                except ValueError:
                    pass
            raise ValueError(f"fecha inválida: {s!r}")
        return _EPOCA + timedelta(days=float(v))
    if tipo is date:
        if isinstance(v, str):
            return datetime.strptime(v.strip(), "%d/%m/%Y").date()
        return (_EPOCA + timedelta(days=int(v))).date()
    if tipo is bool:
        if isinstance(v, bool):
            return v
        s = normalizar(v)
        if s in _VERDADERO:
            return True
        if s in _FALSO:
            return False
        raise ValueError(f"no es sí/no: {v!r}")
    if tipo is int:
        d = _decimal(v)
        if d != d.to_integral_value():
            raise ValueError(f"no es entero: {v!r}")
        return int(d)
    if tipo is Decimal:
        return _decimal(v)
    if tipo is float:
        return float(_decimal(v))
    if isinstance(tipo, type) and issubclass(tipo, enum.Enum):
        return tipo(str(v).strip())
    return str(v).strip()
