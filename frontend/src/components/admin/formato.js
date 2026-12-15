import { fmt_numero } from "../../constants.js";

export const numero = (n) =>
  n == null ? "—" : fmt_numero(n, { corto: false });

export function tam(b) {
  if (b == null) return "—";
  if (b >= 1024 ** 3) return `${fmt_numero(b / 1024 ** 3, { dec: 1 })} GB`;
  if (b >= 1024 ** 2) return `${fmt_numero(b / 1024 ** 2, { dec: 1 })} MB`;
  return `${fmt_numero(b / 1024, { dec: 1 })} KB`;
}

// "2026-12-10" → 10/12/2026 · con hora → fecha y hora locales
export function fecha(v) {
  if (!v) return "—";
  if (v.length === 10) {
    const [a, m, d] = v.split("-");
    return `${d}/${m}/${a}`;
  }
  return new Date(v).toLocaleString("es-AR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function duracion(seg) {
  if (seg == null) return "—";
  if (seg < 60) return `${seg} s`;
  if (seg < 3600) return `${Math.floor(seg / 60)} min ${seg % 60} s`;
  return `${Math.floor(seg / 3600)} h ${Math.floor((seg % 3600) / 60)} min`;
}
