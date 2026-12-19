import { fmt_fecha, fmt_numero, fmt_pesos } from "../../constants.js";
import { CodigoImagen } from "../botones/BotonImagenes.jsx";

/** Columnas de la ficha de stock (Ficha Stock y Comparador de repuestos). */
export const columnasFicha = [
  {
    titulo: "Código",
    campo: "Codigo",
    claveOrden: "Codigo",
    tipo: "texto",
    alinear: "centro",
    render: (f) => (
      <CodigoImagen
        idRepuesto={f.IDRepuesto}
        codigo={f.Codigo}
        descripcion={f.Descripcion}
      />
    ),
  },
  {
    titulo: "Repuesto",
    campo: "Descripcion",
    claveOrden: "Descripcion",
    tipo: "texto",
    alinear: "izquierda",
  },
  {
    titulo: "Fecha Movimiento",
    campo: "FechaMov",
    claveOrden: "FechaMov",
    tipo: "texto",
    alinear: "centro",
    render: (f) => fmt_fecha(f.FechaMov),
  },
  {
    titulo: "Cabecera",
    campo: "Deposito",
    claveOrden: "Deposito",
    tipo: "texto",
    alinear: "centro",
  },
  {
    titulo: "Movimiento",
    campo: "TipoMov",
    claveOrden: "TipoMov",
    tipo: "texto",
    alinear: "centro",
    render: (f) => (
      <span
        className={`badge ${f.TipoMov === "Entrada" ? "ok" : f.TipoMov === "Salida" ? "mal" : "neutro"}`}
      >
        {f.TipoMov}
      </span>
    ),
  },
  {
    titulo: "Cantidad",
    campo: "Cantidad",
    claveOrden: "Cantidad",
    tipo: "numeric",
    alinear: "centro",
    render: (f) => <span>{fmt_numero(f.Cantidad, { dec: 2 })}</span>,
  },
  {
    titulo: "Precio",
    campo: "PrecioUnitario",
    claveOrden: "PrecioUnitario",
    tipo: "numeric",
    alinear: "centro",
    render: (f) =>
      f.PrecioUnitario != null
        ? fmt_pesos(f.PrecioUnitario, { dec: 2, fijo: true })
        : null,
  },
  {
    titulo: "Interno",
    campo: "Interno",
    claveOrden: "Interno",
    tipo: "numeric",
    alinear: "centro",
  },
  {
    titulo: "Tipo Usuario",
    campo: "TipoUsuario",
    claveOrden: "TipoUsuario",
    tipo: "texto",
    alinear: "centro",
  },
  {
    titulo: "Transferencia",
    campo: "DepositoTransfer",
    claveOrden: "DepositoTransfer",
    tipo: "numeric",
    alinear: "centro",
  },
];
