"""Mail al pañol con UN repuesto de la garantía: primero la respuesta (grande y con color),
después qué repuesto es y lo que cargó. Lo mismo que ve en "Mis garantías", sin
proveedores ni fechas de la resolución, que el pañol no ve."""

from html import escape

from shared.core.enums import CategoriaResolucionEnum as C
from shared.repositories.garantias.comun import ZONA_AR

# tono del código → (color del texto, fondo, borde)
_COLORES = {
    "ok": ("#15803d", "#dcfce7", "#86efac"),
    "cortesia": ("#1d4ed8", "#dbeafe", "#93c5fd"),
    "mal": ("#b91c1c", "#fee2e2", "#fca5a5"),
    "pend": ("#b45309", "#fef3c7", "#fcd34d"),
    "gris": ("#475569", "#f1f5f9", "#cbd5e1"),
}
_SIMBOLO = {"ok": "✓", "cortesia": "✓", "mal": "✕", "pend": "⏳", "gris": "–"}


# qué tiene que hacer el pañol, según la resolución (textos de Garantías, tal cual)
_INSTRUCCION = {
    C.RECONOCIDA: "HACER RETORNO DE GARANTÍA Y DESPACHAR AL U33.",
    C.NO_RECONOCIDA: "HACER RETORNO DE GARANTÍA Y DESPACHAR NUEVAMENTE AL COCHE.",
    C.SIN_FALLA: "HACER RETORNO A GARANTÍA, DESPACHAR AL U33 Y AVISAR AL PERSONAL DE TÉCNICA QUE CORRESPONDA.",
    C.ANULADA: "VOLVER A CARGAR LA GARANTÍA DE FORMA CORRECTA.",
}


def _sin_ceros(v) -> str:
    s = str(v or "").strip()
    return str(int(s)) if s.isdigit() else s


def _periodo(desde, hasta) -> str | None:
    """'10/07/2026' o '10/07/2026 al 11/07/2026'."""
    return " al ".join(f.strftime("%d/%m/%Y") for f in (desde, hasta) if f) or None


def _minuscula(texto: str) -> str:
    """'No procede' → 'no procede' (va después de dos puntos)."""
    return texto[:1].lower() + texto[1:]


def _respuesta(codigo) -> tuple[str, str]:
    """(título, explicación) en palabras simples, como veredicto() de formato.js."""
    if codigo.Categoria == C.PENDIENTE:
        return "En revisión", "Todavía no hay respuesta para este repuesto. Te vamos a avisar cuando la haya."
    if codigo.Categoria == C.RECONOCIDA:
        if codigo.Tono == "cortesia":
            return "Reconocida", "La garantía se reconoció como cortesía."
        return "Reconocida", "La garantía de este repuesto fue reconocida."
    if codigo.Categoria == C.ANULADA:
        return "Anulada", f"La carga de este repuesto se anuló: {_minuscula(codigo.Descripcion)}."
    if codigo.Categoria == C.SIN_FALLA:
        return "Sin falla", "Se revisó el repuesto y no presenta fallas."
    return "No reconocida", f"La garantía no fue reconocida: {_minuscula(codigo.Descripcion)}."


