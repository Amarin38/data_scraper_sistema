/** Categorías del catálogo, en el orden del desplegable. */
export const CATEGORIAS = [
  ["PENDIENTE", "Pendientes"],
  ["RECONOCIDA", "Reconocidas"],
  ["NO_RECONOCIDA", "No reconocidas"],
  ["ANULADA", "Anuladas"],
  ["SIN_FALLA", "Sin falla"],
];

export const FORMAS = {
  REPARACION: "Reparación",
  REPOSICION: "Reposición",
  NOTA_CREDITO: "Nota de crédito",
};

/** "GR-2 · Cortesía" (o "…" mientras no llegó el catálogo). */
export const textoCodigo = (c) => (c ? `${c.Codigo} · ${c.Descripcion}` : "…");

/** UUID v4. randomUUID solo existe en https o localhost; getRandomValues, siempre. */
export function nuevaClave() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const sinCeros = (v) =>
  /^\d+$/.test(String(v)) ? String(Number(v)) : String(v);

/** Código visible: el que manda la búsqueda, o Familia.Articulo sin ceros. */
export const codigoRepuesto = (r) =>
  r.Codigo ?? `${sinCeros(r.Familia)}.${sinCeros(r.Articulo)}`;

const aISO = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Hoy (local) como yyyy-mm-dd: para `max` de los inputs y para comparar. */
export const hoyISO = () => aISO(new Date());

