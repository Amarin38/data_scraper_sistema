import { useEffect, useMemo, useState } from "react";
import { getCacheado } from "../../api/client.js";
import { diaSiguiente } from "../../components/garantias/formato.js";
import { FILTRO_ESTADO } from "../../components/garantias/filtros.js";
import ListaGarantias from "../../components/garantias/ListaGarantias.jsx";
import { FILTRO_BUSCAR } from "../../components/grafico/busqueda.js";
import Filtros from "../../components/grafico/Filtros.jsx";
import { garantias_cabeceras_ep } from "../../constants.js";

const ESPERA = 300; // Filtros avisa en cada tecla: se pide recién cuando se deja de escribir

// orden: fechas → texto libre → desplegables
const filtrosConfig = [
  {
    tipo: "opciones",
    campo: "fecha",
    etiqueta: "Fecha de",
    porDefecto: () => "ingreso",
    lista: [
      ["ingreso", "Ingreso"],
      ["recepcion", "Recepción"],
      ["retiro", "Retiro proveedor"],
      ["entrega", "Entrega proveedor"],
    ],
  },
  { tipo: "fecha", campo: "desde", etiqueta: "Desde", menorOIgualQue: "hasta" },
  { tipo: "fecha", campo: "hasta", etiqueta: "Hasta", mayorOIgualQue: "desde" },

  {
    tipo: "texto",
    campo: "id",
    etiqueta: "N° garantía",
    placeholder: "Buscar…",
    clase: "gar-filtro-num",
  },
  {
    tipo: "texto",
    campo: "item",
    etiqueta: "N° ítem",
    placeholder: "Buscar…",
    clase: "gar-filtro-num",
  },
  {
    tipo: "texto",
    campo: "id_viejo",
    etiqueta: "ID viejo",
    placeholder: "Buscar…",
    clase: "gar-filtro-num",
  },
  {
    tipo: "texto",
    campo: "interno",
    etiqueta: "Interno",
    placeholder: "Buscar…",
    clase: "gar-filtro-num",
  },
  {
    tipo: "texto",
    campo: "linea",
    etiqueta: "Línea",
    placeholder: "Buscar…",
    clase: "gar-filtro-num",
  },
  {
    tipo: "texto",
    campo: "proveedor",
    etiqueta: "Proveedor",
    placeholder: "Nombre o código",
    clase: "gar-filtro-proveedor",
  },
  { ...FILTRO_BUSCAR, campo: "repuesto", clase: "gar-filtro-repuesto" },
  {
    tipo: "texto",
    campo: "falla",
    etiqueta: "Falla",
    placeholder: "Buscar…",
    clase: "gar-filtro-falla",
  },

  {
    tipo: "select",
    campo: "cabecera",
    etiqueta: "Cabecera",
    placeholder: "Todas",
    opciones: () => getCacheado(garantias_cabeceras_ep),
  },
  FILTRO_ESTADO,
];

// campos que se escriben: esos esperan ESPERA; desplegables, fechas y estado van al instante
const TEXTOS = new Set(["id_viejo", "repuesto", "id", "interno", "linea", "item", "falla", "proveedor"]);

const numero = (v) => (/^\d+$/.test(v.trim()) ? v.trim() : ""); // si no es número, el filtro no va

export default function GarantiasPage() {
  const [valores, setValores] = useState(null);
  const [estables, setEstables] = useState(null);

  useEffect(() => {
    if (!valores || valores === estables) return;
    // primera carga o cambio de un desplegable/fecha: al instante; tipeo: espera
    const tipeo =
      estables !== null &&
      Object.keys(valores).some((k) => TEXTOS.has(k) && valores[k] !== estables[k]);
    const t = setTimeout(() => setEstables(valores), tipeo ? ESPERA : 0);
    return () => clearTimeout(t);
  }, [valores, estables]);

  // a la API: "hasta" incluye el día elegido (la API lo toma exclusivo); textos sin espacios de más
  const filtros = useMemo(
    () =>
      estables && {
        ...estables,
        id: numero(estables.id),
        interno: numero(estables.interno),
        linea: numero(estables.linea),
        item: numero(estables.item),
        id_viejo: numero(estables.id_viejo),
        repuesto: estables.repuesto.trim(),
        falla: estables.falla.trim(),
        proveedor: estables.proveedor.trim(),
        hasta: diaSiguiente(estables.hasta),
      },
    [estables],
  );

  return (
    <div className="pagina">
      <Filtros config={filtrosConfig} onCambio={setValores} />
      <ListaGarantias filtros={filtros} editable />
    </div>
  );
}
