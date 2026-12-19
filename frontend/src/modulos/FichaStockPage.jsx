import { useState } from "react";
import { get, getCacheado } from "../api/client.js";
import { FILTRO_BUSCAR, separarBusqueda } from "../components/grafico/busqueda.js";
import Filtros from "../components/grafico/Filtros.jsx";
import Tabla from "../components/tabla/Tabla.jsx";
import { columnasFicha } from "../components/tabla/columnasFicha.jsx";
import {
  cabeceras_ep,
  fecha_hoy,
  ficha_stock_ep,
  ficha_stock_exportar_ep,
  movimientos_ep,
} from "../constants.js";

const getFicha = (filtros) => get(ficha_stock_ep, separarBusqueda(filtros));
const getCabeceras = () => getCacheado(cabeceras_ep);
const getMovimientos = () => getCacheado(movimientos_ep);

const exportar = {
  ruta: ficha_stock_exportar_ep,
  nombre: "ficha_stock",
  params: separarBusqueda,
};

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
  FILTRO_BUSCAR,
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

  return (
    <div className="pagina">
      <Filtros config={filtros_ficha_stock} onCambio={setFiltros} />
      <div className="contenido">
        <Tabla
          datosTabla={getFicha}
          columnas={columnasFicha}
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
