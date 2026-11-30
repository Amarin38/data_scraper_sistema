import { createElement, lazy, Suspense } from "react";
import { get } from "../../api/client.js";
import { indices_ep, previsiones_ep, duraciones_ep } from "../../constants.js";

// Cada vista (con ECharts y el calendario) es un chunk aparte: no se baja al abrir Inicio o Repuestos,
// sino al abrir el panel. Suspense propio: si no, la carga sube al de Layout y blanquea la página.
const cargarIndices = () => import("./VistaIndicesConsumo.jsx");
const cargarPrevisiones = () => import("./VistaPrevisiones.jsx");
const cargarDuracion = () => import("./VistaDuracionRepuestos.jsx");

function diferida(cargar) {
  const Vista = lazy(cargar);
  return function VistaDiferida(props) {
    return createElement(
      Suspense,
      { fallback: null },
      createElement(Vista, props),
    );
  };
}

// precarga en segundo plano cuando el navegador queda libre: el clic en una fila ya lo encuentra bajado
const enReposo = window.requestIdleCallback ?? ((f) => setTimeout(f, 1500));
enReposo(() => {
  cargarIndices();
  cargarPrevisiones();
  cargarDuracion();
});

const getIndice = (id) => get(`${indices_ep}/${id}`);
const getPrevision = async (id, { desde, hasta } = {}) => {
  const params = { consumo_desde: desde, consumo_hasta: hasta };
  const [serie, cobertura] = await Promise.all([
    get(`${previsiones_ep}/${id}`, params),
    get(`${previsiones_ep}/${id}/cobertura`, params),
  ]);
  serie.cobertura = cobertura;
  return serie;
};
const getDuracion = (id, { desde, hasta } = {}) =>
  get(`${duraciones_ep}/${id}`, {
    patentado_desde: desde,
    patentado_hasta: hasta,
  });

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// día 1 del mes, hace n meses
const haceMeses = (n) => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return iso(d);
};

export const vistas = {
  "Índices de Consumo": { get: getIndice, Vista: diferida(cargarIndices) },
  Previsiones: {
    get: getPrevision,
    Vista: diferida(cargarPrevisiones),
    fechas0: () => ({ desde: haceMeses(24), hasta: "" }),
  },
  "Duracion Repuestos": {
    get: getDuracion,
    Vista: diferida(cargarDuracion),
  },
};
