import csv
import io
import json
import math
import os
import re
import threading
import time
from collections.abc import Iterator
from contextlib import suppress
from datetime import date, datetime
from datetime import time as hora
from decimal import Decimal
from functools import cache

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

MAX_FILAS = 1000
MAX_EXPORTAR = 500_000
LOTE = 5000
_lock = threading.Lock()
_COMENTARIOS = re.compile(r"^(?:\s+|--[^\n]*(?:\n|$)|/\*.*?\*/)+", re.S)
_LECTURA = {"select", "with", "values", "table"}


@cache
def _engine():
    url = os.environ.get("CONSOLA_DB_URL")
    if not url:
        raise HTTPException(503, "Consola SQL no configurada")
    # sin pool: la conexión se abre al ejecutar y se cierra al terminar,
    # así no queda ningún backend de Postgres abierto en segundo plano
    return create_engine(
        url,
        poolclass=NullPool,
        connect_args={"connect_timeout": 5},
    )


def _limpiar(sql: str) -> str:
    return sql.strip().rstrip(";").rstrip()


def _es_lectura(sql: str) -> bool:
    s = _COMENTARIOS.sub("", sql).lstrip("( ")
    m = re.match(r"\w+", s)
    return bool(m) and m.group().lower() in _LECTURA


def _valor(v):
    if isinstance(v, float) and not math.isfinite(v):
        return str(v)
    if v is None or isinstance(v, (bool, int, float, str)):
        return v
    if isinstance(v, Decimal):
        return str(v)
    if isinstance(v, (datetime, date, hora)):
        return v.isoformat()
    if isinstance(v, (bytes, memoryview)):
        b = bytes(v)
        return "\\x" + b[:32].hex() + ("…" if len(b) > 32 else "")
    if isinstance(v, (dict, list)):
        return json.dumps(v, ensure_ascii=False, default=str)
    return str(v)


def ejecutar(sql: str, escritura: bool, max_filas: int = MAX_FILAS) -> dict:
    """Una consulta a la vez. Sin `escritura` corre en una transacción de solo lectura
    que siempre termina en rollback; con `escritura` hace commit."""
    if not _lock.acquire(timeout=5):
        raise HTTPException(429, "Hay otra consulta en curso")
    try:
        conn = _engine().raw_connection()
        try:
            sql = _limpiar(sql)
            t0 = time.perf_counter()
            if not escritura:
                conn.cursor().execute("SET TRANSACTION READ ONLY")
            if _es_lectura(sql):
                # cursor del servidor: no carga millones de filas en la memoria del API
                cur = conn.cursor(name="consola")
                cur.execute(sql)
                crudas = cur.fetchmany(max_filas + 1)
            else:
                cur = conn.cursor()
                cur.execute(sql)
                crudas = cur.fetchmany(max_filas + 1) if cur.description else []
            columnas = [d[0] for d in cur.description] if cur.description else []
            afectadas = cur.rowcount if not columnas and cur.rowcount >= 0 else None
            cur.close()
            conn.commit() if escritura else conn.rollback()
            ms = int((time.perf_counter() - t0) * 1000)
        except Exception as e:
            conn.rollback()
            raise HTTPException(400, str(e).strip()) from e
        finally:
            conn.close()
    finally:
        _lock.release()

    return {
        "columnas": columnas,
        "filas": [[_valor(v) for v in f] for f in crudas[:max_filas]],
        "truncado": len(crudas) > max_filas,
        "afectadas": afectadas,
        "ms": ms,
    }


def exportar_csv(sql: str, max_filas: int = MAX_EXPORTAR) -> Iterator[str]:
    """CSV (`;`, UTF-8 con BOM) de una consulta de lectura, por lotes y con un cursor
    del servidor. Es un generador: el primer `next()` toma el candado, ejecuta la
    consulta y devuelve el encabezado (o lanza HTTPException). El candado se suelta
    al terminar o al cerrar el generador."""
    sql = _limpiar(sql)
    if not _es_lectura(sql):
        raise HTTPException(400, "Solo se pueden exportar consultas de lectura")
    if not _lock.acquire(timeout=5):
        raise HTTPException(429, "Hay otra consulta en curso")
    conn = None
    try:
        conn = _engine().raw_connection()
        conn.cursor().execute("SET TRANSACTION READ ONLY")
        cur = conn.cursor(name="consola_csv")
        cur.execute(sql)
        lote = cur.fetchmany(LOTE)
        buf = io.StringIO()
        escritor = csv.writer(buf, delimiter=";", lineterminator="\r\n")
        escritor.writerow([d[0] for d in cur.description])
        yield "﻿" + buf.getvalue()
        total = 0
        while lote and total < max_filas:
            lote = lote[: max_filas - total]
            buf.seek(0)
            buf.truncate()
            escritor.writerows(
                [["" if v is None else _valor(v) for v in fila] for fila in lote]
            )
            yield buf.getvalue()
            total += len(lote)
            lote = cur.fetchmany(LOTE)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(400, str(e).strip()) from e
    finally:
        if conn is not None:
            with suppress(Exception):
                conn.rollback()
            conn.close()
        _lock.release()
