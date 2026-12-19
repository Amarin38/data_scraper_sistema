/**
 * Un solo campo "Repuesto" para buscar por código o por descripción.
 * Un código (115, 115.1, 115.14) va a la API como `codigo`; cualquier otro texto, como `descripcion`.
 * Se usa al pedir la tabla y al exportar (exportar.params), así los dos filtran igual.
 */
const ES_CODIGO = /^\d+(\.\d*)?$/;

export const FILTRO_BUSCAR = {
  tipo: "texto",
  campo: "buscar",
  etiqueta: "Repuesto",
  placeholder: "Código o descripción",
};

export function separarBusqueda({ buscar, ...resto }) {
  const texto = (buscar ?? "").trim();
  if (!texto) return resto;
  return ES_CODIGO.test(texto)
    ? { ...resto, codigo: texto }
    : { ...resto, descripcion: texto };
}