def armar(garantia, item, codigo) -> tuple[str, str, str]:
    """(asunto, texto plano, html)."""
    rep = item.repuesto
    cod_rep = f"{_sin_ceros(rep.Familia)}.{_sin_ceros(rep.Articulo)}"
    descripcion = (rep.Descripcion or "").strip()
    cabecera = getattr(garantia.Cabecera, "value", garantia.Cabecera) or "—"
    ingreso = garantia.FechaIngreso.astimezone(ZONA_AR).strftime("%d/%m/%Y %H:%M")
    titulo, explicacion = _respuesta(codigo)
    motivo = (item.resolucion.Motivo or "").strip()
    tono = codigo.Tono if codigo.Tono in _COLORES else "gris"
    instruccion = _INSTRUCCION.get(codigo.Categoria)
    color, fondo, borde = _COLORES[tono]

    datos = [
        ("Cantidad", item.Cantidad),
        ("Interno", item.Interno),
        ("Línea", item.Linea),
        ("Colocado", _periodo(item.FechaColocadoDesde, item.FechaColocadoHasta)),
    ]
    datos = [(t, v) for t, v in datos if v not in (None, "")]

    corta = descripcion if len(descripcion) <= 40 else descripcion[:39].rstrip() + "…"
    asunto = f"{titulo}: {cod_rep} {corta} · Garantía N° {garantia.IDGarantia}"

    lineas = [
        f"{titulo.upper()}",
        explicacion,
    ]
    if motivo:
        lineas += ["", f"Motivo: {motivo}"]
    lineas += [
        "",
        f"Repuesto: {cod_rep} {descripcion}".rstrip(),
        " · ".join(f"{t}: {v}" for t, v in datos),
        f"Falla informada: {item.Detalle or '—'}",
        "",
        f"Garantía N° {garantia.IDGarantia} · ítem {item.IDGarantiaItem} · {cabecera}",
        f"Ingresó el {ingreso}" + (f" · Legajo {garantia.Legajo}" if garantia.Legajo else ""),
        "",
        *([f"QUÉ HACER: {instruccion}", ""] if instruccion else []),
        "Ante cualquier duda, respondé este mail.",
        "División Garantías · Megabus",
    ]
    texto = "\n".join(lineas) + "\n"

    e = escape
    fichas = "".join(
        f'<td style="padding:0 8px 0 0"><table role="presentation" cellspacing="0" '
        f'style="border:1px solid #e2e8f0;border-radius:8px"><tr><td style="padding:8px 12px">'
        f'<div style="font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em">{e(t)}</div>'
        f'<div style="font-size:16px;font-weight:700;color:#0f172a;margin-top:2px">{e(str(v))}</div>'
        f"</td></tr></table></td>"
        for t, v in datos
    )
    bloque_motivo = (
        f'<div style="margin-top:12px;padding-top:12px;border-top:1px solid {borde}">'
        f'<div style="font-size:11px;font-weight:700;color:{color};text-transform:uppercase;letter-spacing:.05em">Motivo</div>'
        f'<div style="font-size:15px;color:#1e293b;margin-top:4px;white-space:pre-wrap">{e(motivo)}</div></div>'
        if motivo
        else ""
    )
    bloque_instruccion = (
        '<tr><td style="padding:0 24px 20px">'
        '<table role="presentation" width="100%" cellspacing="0" style="background:#0f172a;border-radius:10px">'
        '<tr><td style="padding:14px 18px">'
        '<div style="font-size:11px;font-weight:700;color:#cbd5e1;text-transform:uppercase;letter-spacing:.05em">Qué tenés que hacer</div>'
        f'<div style="font-size:16px;font-weight:700;line-height:1.4;color:#ffffff;margin-top:4px">{e(instruccion)}</div>'
        "</td></tr></table></td></tr>"
        if instruccion
        else ""
    )
    legajo = f" &nbsp;·&nbsp; Legajo {e(garantia.Legajo)}" if garantia.Legajo else ""

    html = f"""\
<!doctype html>
<html lang="es"><head><meta charset="utf-8"></head><body style="margin:0;padding:0;background:#f1f5f9">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f1f5f9" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px;font-family:Segoe UI,Arial,sans-serif;color:#1e293b">
<table role="presentation" align="center" width="100%" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px">
<tr><td style="padding:18px 24px 14px;border-bottom:1px solid #e2e8f0">
  <div style="font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.06em;font-weight:700">Respuesta de garantía · {e(cabecera)}</div>
  <div style="font-size:13px;color:#64748b;margin-top:4px">Garantía N° <b style="color:#334155">{garantia.IDGarantia}</b> &nbsp;·&nbsp; Ítem <b style="color:#334155">{item.IDGarantiaItem}</b> &nbsp;·&nbsp; Ingresó el {e(ingreso)}{legajo}</div>
</td></tr>

<tr><td style="padding:20px 24px 8px">
  <table role="presentation" width="100%" cellspacing="0" style="background:{fondo};border:1px solid {borde};border-radius:10px">
    <tr><td style="padding:16px 18px">
      <div style="font-size:26px;font-weight:800;line-height:1.1;color:{color}">{_SIMBOLO[tono]} {e(titulo)}</div>
      <div style="font-size:15px;color:#1e293b;margin-top:6px">{e(explicacion)}</div>
      {bloque_motivo}
    </td></tr>
  </table>
</td></tr>

<tr><td style="padding:16px 24px 6px">
  <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em">Repuesto</div>
  <div style="font-size:18px;color:#0f172a;margin-top:4px"><b>{e(cod_rep)}</b> &nbsp;{e(descripcion)}</div>
</td></tr>
<tr><td style="padding:8px 24px 4px">
  <table role="presentation" cellspacing="0"><tr>{fichas}</tr></table>
</td></tr>
<tr><td style="padding:12px 24px 20px">
  <div style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.05em">Falla informada</div>
  <div style="font-size:14px;color:#334155;margin-top:4px;white-space:pre-wrap">{e(item.Detalle or "—")}</div>
</td></tr>

{bloque_instruccion}
<tr><td style="padding:14px 24px 18px;border-top:1px solid #e2e8f0;font-size:13px;color:#475569">
  Ante cualquier duda, respondé este mail.<br>División Garantías · Megabus
</td></tr>
</table>
</td></tr></table>
</body></html>
"""
    return asunto, texto, html
