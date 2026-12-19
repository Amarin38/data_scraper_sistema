"""Esquema `public` leído del catálogo de Postgres: tablas, columnas, PK, FK
y uniones deducidas (para el DER, el panel lateral y los chequeos de calidad)."""

from legacy_api.consola import ejecutar
from legacy_api.schemas.admin import ColumnaOut, EsquemaOut, RelacionOut, TablaOut

_TABLAS = """
SELECT c.relname,
       CASE c.relkind WHEN 'v' THEN 'vista' WHEN 'm' THEN 'vista materializada' ELSE 'tabla' END,
       GREATEST(c.reltuples, 0)::bigint,
       pg_total_relation_size(c.oid)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')
ORDER BY c.relname"""

_COLUMNAS = """
SELECT c.relname, a.attname, format_type(a.atttypid, a.atttypmod), NOT a.attnotnull
FROM pg_attribute a
JOIN pg_class c ON c.oid = a.attrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm')
  AND a.attnum > 0 AND NOT a.attisdropped
ORDER BY c.relname, a.attnum"""

_PKS = """
SELECT c.relname, a.attname
FROM pg_constraint k
JOIN pg_class c ON c.oid = k.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL unnest(k.conkey) AS u(attnum)
JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.attnum
WHERE k.contype = 'p' AND n.nspname = 'public'"""

_FKS = """
SELECT k.conname, c.relname, a.attname, rc.relname, ra.attname
FROM pg_constraint k
JOIN pg_class c ON c.oid = k.conrelid
JOIN pg_class rc ON rc.oid = k.confrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL unnest(k.conkey, k.confkey) AS u(attnum, refnum)
JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = u.attnum
JOIN pg_attribute ra ON ra.attrelid = k.confrelid AND ra.attnum = u.refnum
WHERE k.contype = 'f' AND n.nspname = 'public'"""


def _leer(sql: str) -> list:
    return ejecutar(sql, False, 10_000)["filas"]


def leer_esquema() -> EsquemaOut:
    pks: dict[str, list[str]] = {}
    for tabla, columna in _leer(_PKS):
        pks.setdefault(tabla, []).append(columna)

    columnas: dict[str, list[ColumnaOut]] = {}
    for tabla, nombre, tipo, acepta_nulos in _leer(_COLUMNAS):
        columnas.setdefault(tabla, []).append(
            ColumnaOut(
                nombre=nombre,
                tipo=tipo,
                acepta_nulos=acepta_nulos,
                pk=nombre in pks.get(tabla, []),
            )
        )

    tablas = [
        TablaOut(
            nombre=n, tipo=t, filas_estimadas=f, bytes=b, columnas=columnas.get(n, [])
        )
        for n, t, f, b in _leer(_TABLAS)
    ]
    relaciones = [
        RelacionOut(tabla=t, columna=c, ref_tabla=rt, ref_columna=rc, real=True)
        for _, t, c, rt, rc in _leer(_FKS)
    ]

    # sin FK reales: una columna con el nombre de la PK de otra tabla se toma como unión deducida
    reales = {(r.tabla, r.columna) for r in relaciones}
    for ref_tabla, cols in pks.items():
        if len(cols) != 1:
            continue
        pk = cols[0]
        if not pk.startswith(
            "ID"
        ):  # "Nombre", "Codigo"…: demasiado comunes para deducir
            continue
        for t in tablas:
            if t.tipo != "tabla" or t.nombre == ref_tabla or pks.get(t.nombre) == [pk]:
                continue
            if (t.nombre, pk) not in reales and any(c.nombre == pk for c in t.columnas):
                relaciones.append(
                    RelacionOut(
                        tabla=t.nombre,
                        columna=pk,
                        ref_tabla=ref_tabla,
                        ref_columna=pk,
                        real=False,
                    )
                )
    return EsquemaOut(tablas=tablas, relaciones=relaciones)
