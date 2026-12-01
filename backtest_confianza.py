"""¿Cuándo es poco confiable la previsión? Error a 12 meses según indicadores.
Uso:  uv run python backtest_confianza.py [--muestra 3000]
error12 = Σ|prev − real| / Σ real ; sesgo12 = Σ prev / Σ real"""

import argparse
import warnings
from datetime import date

import numpy as np
import pandas as pd
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from pipeline.compute.prevision import ComputePrevision
from shared.core.constants import DATABASE_URL_POSTGRESQL

INICIO = date(2021, 1, 1)
VENTANA = 36
DESPLAZAMIENTOS = (0, 6, 12, 18)


def tabla(df: pd.DataFrame, titulo: str, grupo) -> None:
    g = df.groupby(grupo, observed=True)
    out = pd.DataFrame(
        {
            "casos": g.size(),
            "error12": g["abs_err"].sum() / g["real"].sum(),
            "sesgo12": g["prev"].sum() / g["real"].sum(),
        }
    )
    print(f"\n{titulo}\n{out.round(2).to_string()}")


def main(muestra: int) -> None:
    cp = ComputePrevision()
    with Session(create_engine(DATABASE_URL_POSTGRESQL)) as db:
        df = cp.serie_mensual(db, INICIO)
    n = len(df)
    rng = np.random.default_rng(42)
    filas = []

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
                prev, metodo = cp.compute_prevision(previo, 12)
                y = previo.to_numpy()
                media = y.mean()
                p = float(np.sum(prev))
                r = float(df[id_rep].iloc[i : i + 12].sum())
                filas.append(
                    {
                        "metodo": getattr(metodo, "name", str(metodo)),
                        "disp": cp.dispersion_de(y),
                        "cambio": y[-6:].mean() / media if media > 0 else np.nan,
                        "meses_con_salidas": int((y > 0).sum()),
                        "prev": p,
                        "real": r,
                        "abs_err": abs(p - r),
                    }
                )

    d = pd.DataFrame(filas)
    print(f"\n{len(d)} casos · error12 global {d.abs_err.sum() / d.real.sum():.2f}")
    tabla(d, "Método", d["metodo"])
    tabla(
        d,
        "Dispersión (varianza/media)",
        pd.cut(d["disp"], [0, 1.5, 3, 10, 30, np.inf], right=False),
    )
    tabla(
        d,
        "Cambio de nivel (media últimos 6 m / media 36 m)",
        pd.cut(d["cambio"], [0, 0.5, 0.8, 1.25, 2, np.inf], right=False),
    )
    tabla(
        d,
        "Meses con salidas (de 36)",
        pd.cut(d["meses_con_salidas"], [0, 12, 24, 37], right=False),
    )

    d["aviso"] = (
        (d["meses_con_salidas"] < 24) | (d["cambio"] < 0.5) | (d["cambio"] >= 2)
    )
    tabla(d, "Con aviso", d["aviso"])
    vol = d.groupby("aviso")["real"].sum() / d["real"].sum()
    print("\nParte del consumo real que cae en cada grupo:\n", vol.round(2).to_string())


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--muestra", type=int, default=3000)
    main(ap.parse_args().muestra)
