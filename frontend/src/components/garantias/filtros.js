/** Filtro de Estado de garantías: el mismo para el revisor y para el pañol. */
export const FILTRO_ESTADO = {
    tipo: "opciones",
    campo: "pendientes",
    etiqueta: "Estado",
    porDefecto: () => "",
    lista: [
      ["", "Todas"],
      ["PENDIENTE", "Pendientes"],
      ["RESUELTA", "Resueltas"],
      ["RECHAZADA", "Rechazadas"],
      ["ANULADA", "Anuladas"],
      ["SIN_FALLA", "Sin falla"],
    ],
  };
