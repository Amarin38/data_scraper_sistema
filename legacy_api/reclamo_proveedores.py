"""Reclamo automático a proveedores: un mail por proveedor con todos los repuestos que
retiró en garantía y todavía no entregó: En curso o Facturado (P-3, GNR-5), con fecha de
retiro y sin fecha de entrega.

Cuándo: los días se cuentan desde la fecha de retiro del repuesto más viejo del proveedor;
el primer aviso a los 15 días y después cada 5 (15, 20, 25, …). Si un aviso cae en fin de
semana sale el próximo día hábil (lo corre un timer de lunes a viernes) y el siguiente
sigue el calendario original. Sin repuestos pendientes no se manda nada.

Destino: el Mail del proveedor; con MAIL_PRUEBA en el entorno, todo a esa dirección.

Uso (dentro del contenedor de la API):
    python -m legacy_api.reclamo_proveedores            # lo que corresponda hoy
    python -m legacy_api.reclamo_proveedores --simular  # muestra qué mandaría, no manda
    python -m legacy_api.reclamo_proveedores --forzar --proveedor 123   # ignora el calendario
"""

import argparse
import sys
from collections import defaultdict
from datetime import date, datetime, timedelta
from html import escape

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import NullPool

from shared.core.constants import DATABASE_URL_POSTGRESQL
from shared.core.mail import MailError, destinatarios, enviar
from shared.repositories.garantias import reclamo_repository as reclamos
from shared.repositories.garantias.comun import ZONA_AR

PRIMER_AVISO = 15  # días
CADA = 5  # días entre avisos


