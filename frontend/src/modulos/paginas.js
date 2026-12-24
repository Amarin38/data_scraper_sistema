import {
  admin_ep,
  cargar_garantia_ep,
  comparador_ep,
  ficha_stock_ep,
  garantias_ep,
  inicio_ep,
  maestros_ep,
  parque_movil_ep,
  repuestos_ep,
} from "../constants.js";

/**
 * import() de cada página por ruta. Lo usan App.jsx (lazy) y la barra de navegación
 * (precarga al pasar el mouse): una página nueva se agrega solo acá.
 */
export const PAGINAS = {
  [inicio_ep]: () => import("./InicioPage.jsx"),
  [repuestos_ep]: () => import("./repuestos/RepuestosPage.jsx"),
  [ficha_stock_ep]: () => import("./FichaStockPage.jsx"),
  [parque_movil_ep]: () => import("./ParqueMovilPage.jsx"),
  [cargar_garantia_ep]: () => import("./garantias/CargarGarantiaPage.jsx"),
  [garantias_ep]: () => import("./garantias/GarantiasPage.jsx"),
  [maestros_ep]: () => import("./maestros/MaestrosPage.jsx"),
  [comparador_ep]: () => import("./comparador/ComparadorPage.jsx"),
  [admin_ep]: () => import("./admin/AdminPage.jsx"),
};

const norm = (s) => `/${String(s).replace(/^\/+/, "")}`;
const porRuta = Object.fromEntries(
  Object.entries(PAGINAS).map(([ruta, cargar]) => [norm(ruta), cargar]),
);

/** Baja el código de la página sin montarla; repetir el import() no vuelve a pedir nada. */
export function precargarPagina(ruta) {
  porRuta[norm(ruta)]?.().catch(() => {}); // si falla, el lazy lo reintenta al entrar
}
