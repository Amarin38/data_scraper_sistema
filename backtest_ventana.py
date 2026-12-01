"""Backtest de la previsión: ventana, estacionalidad y tendencia.

Uso (raíz del repo):  uv run python backtest_ventana.py [--muestra 300]
Por cada origen pronostica 12 meses de repuestos activos y compara con lo que pasó.
Error = Σ|prev − real| / Σ real (predecir 0 = 1,00); sesgo = Σ prev / Σ real.
"""

import argparse
import time
import warnings
from datetime import date

import numpy as np
import pandas as pd
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

import pipeline.compute.prevision as modulo
from pipeline.compute.prevision import ComputePrevision
from shared.core.constants import DATABASE_URL_POSTGRESQL

INICIO = date(2021, 1, 1)
HORIZONTES = (3, 6, 12)
DESPLAZAMIENTOS = (0, 6, 12, 18)  # meses antes del último origen posible
SIN_ESTACIONAL = 2.0  # umbral de acf12 imposible de superar (acf ≤ 1)

# nombre: (meses de ventana o None = desde INICIO, recortar al primer mes con salidas,
#          ventana de Croston, umbral de acf12 para estacionalidad,
#          tendencia "add"/None, phi fijo o None)
VARIANTES = {
    "36m tendencia libre (actual)": (36, False, 24, 0.5, "add", None),
    "36m sin tendencia": (36, False, 24, 0.5, None, None),
    "36m phi 0.9": (36, False, 24, 0.5, "add", 0.9),
    "36m phi 0.8": (36, False, 24, 0.5, "add", 0.8),
    "36m sin tend. ni estac.": (36, False, 24, SIN_ESTACIONAL, None, None),
}


def recortar(previo: pd.Series, meses: int | None, recorte: bool) -> pd.Series:
    if meses is not None:
        previo = previo.iloc[-meses:]
    if recorte:
        nz = np.flatnonzero(previo.to_numpy())
        if nz.size:
            previo = previo.iloc[nz[0] :]
    return previo


def main(muestra: int) -> None:
    cp = ComputePrevision()
    with Session(create_engine(DATABASE_URL_POSTGRESQL)) as db:
        df = cp.serie_mensual(db, INICIO)
    n = len(df)
    rng = np.random.default_rng(42)

    # variante -> horizonte -> [Σ|P−R|, ΣP, ΣR]
    acum = {v: {h: np.zeros(3) for h in HORIZONTES} for v in VARIANTES}
    tiempos = dict.fromkeys(VARIANTES, 0.0)

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for desp in DESPLAZAMIENTOS:
            i = n - 12 - desp  # primer mes a pronosticar
            if i < 24:
                continue
            activos = df.columns[df.iloc[i - 24 : i].sum() > 0]
            elegidos = rng.choice(
                activos, size=min(muestra, len(activos)), replace=False
            )
            real = df.iloc[i : i + 12]
            for id_rep in elegidos:
                previo = df[id_rep].iloc[:i]
                for nombre, (
                    meses,
                    recorte,
                    v_croston,
                    umbral,
                    tend,
                    phi,
                ) in VARIANTES.items():
                    setattr(modulo, "VENTANA_CROSTON", v_croston)
                    setattr(modulo, "UMBRAL_ACF_ESTACIONAL", umbral)
                    setattr(modulo, "TENDENCIA", tend)
                    setattr(modulo, "PHI_TENDENCIA", phi)
                    serie = recortar(previo, meses, recorte)
                    t0 = time.perf_counter()
                    prev, _ = cp.compute_prevision(serie, 12)
                    tiempos[nombre] += time.perf_counter() - t0
                    for h in HORIZONTES:
                        p = float(np.sum(prev[:h]))
                        r = float(real[id_rep].iloc[:h].sum())
                        acum[nombre][h] += (abs(p - r), p, r)

    print(
        f"\nserie {df.index[0]:%Y-%m} → {df.index[-1]:%Y-%m} · {len(df.columns)} repuestos"
        f" · muestra {muestra} × {len(DESPLAZAMIENTOS)} orígenes\n"
    )
    cab = "".join(f"{'err' + str(h):>7}" for h in HORIZONTES)
    cab += "".join(f"{'sesgo' + str(h):>9}" for h in HORIZONTES)
    print(f"{'variante':<30}{cab}{'seg':>7}")
    for nombre in VARIANTES:
        err = "".join(
            f"{acum[nombre][h][0] / acum[nombre][h][2]:>7.2f}" for h in HORIZONTES
        )
        ses = "".join(
            f"{acum[nombre][h][1] / acum[nombre][h][2]:>9.2f}" for h in HORIZONTES
        )
        print(f"{nombre:<30}{err}{ses}{tiempos[nombre]:>7.0f}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--muestra", type=int, default=300)
    main(ap.parse_args().muestra)
