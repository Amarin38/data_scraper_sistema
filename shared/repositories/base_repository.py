import logging
import time
from collections.abc import Callable, Iterable
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from enum import Enum
from itertools import repeat
from typing import Any, Generic, TypeVar

import pandas as pd
from pandas.api.types import is_integer_dtype, is_numeric_dtype
from sqlalchemy import (
    ColumnElement,
    Integer,
    Select,
    and_,
    delete,
    func,
    insert,
    inspect,
    or_,
    select,
    text,
)
from sqlalchemy.orm import InstrumentedAttribute, Session

from shared.core.enums import ModoCargaEnum
from shared.core.utils import BloqueDBF, _chunks_de
from shared.db import dbbase
from shared.db.session import SessionLocal

logger = logging.getLogger(__name__)
TModel = TypeVar("TModel", bound=dbbase)


# ====================================================================== carga en paralelo


@dataclass(frozen=True)
class FK:
    """Tabla de referencia y columnas por las que se cruza (ej. repuesto por Familia+Articulo)."""

    model: type
    claves: tuple[str, ...]


@dataclass(frozen=True)
class TareaCarga:
    """Qué hacer con cada chunk: con qué repo cargarlo, cómo transformarlo y qué FKs resolver."""

    repo_cls: type[BaseRepository]
    transformar: Callable[[pd.DataFrame], pd.DataFrame]
    fks: tuple[FK, ...] = ()


# Caches por proceso: cada worker arma su repo y lee cada tabla de referencia una sola vez.
_repos: dict[type, BaseRepository] = {}
_refs: dict[FK, pd.DataFrame] = {}


class CargaParalela:
    def _repo(self, cls: type[BaseRepository]) -> BaseRepository:
        if cls not in _repos:
            _repos[cls] = cls()
        return _repos[cls]

    def procesar_chunk(self, df: pd.DataFrame, tarea: TareaCarga) -> tuple[int, int]:
        """Transforma, resuelve FKs y carga un chunk. Devuelve (insertadas, descartadas)."""
        if isinstance(df, BloqueDBF):  # la conversión corre en el worker
            df = df.a_df()
        if df.empty:
            return 0, 0

        repo = self._repo(tarea.repo_cls)
        descartadas = 0

        # al salir del with la sesión se cierra; si no hubo commit, hace rollback
        with SessionLocal() as session:
            df = tarea.transformar(df)

            for fk in tarea.fks:
                if fk not in _refs:
                    _refs[fk] = repo.leer_ref(session, fk.model, list(fk.claves))
                antes = len(df)
                df = repo.resolver_fk(
                    session,
                    df,
                    fk.model,
                    list(fk.claves),
                    df_ref=_refs[fk],
                    avisar=False,
                )
                descartadas += antes - len(df)

            insertadas = repo.load_df_copy(session, df)
            session.commit()
        return insertadas, descartadas

    def cargar_en_paralelo(
        self, chunks: Iterable[pd.DataFrame], tarea: TareaCarga, n_workers: int = 2
    ) -> tuple[int, int]:
        # en modo secuencial el cache vive en este proceso: se limpia para no
        # usar IDs de una corrida anterior
        _refs.clear()

        if n_workers <= 1:
            resultados = [self.procesar_chunk(df, tarea) for df in chunks]
            return sum(r[0] for r in resultados), sum(r[1] for r in resultados)

        insertadas = descartadas = 0
        with ProcessPoolExecutor(max_workers=n_workers) as ex:
            # buffersize: solo unos pocos chunks en vuelo, no serializa todo de una
            for n, d in ex.map(
                self.procesar_chunk, chunks, repeat(tarea), buffersize=n_workers * 2
            ):
                insertadas += n
                descartadas += d
        return insertadas, descartadas


# ====================================================================== repositorio base