def hito(dias: int) -> int | None:
    """Último aviso que ya debería haber salido: 15, 20, 25… (None si todavía no toca)."""
    if dias < PRIMER_AVISO:
        return None
    return PRIMER_AVISO + CADA * ((dias - PRIMER_AVISO) // CADA)


def corresponde(base: date, hoy: date, ultimo: date | None) -> bool:
    """Toca mandar si hay un aviso vencido (15, 20, 25…) y no se mandó nada desde ese día."""
    h = hito((hoy - base).days)
    if h is None:
        return False
    return ultimo is None or ultimo < base + timedelta(days=h)


def _sin_ceros(v) -> str:
    s = str(v or "").strip()
    return str(int(s)) if s.isdigit() else s


def _gravedad(dias: int | str) -> tuple[str, str, str]:
    """(color, fondo, palabra) según los días: 60+ muy atrasado, 30+ atrasado, menos pendiente."""
    dias = int(dias) if isinstance(dias, str) else dias

    if dias >= 60:
        return "#991b1b", "#fee2e2", "Muy atrasado"
    if dias >= 30:
        return "#b91c1c", "#fef2f2", "Atrasado"
    return "#b45309", "#fef3c7", "Pendiente"


def _dias(n: int | str) -> str:
    return "1 día" if n == 1 else f"{n} días"


def armar(razon_social: str, items: list, hoy: date) -> tuple[str, str, str]:
    """(asunto, texto, html): qué repuesto debe y hace cuántos días, lo más atrasado primero."""
    filas = sorted(
        (
            {
                "garantia": i.IDGarantia,
                "item": i.IDGarantiaItem,
                "codigo": f"{_sin_ceros(i.Familia)}.{_sin_ceros(i.Articulo)}",
                "descripcion": (i.Descripcion or "").strip(),
                "cantidad": i.Cantidad,
                "estado": i.Estado,
                "retiro": i.Retiro.strftime("%d/%m/%Y"),
                "dias": (hoy - i.Retiro).days,
            }
            for i in items
        ),
        key=lambda f: -f["dias"],
    )
    n = len(filas)
    peor = filas[0]["dias"]
    unidades = sum(f["cantidad"] for f in filas)
    que = "1 repuesto" if n == 1 else f"{n} repuestos"

    cuanto = f"hace {_dias(peor)}" if n == 1 else f"hasta {_dias(peor)} de atraso"
    asunto = f"Reclamo de garantía: {que} sin devolver, {cuanto} · {razon_social}"
    resumen = (
        f"Tienen {que} ({unidades} unidad{'es' if unidades != 1 else ''}) retirado{'s' if n != 1 else ''} "
        f"en garantía que todavía no devolvieron ni resolvieron. "
        + (
            f"Lo tienen desde hace {_dias(peor)}."
            if n == 1
            else f"El más atrasado lleva {_dias(peor)}."
        )
    )
    pedido = (
        "Por favor, indicar via WhatsApp al teléfono +54 11 3336-1716,"
        "el estado de cada repuesto o envíenlos a la brevedad."
    )

    texto = (
        "\n".join(
            [razon_social, "", resumen, ""]
            + [
                f"* {_dias(f['dias']).upper()} — {f['codigo']} {f['descripcion']} (x{f['cantidad']})\n"
                f"  Retirado el {f['retiro']} · {f['estado']} · Garantía N° {f['garantia']}, ítem {f['item']}"
                for f in filas
            ]
            + ["", pedido, "", "División Garantías"]
        )
        + "\n"
    )

    e = escape
    tarjetas = []
    for f in filas:
        color, fondo, palabra = _gravedad(f["dias"])
        tarjetas.append(f"""
<tr><td style="padding:0 0 10px">
  <table role="presentation" width="100%" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;border-collapse:separate">
    <tr>
      <td width="112" align="center" valign="middle" style="background:{fondo};border-radius:10px 0 0 10px;padding:14px 8px">
        <div style="font-size:30px;font-weight:800;line-height:1;color:{color}">{f["dias"]}</div>
        <div style="font-size:12px;font-weight:700;color:{color};margin-top:2px">{"día" if f["dias"] == 1 else "días"}</div>
        <div style="font-size:10px;font-weight:700;color:{color};margin-top:6px;text-transform:uppercase;letter-spacing:.05em">{palabra}</div>
      </td>
      <td valign="middle" style="padding:12px 16px">
        <div style="font-size:16px;color:#0f172a"><b>{e(f["codigo"])}</b> &nbsp;{e(f["descripcion"])}</div>
        <div style="font-size:14px;color:#334155;margin-top:4px">Cantidad: <b>{f["cantidad"]}</b> &nbsp;·&nbsp; Retirado el <b>{f["retiro"]}</b></div>
        <div style="font-size:12px;color:#64748b;margin-top:6px">{e(f["estado"])} &nbsp;·&nbsp; Garantía N° {f["garantia"]}, ítem {f["item"]}</div>
      </td>
    </tr>
  </table>
</td></tr>""")
    color_peor, fondo_peor, _ = _gravedad(peor)
    html = f"""\
<!doctype html>
<html lang="es"><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#f1f5f9">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f1f5f9" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px;font-family:Segoe UI,Arial,sans-serif;color:#1e293b">
<table role="presentation" align="center" width="100%" style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
<tr><td style="padding:20px 24px 16px;border-bottom:1px solid #e2e8f0">
  <div style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.06em;font-weight:700">Reclamo de garantías</div>
  <div style="font-size:20px;font-weight:700;margin-top:4px">{e(razon_social)}</div>
</td></tr>
<tr><td style="padding:18px 24px 6px">
  <table role="presentation" width="100%" cellspacing="0" style="background:{fondo_peor};border-radius:10px">
    <tr><td style="padding:14px 16px;font-size:15px;line-height:1.5;color:#1e293b">
      Tienen <b>{que}</b> sin devolver.
      {"Lo tienen desde hace" if n == 1 else "El más atrasado lleva"} <b style="color:{color_peor}">{_dias(peor)}</b>.
    </td></tr>
  </table>
</td></tr>
<tr><td style="padding:14px 24px 4px">
  <table role="presentation" width="100%" cellspacing="0">{"".join(tarjetas)}
  </table>
</td></tr>
<tr><td style="padding:4px 24px 20px;font-size:14px;line-height:1.5;color:#334155">
  {e(pedido)}<br><br>División Garantías
</td></tr>
</table>
<p style="max-width:640px;margin:12px auto 0;font-size:12px;color:#94a3b8;text-align:center">Los días se cuentan desde que retiraron el repuesto. Este aviso se repite cada {CADA} días mientras haya repuestos pendientes.</p>
</td></tr></table>
</body></html>
"""
    return asunto, texto, html


def correr(
    db: Session, hoy: date, *, simular=False, forzar=False, id_proveedor=None
) -> int:
    """Manda los reclamos que correspondan. Devuelve la cantidad de fallos."""
    por_proveedor: dict[int, list] = defaultdict(list)
    for p in reclamos.pendientes(db, id_proveedor):
        por_proveedor[p.IDProveedor].append(p)
    ultimos = reclamos.ultimos_enviados(db)

    fallos = 0
    for id_prov, items in por_proveedor.items():
        primero = items[0]
        base = min(i.Retiro for i in items)  # el retiro más viejo
        if not forzar and not corresponde(base, hoy, ultimos.get(id_prov)):
            continue
        destinos = destinatarios(primero.Mail)
        resumen = (
            f"{primero.RazonSocial} ({id_prov}): {len(items)} repuesto(s), "
            f"el más viejo {(hoy - base).days} días → {', '.join(destinos) or 'SIN MAIL'}"
        )
        if simular:
            print("[simular]", resumen)
            continue
        error = None
        if not destinos:
            error = "El proveedor no tiene mail cargado en Maestros"
        else:
            try:
                enviar(destinos, *armar(primero.RazonSocial, items, hoy))
            except MailError as e:
                error = str(e)
        reclamos.registrar(
            db, id_prov, destino=", ".join(destinos), repuestos=len(items), error=error
        )
        print(
            ("ERROR " if error else "ok    ")
            + resumen
            + (f" · {error}" if error else "")
        )
        fallos += bool(error)
    return fallos


def main() -> None:
    a = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    a.add_argument(
        "--simular", action="store_true", help="no manda ni registra: muestra qué haría"
    )
    a.add_argument(
        "--forzar", action="store_true", help="ignora el calendario (15, 20, 25…)"
    )
    a.add_argument("--proveedor", type=int, help="solo este IDProveedor")
    args = a.parse_args()

    engine = create_engine(DATABASE_URL_POSTGRESQL, poolclass=NullPool)
    hoy = datetime.now(ZONA_AR).date()
    with Session(engine) as db:
        fallos = correr(
            db,
            hoy,
            simular=args.simular,
            forzar=args.forzar,
            id_proveedor=args.proveedor,
        )
    sys.exit(1 if fallos else 0)


if __name__ == "__main__":
    main()
