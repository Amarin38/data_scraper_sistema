const ETIQUETAS = {
  lista: "Lista",
  torta: "Gráfico de torta",
  barras: "Gráfico de barras",
};

export const opcionesVista = (ids) =>
  ids.map((id) => ({ id, etiqueta: ETIQUETAS[id] ?? id }));
