"""Calibración del stock objetivo.
Uso:  uv run python backtest_objetivo.py [--muestra 300]
cob  = % de veces que la demanda real <= objetivo (todos los casos)
cob+ = lo mismo, solo donde la previsión > 0
colch = Σ objetivo / Σ previsto"""

import argparse
import warnings
from datetime import date

import numpy as np
from scipy.stats import nbinom, poisson
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from pipeline.compute.prevision import ComputePrevision
from shared.core.constants import DATABASE_URL_POSTGRESQL

INICIO = date(2021, 1, 1)
VENTANA = 36
NIVEL = 0.95
HORIZONTES = (3, 6, 12)
DESPLAZAMIENTOS = (0, 6, 12, 18)


def cuantil_k(q: float, mu: float, d: float, k: float) -> float:
    """Demanda con media mu y varianza d·mu + (k·mu)²: binomial negativa."""
    if mu <= 0:
        return 0.0
    var = d * mu + (k * mu) ** 2
    if var <= mu * 1.0001:
        return float(poisson.ppf(q, mu))
    return float(nbinom.ppf(q, mu * mu / (var - mu), mu / var))


# nombre: (función de dispersión, k)
VARIANTES = {
    "Poisson": (lambda y: 1.0, 0.0),
    "var/media (actual)": (ComputePrevision.dispersion_de, 0.0),
    "var/media + k=0.2": (ComputePrevision.dispersion_de, 0.2),
    "var/media + k=0.35": (ComputePrevision.dispersion_de, 0.35),
    "var/media + k=0.5": (ComputePrevision.dispersion_de, 0.5),
}


def main(muestra: int) -> None:
    cp = ComputePrevision()
    with Session(create_engine(DATABASE_URL_POSTGRESQL)) as db:
        df = cp.serie_mensual(db, INICIO)
    n = len(df)
    rng = np.random.default_rng(42)

    # variante -> horizonte -> [aciertos, casos, Σobj, Σprev, aciertos(mu>0), casos(mu>0)]
    acum = {v: {h: np.zeros(6) for h in HORIZONTES} for v in VARIANTES}

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for desp in DESPLAZAMIENTOS:
            i = n - 12 - desp
            if i < VENTANA:
                continue
            activos = df.columns[df.iloc[i - 24 : i].sum() > 0]
            elegidos = rng.choice(
                activos, size=min(muestra, len(activos)), replace=False
            )
            for id_rep in elegidos:
                previo = df[id_rep].iloc[:i].iloc[-VENTANA:]
                prev, _ = cp.compute_prevision(previo, 12)
                y = previo.to_numpy()
                real = df[id_rep].iloc[i : i + 12].to_numpy()
                for nombre, (f, k) in VARIANTES.items():
                    d = f(y)
                    for h in HORIZONTES:
                        mu = float(np.sum(prev[:h]))
                        r = float(real[:h].sum())
                        obj = cuantil_k(NIVEL, mu, d, k)
                        ok = r <= obj
                        acum[nombre][h] += (ok, 1, obj, mu, ok and mu > 0, mu > 0)

    print(
        f"\nnivel {NIVEL:.0%} · ventana {VENTANA}m · muestra {muestra} × {len(DESPLAZAMIENTOS)} orígenes\n"
    )
    cab = "".join(f"{'cob' + str(h):>7}" for h in HORIZONTES)
    cab += "".join(f"{'cob+' + str(h):>7}" for h in HORIZONTES)
    cab += "".join(f"{'colch' + str(h):>8}" for h in HORIZONTES)
    print(f"{'variante':<22}{cab}")
    for nombre in VARIANTES:
        a = acum[nombre]
        cob = "".join(f"{a[h][0] / a[h][1]:>7.1%}" for h in HORIZONTES)
        cobp = "".join(f"{a[h][4] / a[h][5]:>7.1%}" for h in HORIZONTES)
        col = "".join(f"{a[h][2] / a[h][3]:>8.2f}" for h in HORIZONTES)
        print(f"{nombre:<22}{cob}{cobp}{col}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--muestra", type=int, default=300)
    main(ap.parse_args().muestra)