class BaseRepository(Generic[TModel]):  # noqa: UP046
    model: type[TModel]

    def __init__(self):
        self.table_name = self.model.__tablename__
        self.tabla = self.model.__table__
        self.pk = inspect(self.model).primary_key[0]

    # ------------------------------------------------------------------ lectura

    def get_by_id(self, db: Session, id_: int) -> TModel | None:
        return db.get(self.model, id_)

    def get_distinct_by_col(self, db, col):
        stmt = select(col).where(col.is_not(None)).distinct().order_by(col)
        return list(db.execute(stmt).scalars())

    def listar_df(self, db, limit) -> pd.DataFrame:
        objs = db.execute(select(self.model).limit(limit)).scalars().all()
        cols = [c.key for c in inspect(self.model).column_attrs]
        return pd.DataFrame(
            [{c: self._unwrap(getattr(o, c)) for c in cols} for o in objs], columns=cols
        )

    # --------------------------------------------------------------- paginación

    def _paginar(
        self,
        db: Session,
        stmt: Select[Any],
        limit: int,
        pk_col: tuple[str, ColumnElement[Any] | InstrumentedAttribute[Any]],
        valor_col: tuple[str, ColumnElement[Any] | InstrumentedAttribute[Any]],
        cursor: tuple[int | None, str | None],
    ):
        """Paginación por cursor, de mayor a menor `valor` (desempate por pk ascendente).

        En Postgres, DESC pone los NULL primero: si el cursor quedó en un NULL,
        la página siguiente sigue con los NULL restantes y después el resto.
        """
        pk_key, pk = pk_col
        valor_key, valor = valor_col
        cursor_id, cursor_valor = cursor

        stmt = stmt.order_by(valor.desc(), pk.asc())

        if cursor_id is not None:
            if cursor_valor is None:  # todavía en la zona de NULL
                stmt = stmt.where(
                    or_(and_(valor.is_(None), pk > cursor_id), valor.is_not(None))
                )
            else:
                stmt = stmt.where(
                    or_(
                        valor < cursor_valor,
                        and_(valor == cursor_valor, pk > cursor_id),
                    )
                )

        # pido uno de más para saber si hay página siguiente
        filas = db.execute(stmt.limit(limit + 1)).mappings().all()
        hay_mas = len(filas) > limit
        items = [dict(f) for f in filas[:limit]]

        next_cursor = None
        if hay_mas:
            ultima = items[-1]
            next_cursor = {"valor": ultima[valor_key], "id": ultima[pk_key]}

        return {"items": items, "next_cursor": next_cursor}

    def _paginar_offset(
        self,
        db: Session,
        stmt: Select[Any],
        limit: int,
        page,
        order_cols,
        total_stmt=None,
    ):
        """Paginación clásica: `page` empieza en 0."""
        sin_orden = stmt.order_by(None)
        if total_stmt is None:
            total_stmt = select(func.count()).select_from(sin_orden.subquery())

        total = db.execute(total_stmt).scalar_one()
        filas = (
            db.execute(
                sin_orden.order_by(*order_cols).limit(limit).offset(page * limit)
            )
            .mappings()
            .all()
        )
        return {"items": [dict(f) for f in filas], "total": total}

    # ---------------------------------------------------------------- escritura

    def add(self, db: Session, obj: TModel) -> TModel:
        db.add(obj)
        db.flush()
        return obj

    def delete_by_obj(self, db: Session, obj: TModel) -> None:
        """Borra una fila ya cargada en la sesión.
        - Respeta cascades y eventos ORM.
        - No conviene para borrado masivo.
        """
        db.delete(obj)

    def delete_where(self, db: Session, *condiciones) -> int:
        """DELETE directo, sin traer filas. Devuelve las filas afectadas.
        - No dispara cascades ni eventos ORM.
        - Para borrados masivos.
        """
        return db.execute(delete(self.model).where(*condiciones)).rowcount  # type: ignore

    def recalcular(self, db: Session, stmt: Select) -> int:
        """Reemplaza el contenido de la tabla por el resultado de `stmt`. No commitea."""
        cols = [c.name for c in stmt.selected_columns]
        db.execute(delete(self.model))
        return db.execute(insert(self.tabla).from_select(cols, stmt)).rowcount  # type: ignore

    # ------------------------------------------------------------ carga masiva

    def load_df(
        self,
        db: Session,
        df: pd.DataFrame,
        modo: ModoCargaEnum = ModoCargaEnum.APPEND,
        claves: list[str] | None = None,
        commit: bool = True,
    ) -> int:
        """Carga un df según el modo:

        append    -> agrega filas (historial, ficha_stock).
        overwrite -> TRUNCATE + carga. Solo para tablas sin hijos.
        upsert    -> inserta las nuevas y actualiza las existentes por `claves`.
                     Preserva los IDs, así que es lo que va en tablas padre.
        """
        t0 = time.perf_counter()
        try:
            match modo:
                case ModoCargaEnum.OVERWRITE:
                    db.execute(
                        text(f'TRUNCATE TABLE "{self.table_name}" RESTART IDENTITY')
                    )
                    n = self.load_df_copy(db, df)
                case ModoCargaEnum.APPEND:
                    n = self.load_df_copy(db, df)
                case ModoCargaEnum.UPSERT:
                    if not claves:
                        raise ValueError("upsert necesita `claves`")
                    n = self._upsert(db, df, claves)
                case _:
                    raise ValueError(f"modo de carga desconocido: {modo!r}")

            if commit:
                db.commit()
        except Exception:
            db.rollback()
            raise

        logger.debug(
            "[%s] %s: %d filas en %.1fs",
            self.table_name,
            modo,
            n,
            time.perf_counter() - t0,
        )
        return n

    def load_df_copy(
        self, db: Session, df: pd.DataFrame, tabla: str | None = None
    ) -> int:
        """COPY FROM STDIN dentro de la transacción de la sesión. No commitea.

        Con `tabla` (staging del upsert) alcanza con un subconjunto de columnas.
        Si el df trae la PK autoincremental, después ajusta la secuencia.
        """
        destino = tabla or self.table_name
        self._validar(df, parcial=tabla is not None)
        filas = self._preparar_para_copy(db, df)

        cols = ", ".join(f'"{c}"' for c in df.columns)
        dbapi_conn = db.connection().connection
        with (
            dbapi_conn.cursor() as cur,  # type: ignore
            cur.copy(f'COPY "{destino}" ({cols}) FROM STDIN') as copy,
        ):
            for fila in filas.itertuples(index=False, name=None):
                copy.write_row(fila)

        autoinc = self.tabla.autoincrement_column
        if tabla is None and autoinc is not None and autoinc.name in df.columns:
            self._ajustar_secuencia(db, autoinc.name)
        return len(df)

    def load_df_chunks(
        self,
        fks: tuple[FK, ...],
        transf_df: Callable,
        rutas: list[str] | str,
        df_cols: list[str],
        n_workers: int = 2,
        chunk_size: int = 200_000,
        etiqueta: str = "",  # sin uso: el nombre de la cabecera sale en el encabezado
    ):
        t0 = time.perf_counter()
        tarea = TareaCarga(repo_cls=type(self), transformar=transf_df, fks=fks)
        chunks = _chunks_de(rutas, chunk_size, df_cols, crudo=True)

        insertadas, descartadas = CargaParalela().cargar_en_paralelo(
            chunks, tarea, n_workers
        )

        logger.info(
            "  ✔ %s insertadas · %s descartadas (sin FK) · %.0fs",
            f"{insertadas:,}".replace(",", "."),
            f"{descartadas:,}".replace(",", "."),
            time.perf_counter() - t0,
        )
        return insertadas, descartadas

    # --------------------------------------------------------------------- FKs

    def leer_ref(self, db: Session, model, claves: list[str]) -> pd.DataFrame:
        """PK + claves de la tabla de referencia, leídas dentro de la transacción de la sesión."""
        pk = self._pk_simple(model)
        cols = [model.__table__.c[c] for c in [pk, *claves]]
        return pd.read_sql(select(*cols), db.connection())

    def resolver_fk(
        self,
        db: Session,
        df_main: pd.DataFrame,
        model_to_merge,
        claves_to_merge: list[str],
        descartar: bool = True,
        df_ref: pd.DataFrame | None = None,
        avisar: bool = True,
    ) -> pd.DataFrame:
        """Reemplaza las `claves` del df por la PK de `model_to_merge` (ej. Familia+Articulo → IDRepuesto).

        Con descartar=True se van las filas sin coincidencia. No modifica los df recibidos.
        """
        pk = self._pk_simple(model_to_merge)
        df_ref = (
            self.leer_ref(db, model_to_merge, claves_to_merge)
            if df_ref is None
            else df_ref.copy()
        )
        df_main = df_main.copy()

        for c in claves_to_merge:
            df_main[c], df_ref[c] = self._normalizar_merge(df_main[c], df_ref[c])

        repetidas = int(df_ref.duplicated(subset=claves_to_merge).sum())
        if repetidas:
            raise ValueError(
                f"{model_to_merge.__tablename__}: {repetidas} claves repetidas en "
                f"{claves_to_merge}; el cruce duplicaría filas"
            )

        df = df_main.merge(df_ref, on=claves_to_merge, how="left")

        faltantes = int(df[pk].isna().sum())
        if faltantes:
            if avisar:
                logger.warning(
                    "%d filas sin %s para %s",
                    faltantes,
                    model_to_merge.__tablename__,
                    claves_to_merge,
                )
            if descartar:
                df = df.dropna(subset=[pk])

        df[pk] = df[pk].astype("Int64")
        return df.drop(columns=claves_to_merge)

    # ----------------------------------------------------------------- helpers

    def _pk_simple(self, model) -> str:
        pks = inspect(model).primary_key
        if len(pks) != 1:
            raise ValueError(f"{model.__tablename__} no tiene PK simple")
        return pks[0].name

    def _validar(self, df: pd.DataFrame, parcial: bool = False) -> None:
        """Columnas del df contra la tabla.

        - Nunca puede sobrar una columna.
        - Salvo en modo parcial, tienen que estar todas menos la PK autoincremental
          y las que tienen server_default (esas las completa la base).
        - Las obligatorias que vienen no pueden tener nulos (COPY no aplica defaults a un NULL explícito).
        """
        actuales = set(df.columns)
        sobran = actuales - set(self.tabla.c.keys())

        faltan: set[str] = set()
        if not parcial:
            autoinc = self.tabla.autoincrement_column
            opcionales = {
                c.name for c in self.tabla.columns if c.server_default is not None
            }
            if autoinc is not None:
                opcionales.add(autoinc.name)
            faltan = {c.name for c in self.tabla.columns} - opcionales - actuales

        if faltan or sobran:
            raise ValueError(
                f"[{self.table_name}] faltan: {faltan or '-'} | sobran: {sobran or '-'}"
            )

        obligatorias = [
            c.name for c in self.tabla.columns if not c.nullable and c.name in actuales
        ]
        nulos = df[obligatorias].isna().sum()
        if nulos.any():
            raise ValueError(
                f"[{self.table_name}] nulos en obligatorias:\n{nulos[nulos > 0]}"
            )

    def _preparar_para_copy(self, db: Session, df: pd.DataFrame) -> pd.DataFrame:
        """Convierte los valores a lo que espera COPY: enums a su valor, enteros a Int64, NA a None."""
        df = df.copy()
        dialect = db.get_bind().dialect

        for col in df.columns:
            tipo = self.tabla.c[col].type
            proc = tipo.bind_processor(dialect)
            if proc is not None:
                df[col] = df[col].map(lambda v, p=proc: None if pd.isna(v) else p(v))
            if self._es_entero(tipo) and not is_integer_dtype(df[col].dtype):
                df[col] = self._a_entero(df[col], col)

        # Float32 -> Float64: astype(object) entrega float de Python, que psycopg adapta sin problema
        for c in df.select_dtypes(include=["Float32", "float32"]).columns:
            df[c] = df[c].astype("Float64")

        # NaN/NA/NaT -> None por DataFrame (vectorizado)
        return df.astype(object).where(df.notna(), None)

    @staticmethod
    def _es_entero(tipo) -> bool:
        return isinstance(
            getattr(tipo, "impl", tipo), Integer
        )  # incluye SmallInteger y BigInteger

    def _a_entero(self, serie: pd.Series, col: str) -> pd.Series:
        numeros = pd.to_numeric(serie)
        con_decimales = int(((numeros % 1) != 0).fillna(False).sum())
        if con_decimales:
            logger.warning(
                "[%s] %s: %d valores con decimales redondeados a entero",
                self.table_name,
                col,
                con_decimales,
            )
        return numeros.round(0).astype("Int64")

    def _ajustar_secuencia(self, db: Session, columna: str) -> None:
        """Después de cargar IDs explícitos, deja la secuencia en max(ID)+1."""
        db.execute(
            text(
                f'SELECT setval(s, (SELECT COALESCE(MAX("{columna}"), 0) FROM "{self.table_name}") + 1, false) '
                "FROM pg_get_serial_sequence(:tabla, :columna) AS s WHERE s IS NOT NULL"
            ),
            {"tabla": f'"{self.table_name}"', "columna": columna},
        )

    def _normalizar_merge(self, s1: pd.Series, s2: pd.Series):
        """Deja las dos series del mismo tipo para que el merge coincida (enums por su valor)."""
        if s1.dtype == object:
            s1 = s1.map(self._unwrap)
        if s2.dtype == object:
            s2 = s2.map(self._unwrap)
        if is_numeric_dtype(s1) and is_numeric_dtype(s2):
            return s1.astype("Int64"), s2.astype("Int64")
        return s1.astype("string"), s2.astype("string")

    def _upsert(self, db: Session, df: pd.DataFrame, claves: list[str]) -> int:
        """Staging temporal + INSERT ... ON CONFLICT. Solo toca las columnas que trae el df."""
        faltan_claves = set(claves) - set(df.columns)
        if faltan_claves:
            raise ValueError(
                f"[{self.table_name}] el df no trae las claves {faltan_claves}"
            )

        lista = ", ".join(f'"{c}"' for c in df.columns)
        k = ", ".join(f'"{c}"' for c in claves)
        stg = f"stg_{self.table_name}"

        # staging sin constraints ni defaults: solo los tipos de las columnas del df.
        # DROP previo: permite dos upserts de la misma tabla en una transacción.
        db.execute(text(f'DROP TABLE IF EXISTS pg_temp."{stg}"'))
        db.execute(
            text(
                f'CREATE TEMP TABLE "{stg}" ON COMMIT DROP AS '
                f'SELECT {lista} FROM "{self.table_name}" WITH NO DATA'
            )
        )
        self.load_df_copy(db, df, tabla=stg)

        updates = [f'"{c}" = EXCLUDED."{c}"' for c in df.columns if c not in claves]
        accion = f"DO UPDATE SET {', '.join(updates)}" if updates else "DO NOTHING"

        res = db.execute(
            text(
                f'INSERT INTO "{self.table_name}" ({lista}) '
                f'SELECT DISTINCT ON ({k}) {lista} FROM "{stg}" ORDER BY {k} '
                f"ON CONFLICT ({k}) {accion}"
            )
        )
        return res.rowcount  # type: ignore

    @staticmethod
    def _unwrap(v):
        return v.value if isinstance(v, Enum) else v
