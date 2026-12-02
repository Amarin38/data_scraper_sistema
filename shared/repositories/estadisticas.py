import math
from collections import defaultdict
from datetime import date
from decimal import Decimal
from typing import Any

from sqlalchemy import Select, case, distinct, func, literal, or_, select

from shared.core.constants import desde_36, hoy_mes
from shared.core.enums import CabecerasEnum
from shared.db.models.estadisticas.conteo_stock_model import ConteoStockModel
from shared.db.models.estadisticas.duracion_repuestos_model import (
    DuracionRepuestosModel,
)
from shared.db.models.estadisticas.indice_consumo_model import IndiceConsumoModel
from shared.db.models.estadisticas.prevision_model import PrevisionModel
from shared.db.models.repuesto_model import RepuestoModel
from shared.db.views.consumo_mensual import t as consumo_mensual
from shared.repositories.base_repository import BaseRepository

rep_model = RepuestoModel

MIN_EN_RIESGO = 10
MAX_MARCAS_CENSURA = 60
Z95 = 1.96
MIN_CAMBIOS_CABECERA = 30  # cabeceras con menos cambios no se muestran


class IndiceConsumoRepository(BaseRepository[IndiceConsumoModel]):
    model = IndiceConsumoModel

    def listar_por_repuesto(self, db, id_repuesto: int):
        type SelectIndice = Select[
            int,
            str,
            str,
            str,
            CabecerasEnum,
            int,
            int,
            Decimal,
            Decimal,
            Decimal,
            date,
        ]

        stmt: SelectIndice = (
            select(
                self.model.IDRepuesto,
                rep_model.Familia,
                rep_model.Articulo,
                rep_model.Descripcion,
                self.model.Deposito,
                self.model.Unidades,
                self.model.Coches,
                self.model.Indice,
                self.model.IndiceGlobal,
                self.model.IndiceRelativo,
                self.model.FechaIndice,
            )
            .join(rep_model, rep_model.IDRepuesto == self.model.IDRepuesto)
            .where(self.model.IDRepuesto == id_repuesto)
            .order_by(rep_model.Descripcion)
        )

        return [dict(r) for r in db.execute(stmt).mappings().all()]


class PrevisionRepository(BaseRepository[PrevisionModel]):
    model = PrevisionModel

    def listar_por_repuesto(self, db, id_repuesto: int):
        cm = consumo_mensual.c
        mes_consumo = func.to_char(cm.mes, "YYYY-MM")

        consumo = (
            select(
                cm.IDRepuesto,
                mes_consumo.label("Mes"),
                cm.consumo.label("Cantidad"),
                literal("Consumo").label("Tipo"),
            )
            .where(
                cm.IDRepuesto == id_repuesto,
                cm.mes >= desde_36(),
                cm.mes < hoy_mes,
            )
            .order_by(mes_consumo)
        )

        mes_prevision = func.to_char(self.model.Periodo, "YYYY-MM")

        prev = (
            select(
                self.model.IDRepuesto,
                mes_prevision.label("Mes"),
                self.model.Cantidad,
                literal("Prevision").label("Tipo"),
            )
            .where(self.model.IDRepuesto == id_repuesto)
            .order_by(mes_prevision)
        )

        stmt = consumo.union_all(prev)
        return [dict(f) for f in db.execute(stmt).mappings().all()]


