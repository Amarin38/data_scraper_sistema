import os
from datetime import date, datetime, timedelta
from pathlib import Path

import numpy as np
from dateutil.relativedelta import relativedelta
from dotenv import load_dotenv
from pytz import timezone

from shared.core.enums import TipoDuracionEnum

Periodo = tuple[int, str, str | None]

PATH_CABECERAS = Path(r"/mnt/HDD/cabeceras")

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


def _req(key: str) -> str:
    value = os.getenv(key)
    if not value:
        raise RuntimeError(f"Falta la variable de entorno {key}")
    return value


DB_USER_POSTGRES = _req("DB_USER_POSTGRES")
DB_PASSWORD_POSTGRES = _req("DB_PASSWORD_POSTGRES")
DB_PORT_POSTGRES = _req("DB_PORT_POSTGRES")
DB_NAME_POSTGRES = _req("DB_NAME_POSTGRES")
DB_HOST_POSTGRES = _req("DB_HOST_POSTGRES")

DATABASE_URL_POSTGRESQL = f"postgresql+psycopg://{DB_USER_POSTGRES}:{DB_PASSWORD_POSTGRES}@{DB_HOST_POSTGRES}:{DB_PORT_POSTGRES}/{DB_NAME_POSTGRES}"

arg_tz = timezone("America/Argentina/Buenos_Aires")


PAGE_LOGIN_OLD = "https://sistemasanantonio.com.ar/san_antonio/login.aspx"
PAGE_LOGIN = "https://sistemassanantonio.com.ar/login-api/admin/login?ReturnUrl=%2Flogin-api%2Fconnect%2Fauthorize%3Fclient_id%3Dflota%26redirect_uri%3Dhttps%253A%252F%252Fsistemassanantonio.com.ar%252Fflota-api%252Fsignin-oidc%26response_type%3Dcode%26scope%3Dopenid%2520profile%2520offline_access%26code_challenge%3D7arRFl9rIWpMbNCsjvXSPnvGff2Flu6_H1kDYKzm1mM%26code_challenge_method%3DS256%26response_mode%3Dform_post%26nonce%3D639281922064794762.MzllMjRmZTYtNmIxMC00ODAyLWE5OGMtZWZlZmZlMTUxOWExOTM5YWQyZWMtNDVlYi00OGU2LWFkYzktNzQwOTNiNTU1Yjk4%26state%3DCfDJ8Cm3iJ0cwJZDmpbwTXKSmqNzgvvmJug0yxqLJxiRuZZuUzC2JgEiVwEHlsuZ0XSRkuShkfXqgV8kfpqQ2N8YDWB8eyNoJ9-l6CSLQscg-AN8-6HmOjdhdMCRY-zufZTsQ0YseofL0oIEwBPsC1_UfeGv-YaTEvJ3UEpRktDJqK1luWnwyphApkmCnCKMM0GUjGkNH9Jfj7gbW4l0SfWyEcXo5SCDYHIKnytm8LBa_prhgkcuGlLwjQtgJgKY2xGFSsZ4_hDCPxjz40Ay4K44vbaBZ7dmpOOmEeHmUMd1DO08WAKyEumBWK4PgdNzcATDiwEwj8r9LkvG4VYjpDt4hOq63A7lJ60rgJCklynvVcgKGT3zkvm90B1z-Wh8oKNRL8pq4U3MF-AuP5OYQYJomI-5u6tec4GBH2xPziXDxTCosqHT2UrC65T0P5inEL4OGgqjF-b_n1rPsvNI-SKKLoc%26x-client-SKU%3DID_NET10_0%26x-client-ver%3D8.0.1.0"

PAGE_PARQUE_MOVIL_OLD = (
    "https://sistemasanantonio.com.ar/san_antonio/mod_flota/Grilla_ParqueMovil.aspx"
)
PAGE_PARQUE_MOVIL = "https://sistemassanantonio.com.ar/flota-web/parque-movil"

IGNORAR = {"$recycle.bin", "system volume information", ".git", "backup", "temp", "tmp"}

TITULO_LOGIN = "STOCK - Inicio de Sesión"
TITULO_PRINCIPAL = r"Sistemas San Antonio - Stock.*"
TITULO_GUARDAR = "Crear Archivo de Excel"


