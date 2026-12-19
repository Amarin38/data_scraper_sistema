import {
  cargar_garantia_ep,
  comparador_ep,
  ficha_stock_ep,
  garantias_ep,
  inicio_ep,
  maestros_ep,
  parque_movil_ep,
  repuestos_ep,
} from "../constants.js";

// orden de la barra lateral; `id` = sección del backend (Admin → Permisos)
export const SECCIONES = [
  {
    id: "inicio",
    to: inicio_ep,
    label: "Inicio",
    corto: "Inicio",
    icono: "inicio",
  },
  {
    id: "repuestos",
    to: repuestos_ep,
    label: "Repuestos",
    corto: "Repuestos",
    icono: "repuestos",
  },
  {
    id: "ficha_stock",
    to: ficha_stock_ep,
    label: "Ficha Stock",
    corto: "Stock",
    icono: "ficha",
  },
  {
    id: "parque_movil",
    to: parque_movil_ep,
    label: "Parque Movil",
    corto: "Parque",
    icono: "parque",
  },
  {
    id: "comparador",
    to: comparador_ep,
    label: "Comparador",
    corto: "Comparar",
    icono: "comparador",
  },
  {
    id: "garantias_carga",
    to: cargar_garantia_ep,
    label: "Cargar garantía",
    corto: "Cargar",
    icono: "garantiaCarga",
  },
  {
    id: "garantias_revision",
    to: garantias_ep,
    label: "Garantías",
    corto: "Garantías",
    icono: "garantiaRevision",
  },
  {
    id: "maestros",
    to: maestros_ep,
    label: "Maestros",
    corto: "Maestros",
    icono: "maestros",
  },
];

export const puedeVer = (usuario, id) => !!usuario?.secciones?.includes(id);

/** Primera sección habilitada: a dónde entra el usuario. null si no tiene ninguna. */
export const rutaInicial = (usuario) =>
  SECCIONES.find((s) => puedeVer(usuario, s.id))?.to ?? null;