export const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString("es-AR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";

export const fechaCorta = (iso) =>
  iso ? new Date(`${iso}T00:00`).toLocaleDateString("es-AR") : "";

/** Cuándo estuvo colocado: "10/7/2026" o "10/7/2026 al 11/7/2026". */
export const periodoColocado = (item) =>
  [item.FechaColocadoDesde, item.FechaColocadoHasta]
    .filter(Boolean)
    .map(fechaCorta)
    .join(" al ");

/** "2026-12-15" → "2026-12-16": el filtro "hasta" incluye el día elegido. */
export function diaSiguiente(fecha) {
  if (!fecha) return "";
  const d = new Date(`${fecha}T00:00`);
  d.setDate(d.getDate() + 1);
  return aISO(d);
}

/** Del detalle (con Items) al mapa { IDCodigo: cantidad } que manda la lista. */
export function resultadosDe(garantia) {
  const mapa = {};
  for (const item of garantia.Items) {
    const id = item.Resolucion.IDCodigo;
    mapa[id] = (mapa[id] ?? 0) + 1;
  }
  return mapa;
}

export const totalRepuestos = (resultados) =>
  Object.values(resultados).reduce((t, n) => t + n, 0);

/**
 * Estado de la garantía completa, por categoría de sus códigos:
 * algún pendiente → Pendiente; si no, alguno reconocido → Resuelta; alguno no reconocido → Rechazada;
 * alguno sin falla → Sin falla; todos anulados → Anulada. Sin catálogo todavía → vacío.
 */
export function resumen(resultados, porId) {
  const cantidad = {
    PENDIENTE: 0,
    RECONOCIDA: 0,
    NO_RECONOCIDA: 0,
    ANULADA: 0,
    SIN_FALLA: 0,
  };
  for (const [id, n] of Object.entries(resultados)) {
    const c = porId.get(Number(id));
    if (!c) return { texto: "", cat: "gris", clase: "gar-gris" };
    cantidad[c.Categoria] += n;
  }
  let texto = "Resuelta";
  let cat = "ok";
  if (cantidad.PENDIENTE) {
    texto = "Pendiente";
    cat = "pend";
  } else if (cantidad.RECONOCIDA) {
    // queda Resuelta
  } else if (cantidad.NO_RECONOCIDA) {
    texto = "Rechazada";
    cat = "mal";
  } else if (cantidad.SIN_FALLA) {
    texto = "Sin falla";
    cat = "gris";
  } else {
    texto = "Anulada";
    cat = "mal";
  }
  return { texto, cat, clase: `gar-${cat}` };
}

/** Ícono de un código: por categoría, salvo cortesía (azul) y sin falla (gris). */
export function iconoDe(c) {
  if (!c) return "pend";
  if (c.Tono === "gris") return "neutro";
  if (c.Tono === "cortesia") return "cortesia";
  if (c.Categoria === "RECONOCIDA") return "ok";
  if (c.Categoria === "NO_RECONOCIDA") return "rechazo";
  if (c.Categoria === "ANULADA") return "anulada";
  return "pend";
}

const ORDEN_ICONOS = ["ok", "cortesia", "neutro", "rechazo", "anulada", "pend"];

/** Repuestos agrupados por ícono: [{ icono, tono, cantidad, detalle }]. */
export function grupos(resultados, porId) {
  const porIcono = new Map();
  for (const [id, n] of Object.entries(resultados)) {
    const c = porId.get(Number(id));
    const icono = iconoDe(c);
    const g = porIcono.get(icono) ?? { icono, tono: c?.Tono ?? "pend", cantidad: 0, partes: [] };
    g.cantidad += n;
    g.partes.push(`${n} × ${textoCodigo(c)}`);
    porIcono.set(icono, g);
  }
  return [...porIcono.values()]
    .sort((a, b) => ORDEN_ICONOS.indexOf(a.icono) - ORDEN_ICONOS.indexOf(b.icono))
    .map(({ partes, ...g }) => ({ ...g, detalle: partes.join(", ") }));
}

/**
 * Errores de fechas de una resolución: { campo: mensaje }. Mismas reglas que el backend.
 * colocadoISO: fecha de colocación del repuesto (yyyy-mm-dd) o null.
 */
export function erroresFechas(form, colocadoISO) {
  const recepcion = form.FechaRecepcion;
  const retiro = form.FechaRetiroProveedor;
  const entrega = form.FechaEntregaProveedor;
  const hoy = hoyISO();
  const errores = {};

  for (const [campo, fecha] of [
    ["FechaRecepcion", recepcion],
    ["FechaRetiroProveedor", retiro],
    ["FechaEntregaProveedor", entrega],
  ]) {
    if (fecha && fecha > hoy) errores[campo] = "No puede ser futura";
  }
  if (recepcion && colocadoISO && recepcion < colocadoISO)
    errores.FechaRecepcion ??= "Anterior a la colocación";
  if (retiro && recepcion && retiro < recepcion)
    errores.FechaRetiroProveedor ??= "Anterior a la recepción";
  if (entrega && !retiro) errores.FechaEntregaProveedor ??= "Falta el retiro";
  if (entrega && retiro && entrega < retiro)
    errores.FechaEntregaProveedor ??= "Anterior al retiro";
  return errores;
}

const ICONO_ESTADO = {
  Pendiente: "pend",
  Resuelta: "ok",
  Rechazada: "rechazo",
  Anulada: "anulada",
  "Sin falla": "neutro",
};

/**
 * Resumen de la garantía para la cabecera: estado (texto, clase, ícono), avance
 * (resueltos / total), un tramo de color por repuesto y el detalle para el tooltip.
 */
export function estadoGarantia(resultados, porId) {
  const estado = resumen(resultados, porId);
  const total = totalRepuestos(resultados);
  let pendientes = 0;
  for (const [id, n] of Object.entries(resultados)) {
    if (porId.get(Number(id))?.Categoria === "PENDIENTE") pendientes += n;
  }
  const lista = grupos(resultados, porId);
  return {
    ...estado,
    icono: ICONO_ESTADO[estado.texto] ?? "pend",
    total,
    resueltos: total - pendientes,
    segmentos: lista.flatMap((g) => Array(g.cantidad).fill(g.tono)),
    detalle: lista.map((g) => g.detalle).join(" · "),
  };
}

/** Respuesta en palabras simples para el pañol (sin códigos internos). */
export function veredicto(c) {
  if (!c) return { titulo: "…", detalle: null };
  switch (c.Categoria) {
    case "PENDIENTE":
      return { titulo: "En revisión", detalle: "Todavía no hay respuesta" };
    case "RECONOCIDA":
      return { titulo: "Reconocida", detalle: c.Tono === "cortesia" ? "Como cortesía" : null };
    case "ANULADA":
      return { titulo: "Anulada", detalle: c.Descripcion };
    case "SIN_FALLA":
      return { titulo: "Sin falla", detalle: "Se revisó y no presenta fallas" };
    default:
      return { titulo: "No reconocida", detalle: c.Descripcion };
  }
}

/** La fecha de hace N años (local) como yyyy-mm-dd: tope de la fecha de colocación. */
export function haceAnios(n) {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return aISO(d);
}

/**
 * Estado de los mails al pañol: { estado: "ok" | "error" | "pend", titulo }.
 * conteo: { Enviados, Fallidos } de la lista; total: repuestos de la garantía.
 */
export function estadoMail(conteo, total) {
  const enviados = conteo?.Enviados ?? 0;
  const fallidos = conteo?.Fallidos ?? 0;
  if (fallidos)
    return {
      estado: "error",
      titulo: `Falló el mail de ${fallidos === 1 ? "1 repuesto" : `${fallidos} repuestos`}`,
    };
  if (total && enviados >= total)
    return { estado: "ok", titulo: total === 1 ? "Mail enviado" : `Mails enviados (${total})` };
  return {
    estado: "pend",
    titulo: enviados ? `${enviados} de ${total} mails enviados` : "Mail sin enviar",
  };
}

/** Mismo conteo que manda la lista, pero desde el detalle (se actualiza al mandar). */
export function mailsDe(garantia) {
  let Enviados = 0;
  let Fallidos = 0;
  for (const item of garantia.Items) {
    const r = item.Resolucion;
    if (r.MailError) Fallidos += 1;
    else if (r.MailEnviado) Enviados += 1;
  }
  return { Enviados, Fallidos };
}

/** Estado del mail de un repuesto. */
export function estadoMailItem(resolucion) {
  if (resolucion.MailError)
    return { estado: "error", titulo: `Falló el mail: ${resolucion.MailError}` };
  if (resolucion.MailEnviado)
    return { estado: "ok", titulo: `Mail enviado ${fechaHora(resolucion.MailEnviado)}` };
  return { estado: "pend", titulo: "Mail sin enviar" };
}