TODAY = datetime.now(arg_tz)
TODAY_NAME = TODAY.strftime("%d-%m-%Y")
TODAY_EXISTENCIA = TODAY.strftime("%Y-%m-%d")
TODAY_MINUS_ONE = (TODAY - timedelta(days=1)).strftime("%d/%m/%Y")

COORDS_EXCEL_BTTN: tuple[int, int] = (431, 193)

TAB = "{TAB}"
ENTER = "{ENTER}"
ENTER2 = "{ENTER 2}"
DOWN_ARR = "{DOWN}"
UP_ARR = "{UP}"


DF_FICHA = [
    "FICFAM",
    "FICART",
    "FICFEC",
    "FICDEP",
    "FICMOV",
    "FICCAN",
    "FICUNI",
    "FICUSU",
    "FICTRA",
]

DF_EXISTENCIA = ["ARTFAM", "ARTNUM", "ARTNOM", "ARTUNI", "ARTSTK"]


RENAME_COLS_FICHA = {
    "FICFAM": "Familia",
    "FICART": "Articulo",
    "FICFEC": "FechaMov",
    "FICDEP": "Deposito",
    "FICMOV": "TipoMov",
    "FICCAN": "Cantidad",
    "FICUNI": "PrecioUnitario",
    "FICUSU": "Usuario",
    "FICTRA": "DepositoTransfer",
}

RENAME_COLS_EXISTENCIA = {
    "ARTFAM": "Familia",
    "ARTNUM": "Articulo",
    "ARTNOM": "Nombre",
    "ARTUNI": "Unidad",
    "ARTSTK": "Stock",
}

RENAME_COLS_PARQUE = {
    "Linea": "Linea",
    "Interno": "Interno",
    "Estado": "Estado",
    "Kilometraje": "KM",
    "Dominio": "Dominio",
    "Fecha alta CNRT/prov": "FechaCNRT",
    "Carroceria": "Carroceria",
    "CNRT Nº Parque": "CodCNRT",
    "CNRT Año": "AñoCNRT",
    "Exp. hab. CNRT": "HabilitacionCNRT",
    "Asientos": "Asientos",
    "Tipo Servicio": "TipoServicio",
    "Tipo de Combustible": "TipoCombustible",
    "Aire Acondicionado": "AireAcond",
    "Prendado": "Prendado",
    "Titular": "Titular",
    "Fecha patentado": "FechaPatentado",
    "Chasis Marca": "ChasisMarca",
    "Chasis Modelo": "ChasisModelo",
    "Chasis N°": "ChasisCod",
    "Chasis Año": "ChasisAño",
    "Motor Marca": "MotorMarca",
    "Motor modelo": "MotorModelo",
    "Motor N° de serie": "MotorCod",
    "Aseguradora": "Aseguradora",
    "Poliza N°": "Poliza",
    "Actual": "Actual",
    "Anterior": "Anterior",
    "Observación": "Observacion",
    "Hab. Tipo": "TipoHabilitacion",
    "Hab. Estado": "EstadoHabilitacion",
}

RENAME_MOV = {
    "COM": "Entrada",
    "FAL": "Entrada",
    "DEU": "Entrada",
    "TRA": "Entrada",
    "AJ+": "Entrada",
    "DES": "Salida",
    "SOB": "Salida",
    "DEC": "Salida",
    "DEG": "Salida",
    "TRD": "Salida",
    "AJ-": "Salida",
}

RENAME_UNIDADES = {
    "LATAS": "LATAS",
    "LITROS": "LITROS",
    "L": "LITROS",
    "LITRO": "LITROS",
    "X LITRO": "LITROS",
    "UNIDAD": "UNIDAD",
    "AEROSOL": "UNIDAD",
    "U": "UNIDAD",
    "1": "UNIDAD",
    "S": "UNIDAD",
    "C/U": "UNIDAD",
    "": None,
    "R": None,
    "0": None,
    "NN": None,
    "SS": None,
    "SSS": None,
    "SSSSSSS": None,
    "KILO": "KILOGRAMOS",
    "KILOGRAMOS": "KILOGRAMOS",
    "KG": "KILOGRAMOS",
    "METRO": "METROS",
    "METROS": "METROS",
    "MTS": "METROS",
    "X METRO": "METROS",
    "JUEGO": "JUEGO",
    "JGO X RUEDA": "KIT X RUEDA",
    "X2 MITADES": "KIT X 2",
    "JUEGO X 2": "KIT X 2",
    "PAR": "KIT X 2",
    "3": "KIT X 3",
    "JGO X 6": "KIT X 6",
    "JUEGO X 7": "KIT X 7",
}

