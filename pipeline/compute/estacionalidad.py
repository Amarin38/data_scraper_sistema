"""Estacionalidad mensual de un repuesto: años × 12 meses, índice por mes y patrón."""

from datetime import date, timedelta

import numpy as np

MIN_UNIDADES_ANIO = 12  # un año con menos unidades es casi puro ruido
CORR_MARCADA = 0.5
CORR_LEVE = 0.25


def _mes_anterior(anio: int, mes: int) -> tuple[int, int]:
    return (anio, mes - 1) if mes > 1 else (anio - 1, 12)


def _ultimo_mes(hoy: date, hasta: date | None) -> tuple[int, int]:
    """Último mes completo que se puede mostrar (el mes en curso nunca)."""
    fin = _mes_anterior(hoy.year, hoy.month)
    if hasta is None:
        return fin
    ult = (hasta.year, hasta.month)
    # si «hasta» cae a mitad de mes, ese mes quedaría incompleto: se descarta
    if (hasta + timedelta(days=1)).month == hasta.month:
        ult = _mes_anterior(*ult)
    return min(ult, fin)


def estacionalidad(filas, hasta: date | None = None, hoy: date | None = None) -> dict:
    """filas: [(Periodo: date, Cantidad)] de la serie mensual de un repuesto."""
    hoy = hoy or date.today()
    ultimo = _ultimo_mes(hoy, hasta)
    por_mes = {
        (p.year, p.month): float(c) for p, c in filas if (p.year, p.month) <= ultimo
    }
    if not por_mes:
        return {"Anios": [], "Indices": [None] * 12, "Patron": "pocos_datos"}

    primero = min(por_mes)

    anios = []
    for anio in range(primero[0], ultimo[0] + 1):
        # None = mes sin observar (antes del primer dato o después del último mes)
        meses = [
            por_mes.get((anio, m), 0.0) if primero <= (anio, m) <= ultimo else None
            for m in range(1, 13)
        ]
        vistos = [v for v in meses if v is not None]
        if not vistos:
            continue
        media = sum(vistos) / len(vistos)
        anios.append(
            {
                "Anio": anio,
                "Meses": meses,
                # cada mes comparado con el promedio de su propio año
                "Relativos": [
                    None if v is None or media == 0 else round(v / media, 3)
                    for v in meses
                ],
                "Completo": len(vistos) == 12,
            }
        )

    validos = [
        a for a in anios if a["Completo"] and sum(a["Meses"]) >= MIN_UNIDADES_ANIO
    ]
    if len(validos) < 2:
        return {"Anios": anios, "Indices": [None] * 12, "Patron": "pocos_datos"}

    rel = np.array([a["Relativos"] for a in validos], dtype=float)
    indices = [round(float(x), 2) for x in rel.mean(axis=0)]

    # ¿el perfil de un año se parece al de los otros? correlación media entre pares
    with np.errstate(invalid="ignore", divide="ignore"):
        corr = np.corrcoef(rel)
    pares = corr[np.triu_indices(len(validos), k=1)]
    pares = pares[~np.isnan(pares)]
    r = float(pares.mean()) if pares.size else 0.0

    patron = (
        "marcada" if r >= CORR_MARCADA else "leve" if r >= CORR_LEVE else "sin_patron"
    )
    return {"Anios": anios, "Indices": indices, "Patron": patron}
