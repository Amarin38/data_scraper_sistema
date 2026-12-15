import { useState } from "react";
import { get, getCacheado } from "../api/client.js";
import { CodigoImagen } from "../components/botones/BotonImagenes.jsx";
import Filtros from "../components/grafico/Filtros.jsx";
import Tabla from "../components/tabla/Tabla.jsx";
import {
  cabeceras_ep,
  fecha_hoy,
  ficha_stock_ep,
  ficha_stock_exportar_ep,
  fmt_numero,
  fmt_fecha,
  fmt_pesos,
  movimientos_ep,
} from "../constants.js";

const getFicha = (filtros) => get(ficha_stock_ep, filtros);
const getCabeceras = () => getCacheado(cabeceras_ep);
const getMovimientos = () => getCacheado(movimientos_ep);

const exportar = { ruta: ficha_stock_exportar_ep, nombre: "ficha_stock" };

const filtros_ficha_stock = [
  {
    tipo: "fecha",
    campo: "fecha_desde",
    etiqueta: "Desde",
  },
  {
    tipo: "fecha",
    campo: "fecha_hasta",
    etiqueta: "Hasta",
    porDefecto: () => fecha_hoy(),
  },
  {
    tipo: "texto",
    campo: "descripcion",
    etiqueta: "Descripción",
    placeholder: "Buscar...",
  },
  {
    tipo: "texto",
    campo: "codigo",
    etiqueta: "Código",
    placeholder: "Buscar...",
  },
  {
    tipo: "numeric",
    campo: "interno",
    etiqueta: "Interno",
    placeholder: "Buscar...",
  },
  {
    tipo: "select",
    campo: "deposito",
    etiqueta: "Cabecera",
    placeholder: "Todos",
    opciones: getCabeceras,
  },
  {
    tipo: "select",
    campo: "movimiento",
    etiqueta: "Movimientos",
    placeholder: "Todos",
    opciones: getMovimientos,
  },
];

export default function FichaStockPage() {
  const [seleccionado, setSeleccionado] = useState(null);
  const [filtros, setFiltros] = useState(null);

  const columnas_ficha = [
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

  return (
    <div className="pagina">
      <Filtros config={filtros_ficha_stock} onCambio={setFiltros} />
      <div className="contenido">
        <Tabla
          datosTabla={getFicha}
          columnas={columnas_ficha}
          filtros={filtros}
          ordenCol="FechaMov"
          pkFila="IDFichaStock"
          paginacion="cursor"
          seleccionado={seleccionado?.IDFichaStock}
          onSeleccionar={setSeleccionado}
          exportar={exportar}
        />
      </div>
    </div>
  );
}