RENAME_TITULAR = {
    "": np.nan,
    "DOTA SA": "DOTA S.A.",
    "DOTA  SA": "DOTA S.A.",
    "DOTA S.A. DE TRANSP AUTOMOTOR": "DOTA S.A.",
    "DOTA S.A.": "DOTA S.A.",
    "DOTA SATA": "DOTA S.A.",
    "DOTA S.A": "DOTA S.A.",
    "DOTA": "DOTA S.A.",
    "DOTA.SA": "DOTA S.A.",
    "DOTAS.A": "DOTA S.A.",
    "DOTASATA": "DOTA S.A.",
    "LVEGA": "LOPE DE VEGA",
    "LOPE DE VEGA": "LOPE DE VEGA",
    "TRANSPORTES LOPE DE VEGA": "LOPE DE VEGA",
    "TRANSPORTES LOPE DE VEGA SACI": "LOPE DE VEGA",
    "TRANSFPORTES LOPE DE BEGA": "LOPE DE VEGA",
    "TRASPORTES RIO GRANDE SOCIEDAD ANONIMA COMERCIAL INDUSTRIAL Y FINANCIERA": "RIO GRANDE",
    "RGDE": "RIO GRANDE",
    "RIO GRANDE": "RIO GRANDE",
    "TRABSPORTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRANSPRTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRAANPORTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRANSPORTES RI GRANDE SACIF": "RIO GRANDE",
    "TRANSORTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRASNPORTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRANSPORTES RIO GRANDE SACIF": "RIO GRANDE",
    "TRANSPORTES  RIO GRANDE SACIF": "RIO GRANDE",
    "TRANSPORTES RIO GRANED SACIF": "RIO GRANDE",
    "RIOGRANDE": "RIO GRANDE",
    "RGRANDE": "RIO GRANDE",
    "RIOGARNDE": "RIO GRANDE",
    "TRANSPORTES RIO GRANDE": "RIO GRANDE",
    "LARRAZABAL": "LARRAZABAL C.I.S.A.",
    "TRANSPORTE LARRAZABAL CISA": "LARRAZABAL C.I.S.A.",
    "LARRAZABAL C.I.S.A.": "LARRAZABAL C.I.S.A.",
    "LARRAZABAL C.I.S.A": "LARRAZABAL C.I.S.A.",
    "TRANSPORTE LARRAZABAL": "LARRAZABAL C.I.S.A.",
    "TRANSPORTES LARRAZABAL CISA": "LARRAZABAL C.I.S.A.",
    "TRANSPORTES LARRAZABAL": "LARRAZABAL C.I.S.A.",
    "TRNSPORTES LARRAZABAL": "LARRAZABAL C.I.S.A.",
    "TRANSPORTES  LARRAZABAL CISA": "LARRAZABAL C.I.S.A.",
    "TRANSPORTE LAARRAZABAL CISA": "LARRAZABAL C.I.S.A.",
    "LARRAZABAl": "LARRAZABAL C.I.S.A.",
    "TGUIDO": "TOMAS GUIDO",
    "T. GUID": "TOMAS GUIDO",
    "T. GUIDO": "TOMAS GUIDO",
    "TOMAS GUIDO": "TOMAS GUIDO",
    "GRAL TOMAS GUIDO SACIF": "TOMAS GUIDO",
    "GRAL TOMAS GUIDO": "TOMAS GUIDO",
    "T.GUIDO": "TOMAS GUIDO",
    "ROCARAZA SA": "ROCARAZA S.A.",
    "ROCARAZA": "ROCARAZA S.A.",
    "rocaraza": "ROCARAZA S.A.",
    "ROCA": "GENERAL ROCA S.A.",
    "gral roca": "GENERAL ROCA S.A.",
    "GRAL ROCA": "GENERAL ROCA S.A.",
    "GRAL ROCA SA": "GENERAL ROCA S.A.",
    "GENERALROCA": "GENERAL ROCA S.A.",
    "GRALROCA": "GENERAL ROCA S.A.",
    "GENERAL ROCA": "GENERAL ROCA S.A.",
    "EMP DE TRANSP TTE GRAL ROCA SA": "GENERAL ROCA S.A.",
    "LOS CONSTITUYENTES S.A.T.": "LOS CONSTITUYENTES S.A.T.",
    "LOS CONSTITUYENTES SAT": "LOS CONSTITUYENTES S.A.T.",
    "EL PUENTE": "EL PUENTE",
    "TURISMO EL PUENTE": "TURISMO EL PUENTE",
    "TARSA": "TARSA",
    "TRANSPORTES AUTOMOTORES RIACHUELO SA": "TARSA",
    "CUSA": "CUSA",
    "COLECTIVEROS UNIDOS SACYF": "CUSA",
    "COLECTIVEROS UNIDOS SATACIFI": "CUSA",
    "COLECTIVEROS UNIDOS SATACI": "CUSA",
    "COLECTIVEROS UNIDOS SATACIF": "CUSA",
    "TRANSPORTES ATLANTIDA SAC": "CUSA",
    "TRANSPORTES ATLANDIDA SAC": "CUSA",
    "TRANSPORTES ATLANTIDA SAC /CUSA": "CUSA",
    "COLECTIVEROS UNIDOS SACIF": "CUSA",
    "COLECTIVEROS UNIDOS S A C I Y F": "CUSA",
    "COLECTIVEROS UNIDOS SA": "CUSA",
    "COLECTIVEROS UNIDOS SAF": "CUSA",
    "COLECTIVEROS UNIDOS SAIF": "CUSA",
    "EXPRESO SAN ISIDRO S.A.": "ESISA",
    "EXPRESO SAN ISIDRO SATCIFI": "ESISA",
    "EXPRESO SAN ISIDRO SACIF": "ESISA",
    "EXPRESO SAN ISIDRO": "ESISA",
    "EXPRESO SAN  ISIDRO": "ESISA",
    "EXPRESO SAN ISIDRO SA": "ESISA",
    "E.ISIDRO": "ESISA",
    "EXPRESO SAN ISIDRO SARCIFI": "ESISA",
    "EXPRESO SAN ISIDRO SATACIF": "ESISA",
    "EXPRESO SAN ISIDRO SATACIFI": "ESISA",
    "ESISA": "ESISA",
    "ETAPSA": "ETAPSA",
    "EMPRESARIOS TRANSPORTE AUTOMOTOR DE PASAJEROS": "ETAPSA",
    "EMPRESARIOS DE TRANSPORTE DE PASAJEROS": "ETAPSA",
    "EMPRESARIOS TRANSPORTE AUTO0MOTOR DE PASAJEROS": "ETAPSA",
    "EMPRESARIOS TRANSPORTE AUTOMOTOR": "ETAPSA",
    "EMPRESARIOS DE TRANSPORTE AUTOMOTOR": "ETAPSA",
    "NUDO": "NUDO S.A.",
    "NUDO  SA": "NUDO S.A.",
    "NUDO SA": "NUDO S.A.",
    "MONSA": "MONSA",
    "MICROOMNIBUS NORTE": "MONSA",
    "MONSA/ SE USA COMO BOMBERO": "MONSA",
    "MONSA SA": "MONSA",
    "MICROMNIBUS NORTE": "MONSA",
    "MICROOMNIBUS NORTE SA": "MONSA",
    "MICRO OMNIBUS NORTE S.A.": "MONSA",
    "TODO BUS": "TODO BUS",
    "San Vicente": "SAN VICENTE",
    "SAN VICENTE": "SAN VICENTE",
    "SAN VICENTE AUXILIO": "SAN VICENTE",
    "EMPRESA SAN VICENTE SAT": "SAN VICENTE",
    "EMPRESA SAN VICENTE": "SAN VICENTE",
    "SAN VICENTE SAT": "SAN VICENTE",
    "SANVICENTE": "SAN VICENTE",
    "EMPRESA SAN VICENTE S.A.T": "SAN VICENTE",
    "EMPRESA SAN VICENTE S.T.A": "SAN VICENTE",
    "MOA": "MOA",
    "MICRO OMNIBUS AVENIDA S.A.": "MOA",
    "MICRO OMNIBUS AVENIDA S.A": "MOA",
    "BENITEZ": "BENITEZ",
    "MEGACAR": "MEGACAR",
    "12DEOCTUBRE": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "12 DE OCTUBRE": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "TRANSPORTES  12 DE OCTUBRE SA": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "TRANSPORTES AUTOMOTORES 12 DE OCTUBRE SA": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "TRANSPORTES 12 DE OCTUBRE SA": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "TRANSPORTES AUTOMOTORES 12 DE OCTUBRE": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "TRANSPORTES AUT 12 DE OCTUBRE S A": "TRANSPORTES 12 DE OCTUBRE S.A.",
    "EL RECREO": "EL RECREO",
    "ATLANTIDA": "ATLANTIDA",
    "TRANSPORTES ATLANTIDA S.A.C.": "ATLANTIDA",
    "TRANSPORTES ATLANTIDA SA": "ATLANTIDA",
    "TRASNPORTES ATLATINDA SAC": "ATLANTIDA",
    "ATLANTIDA SAC": "ATLANTIDA",
    "TRANSPORTES ATLANTIDA": "ATLANTIDA",
    "TRASNPORTES ATLANTIDA SAC": "ATLANTIDA",
    "TRANSPORTES ATALNTIDA SAC": "ATLANTIDA",
    "TRANSPOTES ATLANTIDA SAC": "ATLANTIDA",
    "TRANSPORETES ATLANTIDA SAC": "ATLANTIDA",
    "TRANSPORES ATLANTIDA SAC": "ATLANTIDA",
    "TRANSPORTES AV. BERNARDO ADER SA": "TABA",
    "TRANSPORTES AV BERNARDO ADER S.A.": "TABA",
    "TRANSPORTES AV. BERNADO ADER SA": "TABA",
    "TRANSPORTES AVENIDA BERNARDO ADER SA": "TABA",
    "TRANSPORTES AV BERNARDO ADER S03.A.": "TABA",
    "TRANSP. AV. BERNARDO ADER SA": "TABA",
    "MARY GO": "MARY GO",
    "ANDRADE": "ANDRADE",
}