class DuracionRepuestosRepository(BaseRepository[DuracionRepuestosModel]):
    model = DuracionRepuestosModel

    def _ciclos(self, id_repuesto, patentado_desde, patentado_hasta):
        """Filtros comunes, días de exposición (censurados cortados en el último cambio) y último cambio."""
        filtros = [self.model.IDRepuesto == id_repuesto, self.model.Cambio > 1]
        if patentado_desde:
            filtros.append(self.model.FechaPatentado >= patentado_desde)
        if patentado_hasta:
            filtros.append(self.model.FechaPatentado <= patentado_hasta)

        ultimo = (
            select(func.max(self.model.FechaCambio))
            .where(self.model.IDRepuesto == id_repuesto, ~self.model.Censurado)
            .scalar_subquery()
        )
        dias = case(
            (
                self.model.Censurado,
                func.least(self.model.DuracionDias, ultimo - self.model.FechaInicio),
            ),
            else_=self.model.DuracionDias,
        )
        filtros.append(or_(~self.model.Censurado, ultimo > self.model.FechaInicio))
        return filtros, dias, ultimo

    def listar_por_repuesto(
        self,
        db,
        id_repuesto: int,
        patentado_desde: date | None = None,
        patentado_hasta: date | None = None,
    ):
        filtros, dias, ultimo = self._ciclos(
            id_repuesto, patentado_desde, patentado_hasta
        )

        fallas = func.count().filter(~self.model.Censurado)
        rapidas = func.count().filter(
            ~self.model.Censurado, self.model.DuracionDias < 30
        )

        fila = (
            db.execute(
                select(
                    (
                        func.avg(self.model.DuracionDias).filter(~self.model.Censurado)
                        / 365.0
                    ).label("Media"),
                    (
                        func.stddev_samp(self.model.DuracionDias).filter(
                            ~self.model.Censurado
                        )
                        / 365.0
                    ).label("Desvio"),
                    fallas.label("N"),
                    rapidas.label("Fallas30"),
                    (func.sum(dias) / 365.0 / func.nullif(fallas, 0)).label(
                        "Exposicion"
                    ),
                    ultimo.label("UltimoCambio"),
                ).where(*filtros)
            )
            .mappings()
            .one()
        )

        d = dias.label("d")
        filas = db.execute(
            select(
                d,
                func.count().filter(~self.model.Censurado),
                func.count().filter(self.model.Censurado),
            )
            .where(*filtros)
            .group_by(d)
            .order_by(d)
        ).all()

        resultado = dict(fila)
        resultado.update(self.kaplan_meier(filas))
        return resultado

    def listar_coches_reincidentes(self, db, id_repuesto: int, limite: int = 10):
        """Coches con más cambios por año de servicio; Promedio = tasa de toda la flota."""
        m = self.model

        MIN_ANIOS_SERVICIO = 1  # coches con menos exposición dan tasas al azar
        MIN_FALLAS_REINCIDENTE = 3

        ultimo = (
            select(func.max(m.FechaCambio))
            .where(m.IDRepuesto == id_repuesto, ~m.Censurado)
            .scalar_subquery()
        )
        dias = case(
            (m.Censurado, func.least(m.DuracionDias, ultimo - m.FechaInicio)),
            else_=m.DuracionDias,
        )

        por_coche = (
            select(
                m.Dominio,
                func.count().filter(~m.Censurado).label("Fallas"),
                (func.sum(dias) / 365.0).label("Anios"),
            )
            .where(
                m.IDRepuesto == id_repuesto, or_(~m.Censurado, ultimo > m.FechaInicio)
            )
            .group_by(m.Dominio)
            .subquery()
        )
        c = por_coche.c

        promedio = db.execute(
            select(func.sum(c.Fallas) / func.nullif(func.sum(c.Anios), 0))
        ).scalar()

        por_anio = (c.Fallas / c.Anios).label("PorAnio")
        filas = (
            db.execute(
                select(c.Dominio, c.Fallas, c.Anios, por_anio)
                .where(
                    c.Anios >= MIN_ANIOS_SERVICIO,
                    c.Fallas >= MIN_FALLAS_REINCIDENTE,
                )
                .order_by(por_anio.desc())
                .limit(limite)
            )
            .mappings()
            .all()
        )
        return {
            "Promedio": float(promedio) if promedio is not None else None,
            "Coches": [dict(f) for f in filas],
        }

    def listar_por_cabecera(
        self,
        db,
        id_repuesto: int,
        patentado_desde: date | None = None,
        patentado_hasta: date | None = None,
    ):
        """Por cabecera: de cada 100 repuestos, cuántos duran más que la mediana de todas.

        Supera = S(mediana global) de Kaplan-Meier de la cabecera, con su IC 95 % (Inf, Sup).
        """
        m = self.model
        filtros, dias, _ = self._ciclos(id_repuesto, patentado_desde, patentado_hasta)
        filtros += [m.Deposito.is_not(None), m.Deposito != CabecerasEnum.MEGABUS]

        d = dias.label("d")
        filas = db.execute(
            select(
                m.Deposito,
                d,
                func.count().filter(~m.Censurado),
                func.count().filter(m.Censurado),
            )
            .where(*filtros)
            .group_by(m.Deposito, d)
            .order_by(d)
        ).all()

        por_cabecera: dict[str, list] = defaultdict(list)
        total: dict[int, list[int]] = {}
        for dep, dd, fallas, censuradas in filas:
            por_cabecera[dep.value].append((dd, fallas, censuradas))
            t = total.setdefault(dd, [0, 0])
            t[0] += fallas
            t[1] += censuradas

        referencia = self.kaplan_meier(
            [(dd, f, c) for dd, (f, c) in sorted(total.items())]
        )["Mediana"]
        if referencia is None:
            return {"Referencia": None, "Cabeceras": []}

        cabeceras = []
        for nombre, fs in por_cabecera.items():
            cambios = sum(f for _, f, _ in fs)
            if cambios < MIN_CAMBIOS_CABECERA:
                continue
            km = self.kaplan_meier(fs)
            punto = self._escalon(km["Curva"], km["Banda"], referencia)
            if punto is None:  # el eje de esa cabecera termina antes de la mediana
                continue
            s, inferior, superior = punto
            cabeceras.append(
                {
                    "Cabecera": nombre,
                    "Cambios": cambios,
                    "Supera": s,
                    "Inf": inferior,
                    "Sup": superior,
                }
            )
        cabeceras.sort(key=lambda r: r["Supera"], reverse=True)
        return {"Referencia": referencia, "Cabeceras": cabeceras}

    def kaplan_meier(self, filas):
        """filas: (dias, fallas, censuradas) ordenadas por dias.

        Devuelve, en años: Mediana, P25, P75 (tiempo en que ya se cambió el 25/50/75 %),
        Curva [t, S], Banda [t, inferior, superior] (IC 95 %, Greenwood en escala log-log),
        Censuras [t, S] (resumidas) y Corte (None si no se corta el eje).
        """
        en_riesgo = sum(d + c for _, d, c in filas)
        s = 1.0
        greenwood = 0.0
        p25 = mediana = p75 = None
        corte = 0
        t_final = 0
        pasos = [(0, 1.0, 1.0, 1.0)]  # (t, S, inferior, superior)
        censuras = []

        for t, d, c in filas:
            n = en_riesgo
            if n >= MIN_EN_RIESGO:
                corte = t
            if d:
                s *= 1 - d / n
                if s > 0:
                    greenwood += d / (n * (n - d))
                    se = math.sqrt(greenwood) / abs(math.log(s))
                    inf = s ** math.exp(Z95 * se)
                    sup = s ** math.exp(-Z95 * se)
                else:
                    inf = sup = 0.0
                pasos.append((t, s, inf, sup))
                if p25 is None and s <= 0.75:
                    p25 = t / 365
                if mediana is None and s <= 0.5:
                    mediana = t / 365
                if p75 is None and s <= 0.25:
                    p75 = t / 365
            if c:
                censuras.append((t, s))
            en_riesgo -= d + c
            t_final = t

        if len(pasos) < 2:
            return {
                "Mediana": None,
                "P25": None,
                "P75": None,
                "Curva": [],
                "Banda": [],
                "Censuras": [],
                "Corte": None,
            }

        # sin ninguna falla antes del corte (muestra chica): no se corta
        if not any(0 < p[0] <= corte for p in pasos):
            corte = t_final

        dentro: list[Any] = [p for p in pasos if p[0] <= corte]
        if dentro[-1][0] < corte:  # sigue plana hasta el corte
            dentro.append((corte, *dentro[-1][1:]))

        # una marca por tramo (como mucho MAX_MARCAS_CENSURA)
        ancho = (corte / MAX_MARCAS_CENSURA) or 1
        marcas: dict[int, tuple] = {}
        for t, s_t in censuras:
            if t <= corte:
                marcas.setdefault(int(t / ancho), (t, s_t))

        a = lambda t: round(t / 365, 3)  # noqa: E731
        p = lambda v: round(v, 4)  # noqa: E731
        return {
            "Mediana": mediana,
            "P25": p25,
            "P75": p75,
            "Curva": [[a(t), p(s)] for t, s, _, _ in dentro],
            "Banda": [[a(t), p(i), p(u)] for t, _, i, u in dentro],
            "Censuras": [[a(t), p(s)] for t, s in marcas.values()],
            "Corte": a(corte) if corte < t_final else None,
        }

    @staticmethod
    def _escalon(curva, banda, x):
        """Valor (S, inferior, superior) de la curva escalonada en x años; None si el eje termina antes."""
        if not curva or x > curva[-1][0]:
            return None
        i = max(j for j, (t, _) in enumerate(curva) if t <= x)
        return curva[i][1], banda[i][1], banda[i][2]


class ConteoStockRepository(BaseRepository[ConteoStockModel]):
    model = ConteoStockModel
