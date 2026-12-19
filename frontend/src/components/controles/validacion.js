/** Reglas de validación de los controles genéricos. validar(valor, reglas) → texto del error o null. */

const MAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PREFIJOS_CUIT = new Set(["20", "23", "24", "25", "26", "27", "30", "33", "34"]);
const PESOS_CUIT = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

function errorCuit(texto) {
  const d = texto.replace(/\D/g, "");
  if (d.length !== 11) return "El CUIT tiene 11 dígitos";
  if (!PREFIJOS_CUIT.has(d.slice(0, 2))) return "Prefijo de CUIT inválido";
  const resto = 11 - (PESOS_CUIT.reduce((s, p, i) => s + p * Number(d[i]), 0) % 11);
  const verificador = resto === 11 ? 0 : resto;
  if (verificador === 10) return "CUIT inválido";
  if (verificador !== Number(d[10]))
    return `Dígito verificador incorrecto: debería ser ${verificador}`;
  return null;
}

// códigos de área de 3 dígitos; el 11 tiene 2 y el resto, 4
const AREAS_3 = new Set(
  "220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 299 336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388".split(
    " ",
  ),
);
const partirNumero = (n) => `${n.slice(0, -4)}-${n.slice(-4)}`;

/**
 * Teléfono argentino: "1136971380" → "+54 11 3697-1380"; "5491136971380" → "+54 9 11 3697-1380".
 * Acepta 0, 54 o 549 adelante. null si no es un número completo
 * (con local: true, uno sin código de área de 6 a 8 dígitos sale "4567-8901").
 */
export function formatearTelefono(texto, { local = false } = {}) {
  let d = String(texto ?? "").replace(/\D/g, "");
  if (d.startsWith("54")) d = d.slice(2);
  else if (d.startsWith("0")) d = d.slice(1);
  const movil = d.length === 11 && d.startsWith("9");
  if (movil) d = d.slice(1);
  if (d.length === 10) {
    const area = d.startsWith("11") ? 2 : AREAS_3.has(d.slice(0, 3)) ? 3 : 4;
    return `+54 ${movil ? "9 " : ""}${d.slice(0, area)} ${partirNumero(d.slice(area))}`;
  }
  if (local && d.length >= 6 && d.length <= 8) return partirNumero(d);
  return null;
}

/**
 * Mientras se escribe: solo dígitos y un "+" al principio. Con el número completo se da formato;
 * con 8 dígitos sin prefijo (el número que varía) se completa con el área 11.
 */
function mascaraTelefono(texto) {
  const conMas = texto.trimStart().startsWith("+");
  const d = texto.replace(/\D/g, "");
  const local = !conMas && d.length === 8 && /^[2-9]/.test(d) ? formatearTelefono(`11${d}`) : null;
  return formatearTelefono(d) ?? local ?? (conMas ? `+${d}` : d);
}

/** Máscaras: dan forma al texto mientras se escribe (mascara="cuit" o una función). */
export const MASCARAS = {
  mayusculas: (t) => t.toUpperCase(),
  telefono: (t) => mascaraTelefono(t),
  // 20123456786 → 20-12345678-6
  cuit: (t) => {
    const d = t.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 10) return `${d.slice(0, 2)}-${d.slice(2)}`;
    return `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}`;
  },
};

export const FORMATOS = {
  mail: (t) => (MAIL.test(t) ? null : "Mail inválido"),
  telefono: (t) =>
    formatearTelefono(t) === t ? null : "Teléfono incompleto (ej. +54 11 1234-5678)",
  cuit: errorCuit,
};

/**
 * reglas: { requerido, minLargo, maxLargo, min, max, formato: "mail" | "cuit" | "telefono" | fn, validar: fn }
 * Un campo vacío solo falla si es requerido.
 */
export function validar(valor, reglas = {}) {
  const t = String(valor ?? "").trim();
  if (t === "") return reglas.requerido ? "Obligatorio" : null;
  if (reglas.minLargo && t.length < reglas.minLargo)
    return `Mínimo ${reglas.minLargo} caracteres`;
  if (reglas.maxLargo && t.length > reglas.maxLargo)
    return `Máximo ${reglas.maxLargo} caracteres`;
  if (reglas.min != null || reglas.max != null) {
    const n = Number(t);
    if (Number.isNaN(n)) return "Tiene que ser un número";
    if (reglas.min != null && n < reglas.min)
      return `Mínimo ${reglas.min.toLocaleString("es-AR")}`;
    if (reglas.max != null && n > reglas.max)
      return `Máximo ${reglas.max.toLocaleString("es-AR")}`;
  }
  if (reglas.formato) {
    const f =
      typeof reglas.formato === "function" ? reglas.formato : FORMATOS[reglas.formato];
    const error = f?.(t);
    if (error) return error;
  }
  return reglas.validar?.(t) ?? null;
}