RENAME_MOTOR_MODELO = {
    "MWM 4 CIL": "4 CIL",
    "CUMMINS 4 CIL": "4 CIL",
    "CUMMINS 4 C": "4 CIL",
    "CUMMINS 4C": "4 CIL",
    "CUMMINS 6 CIL": "6 CIL",
    "CUMMINS 6 C": "6 CIL",
    "CUMMINS 6C": "6 CIL",
    "SCANNIA 6 CIL": "6 CIL",
    "DC 09 142 280CV": "K280 B4X2",
    "671-K280 B4X2": "K280 B4X2",
    "029-K280 B4X2 / TORINO": "K280 B4X2",
    "MBENZ": "MERCEDES BENZ",
    "MWM MAXFOR 4 CIL": "MAXXFORCE 4 CIL",
    "MWM MAXFOR 6 CIL": "MAXXFORCE 6 CIL",
}

RENAME_CHASIS_MODELO = {
    "19-L914": "L914",
    "029-K280 B4X2 / TORINO": "K280 B4X2",
    "671-K280 B4X2": "K280 B4X2",
    "K280B": "K280 B4X2",
    "719-CONSTELATION": "CONSTELLATION",
    "MT17 BOOGIE": "MT 17 BOOGIE",
    "OF 1418": "OF1418",
}

