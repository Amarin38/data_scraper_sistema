/** "2026-12-18" → "18/12/2026" (sin pasar por Date: evita el corrimiento de zona horaria). */
export const fechaCorta = (iso) =>
  iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—";

export const oGuion = (v) => (v == null || v === "" ? "—" : v);