RENAME_MARCA = {
    "MBENZ": "MERCEDES BENZ",
    "M.BENZ": "MERCEDES BENZ",
    "M BENZ": "MERCEDES BENZ",
    "MERCEDEZ BENS": "MERCEDES BENZ",
    "CHASISNUEVO": "CHASIS NUEVO",
    "aGRALE": "AGRALE",
    "Agrale": "AGRALE",
}

RENAME_CARROCERIA = {
    "MBENZ": "MERCEDES BENZ",
    "TODOBUS": "TODO BUS",
    "Puma de TAT": "PUMA DE TAT",
    "vendido": "VENDIDO",
}

RENAME_CHASIS = {"IDChasisModelo": "IDChasis"}

RENAME_MOTOR = {"IDMotorModelo": "IDMotor"}

RENAME_REPUESTOS = {"Nombre": "Descripcion"}

TIPOS_DATOS_COLS = {
    "Deposito": "UInt64",
    "TipoMov": "category",
    "Cantidad": "Float32",
    "PrecioUnitario": "Float32",
    "Usuario": "string[pyarrow]",
    "DepositoTransfer": "UInt64",
}

TIPOS_DEPOS_COLS = {"Deposito": "category", "DepositoTransfer": "category"}

TIPOS_DATOS_PARQUE = {
    "Linea": "UInt16",
    "Interno": "UInt16",
    "Estado": "category",
    "KM": "Float64",
    "Dominio": "string[pyarrow]",
    "FechaCNRT": "datetime64[ns]",
    "Carroceria": "category",
    "CodCNRT": "UInt16",
    "AñoCNRT": "UInt16",
    "HabilitacionCNRT": "string[pyarrow]",
    "Asientos": "UInt16",
    "TipoServicio": "category",
    "TipoCombustible": "category",
    "AireAcond": "boolean",
    "Prendado": "boolean",
    "Titular": "string[pyarrow]",
    "FechaPatentado": "datetime64[ns]",
    "ChasisMarca": "category",
    "ChasisModelo": "category",
    "ChasisCod": "string[pyarrow]",
    "ChasisAño": "UInt16",
    "MotorMarca": "category",
    "MotorModelo": "category",
    "MotorCod": "string[pyarrow]",
    "Aseguradora": "category",
    "Poliza": "category",
    "Actual": "datetime64[ns]",
    "Anterior": "datetime64[ns]",
    "Observacion": "category",
    "TipoHabilitacion": "category",
    "EstadoHabilitacion": "category",
}

TIPO_DATOS_PARQUE_MERGE = {
    "Linea": "UInt16",
    "Interno": "UInt16",
    "Estado": "category",
    "KM": "Float64",
    "Dominio": "string[pyarrow]",
    "FechaCNRT": "datetime64[ns]",
    "Carroceria": "category",
    "CodCNRT": "UInt16",
    "AñoCNRT": "UInt16",
    "HabilitacionCNRT": "string[pyarrow]",
    "Asientos": "UInt16",
    "TipoServicio": "category",
    "TipoCombustible": "category",
    "AireAcond": "boolean",
    "Prendado": "boolean",
    "Titular": "string[pyarrow]",
    "FechaPatentado": "datetime64[ns]",
    "ChasisCod": "string[pyarrow]",
    "ChasisAño": "UInt16",
    "MotorCod": "string[pyarrow]",
    "Actual": "datetime64[ns]",
    "Anterior": "datetime64[ns]",
    "Observacion": "category",
    "TipoHabilitacion": "category",
    "EstadoHabilitacion": "category",
    "IDAseguradora": "Int64",
    "IDChasis": "Int64",
    "IDMotor": "Int64",
}


DROP_COLS_PARQUE = [
    "Motor Nro. por cambio",
    "Comprobante",
    "Inicio",
    "Fin",
    "Oferta Libre",
    "Proveedor",
]


SI_NO = {"si": True, "sí": True, "no": False}

NULL_VALUES = [0, 0.0, "N/A", "0", "", "-", "nan", "NaN", "NaT", "None", "<NA>"]
BASURA = {"nan", "NaN", "NaT", "None", "<NA>", ""}


CARACTERES_ERRONEOS = {
    "▄": "U",
    "Ð": "Ñ",
    "±": "Ñ",
    "┤": "'",
    "`": "'",
    "_": "'",
    "║": "°",
    "░": "°",
    "¬": "°",
    "┌": "Ú",
    "┴": "Á",
    "╔": "É",
    "═": "Í",
    "╤": "Ñ",
    "╙": "Ó",
    ":": "",
    "  ": " ",
    "¿": "",
    "mm": "MM",
    "RRR": "RR",
    "LLL": "LL",
    r"MM\.": "MM",
    r"M\.": "M",
    r"MTS\.": "MTS",
    r"CC\.": "CC",
    "P/": "PARA ",
    "P /": "PARA ",
    "C/": "CON ",
    "S/": "SIN ",
    "E/": "EN ",
    "JUEGO": "KIT",
    "JGO": "KIT",
    r"JGO\.": "KIT",
    r"KIT\.": "KIT",
    "JUEGOS": "KITS",
}


USUARIOS_CABECERA = frozenset(
    {
        "C0488",
        "C0489",
        "C0500",
        "C0700",
        "C1400",
        "C3000",
        "C4500",
        "C4700",
        "C4800",
        "C4900",
        "C5000",
        "C5599",
        "C6000",
        "C6400",
        "C6600",
        "C6700",
        "C6750",
        "C7000",
        "C8500",
        "C9000",
        "C9100",
        "C9500",
    }
)

DICT_TIPO_DURACION = {
    TipoDuracionEnum.DESGASTE: [
        "ILUMINACION",
        "BURROS DE ARRANQUE",
        "ALTERNADOR",
        "MOTOR",
        "COMBUSTIBLE E INYECCION",
        "REFRIGERACION",
        "ESCAPE",
        "TRANSMISION",
        "FRENOS Y NEUMATICA",
        "DIRECCION",
        "SUSPENSION",
        "RUEDAS Y NEUMATICOS",
        "CLIMATIZACION",
        "ELECTRICIDAD DEL COCHE",
    ],
    TipoDuracionEnum.PREVENTIVO: ["FILTROS"],
    TipoDuracionEnum.EVENTUAL: [
        "VIDRIOS",
        "SOPORTES",
        "EQUIPAMIENTO A BORDO",
        "CARROCERIA",
        "INTERIOR",
    ],
    TipoDuracionEnum.CONSUMIBLE: [
        "LUBRICANTES Y LIQUIDOS",
        "COMBUSTIBLES",
        "PINTURAS Y SELLADORES",
        "INSUMOS IMPRESION",
        "LIBRERIA",
        "LIMPIEZA",
    ],
    TipoDuracionEnum.INSUMO: [
        "INSTALACIONES EDILICIAS",
        "FERRETERIA",
        "INDUMENTARIA Y SEGURIDAD",
        "SERVICIOS",
        "INFORMATICA",
        "HERRAMIENTAS Y EQUIPAMIENTO",
        "O'RINGS",
    ],
}


REGLAS_TIPO_DURACION = {
    conjunto: tipo
    for tipo, conjuntos in DICT_TIPO_DURACION.items()
    for conjunto in conjuntos
}


REGLAS_UNIDADES_POR_COCHE: dict[tuple[str, str], list[Periodo]] = {
    ("117", "3"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "13"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "1"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "2"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "4"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "112"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "114"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "202"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "205"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "206"): [(2, "2002-01-01", "2022-12-31"), (4, "2023-01-01", None)],
    ("117", "6"): [(4, "2002-01-01", "2022-12-31"), (8, "2023-01-01", None)],
    ("117", "7"): [(4, "2002-01-01", "2022-12-31"), (8, "2023-01-01", None)],
    ("117", "16"): [(4, "2002-01-01", "2022-12-31"), (8, "2023-01-01", None)],
    ("117", "32"): [(4, "2002-01-01", "2022-12-31"), (8, "2023-01-01", None)],
}

REPUESTOS_IMPORTACION = [
    "9.11",
    "9.13",
    "9.71",
    "9.80",
    "9.82",
    "9.84",
    "9.306",
    "132.87",
    "132.105",
    "132.107",
    "132.108",
    "132.115",
    "132.134",
    "132.214",
    "132.215",
    "132.240",
    "132.306",
    "132.308",
    "132.412",
    "132.563",
    "132.566",
    "132.573",
    "132.574",
    "132.607",
    "132.610",
    "132.612",
    "132.615",
    "132.616",
    "132.706",
    "132.708",
    "132.710",
    "132.711",
    "132.721",
    "132.722",
    "132.725",
    "132.726",
    "132.728",
    "132.731",
    "132.732",
    "132.733",
    "132.1004",
]

hoy_mes = date.today().replace(day=1)

desde_1 = hoy_mes - relativedelta(months=1)
desde_4 = hoy_mes - relativedelta(months=4)
desde_12 = hoy_mes - relativedelta(months=12)
desde_24 = hoy_mes - relativedelta(months=24)


def desde_36() -> date:
    """1/1 de hace 3 años hasta junio, de hace 2 desde julio: ventana de 30 a 41 meses."""
    hoy = date.today()
    return date(hoy.year - (3 if hoy.month <= 6 else 2), 1, 1)


hasta_1 = hoy_mes + relativedelta(months=1)
hasta_4 = hoy_mes + relativedelta(months=4)
