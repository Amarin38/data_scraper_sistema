/* eslint-disable react-refresh/only-export-components -- exporta componentes y la config de paneles (PANELES) */
import { lazy, Suspense, useState } from "react";
import Pestanas from "../components/controles/Pestanas.jsx";
import SelectorVista from "../components/controles/SelectorVista.jsx";
import ListaCompacta from "../components/inicio/ListaCompacta.jsx";
import ListaGastoCabeceras from "../components/inicio/ListaGastoCabeceras.jsx";
import PanelFijados from "../components/inicio/PanelFijados.jsx";
import TarjetaMicro from "../components/inicio/TarjetaMicro.jsx";
import TarjetaRanking from "../components/inicio/TarjetaRanking.jsx";
import { fmt_numero, fmt_pesos } from "../constants.js";

/*
 * Catálogo de paneles de Inicio. Para sumar uno nuevo: agregar una entrada acá.
 *  - fuente: "rapidos" si usa /datos_rapidos (se pide una sola vez si hay al menos uno visible);
 *            null si el panel trae sus propios datos (solo se piden si está visible, porque solo se monta entonces).
 *  - Componente recibe { datos, cargando, error, onSeleccionar, seleccionado, onFijadosCargados }.
 *  - vista: datos de la miniatura que se muestra al agregar (ver components/grafico/Miniatura.jsx).
 *
 * Identidad: cada tarjeta se distingue por su ícono (components/inicio/IconoPanel.jsx), no por color.
 * Color: canto neutro + acento global de variables.css.
 * Solo "Críticos sin stock" usa rojo, y solo cuando hay críticos (significado, no decoración).
 * Números: fmt_numero / fmt_pesos (constants.js) abrevian desde 100 mil.
 */

const GraficoGastoTorta = lazy(
  () => import("../components/grafico/GraficoGastoTorta.jsx"),
);

const GraficoImportar = lazy(
  () => import("../components/grafico/GraficoImportar.jsx"),
);

// cada alternativa gráfica = una entrada; la lista siempre está
const VISTAS_IMPORTAR = {
  barras: {
    Componente: GraficoImportar,
    alto: (filas) => 30 + Math.min(filas, 9) * 46,
  },
};

const HORIZONTES = [3, 6, 12];
const PERIODOS_CAB = [
  { id: 1, etiqueta: "Último mes", titulo: "Gasto por cabecera (último mes)" },
  {
    id: 12,
    etiqueta: "12 meses",
    titulo: "Gasto por cabecera (últimos 12 meses)",
  },
  {
    id: 24,
    etiqueta: "24 meses",
    titulo: "Gasto por cabecera (últimos 24 meses)",
  },
];

const VISTAS_CAB = [
  { id: "lista", etiqueta: "Lista" },
  { id: "torta", etiqueta: "Gráfico de torta" },
];

const num = (v) => fmt_numero(v);
const pesos = (v) => fmt_pesos(v);

function PanelImportar({
  datos,
  cargando,
  error,
  onSeleccionar,
  seleccionado,
  vista,
  onVista,
}) {
  const opciones = HORIZONTES.map((n) => {
    const filas = (n === 3 ? datos?.importar : datos?.[`importar_${n}`]) ?? [];
    return {
      id: n,
      etiqueta: `${n} meses`,
      titulo: `Próximos a importar (previsión ${n} meses)`,
      filas,
      valor: filas.length,
    };
  });
  return (
    <TarjetaRanking
      icono="importar"
      opciones={opciones}
      vistas={VISTAS_IMPORTAR}
      vista={vista}
      onVista={onVista}
      etiquetaSelector="Horizonte de previsión"
      columnas={[
        { campo: "Prevision", titulo: "Previsto", formato: num },
        { campo: "Stock", titulo: "Stock", formato: num },
        {
          campo: "Faltante",
          titulo: "Importar",
          destacada: true,
          formatoTitulo: num,
          formatoLista: (v) => num(Math.ceil(Number(v))),
        },
      ]}
      detalle="repuestos con faltante según previsión"
      posicion={false}
      onSeleccionar={onSeleccionar}
      seleccionado={seleccionado}
      cargando={cargando}
      error={error}
    />
  );
}

function PanelGasto({ datos, cargando, error, onSeleccionar, seleccionado }) {
  const opciones = [
    {
      id: "gasto",
      etiqueta: "Mayor gasto",
      titulo: "Artículos de mayor gasto (último mes)",
      filas: datos?.mayor_gasto ?? [],
      columnas: [{ campo: "Gasto", formato: pesos }],
      textoSuma: "Suma del top 10",
    },
    {
      id: "consumo",
      etiqueta: "Mayor consumo",
      titulo: "Artículos de mayor consumo (último mes)",
      filas: datos?.mayor_stock ?? [],
      columnas: [{ campo: "Cantidad", formato: num }],
      textoSuma: "Unidades del top 10",
    },
  ];
  return (
    <TarjetaRanking
      icono="gasto"
      opciones={opciones}
      etiquetaSelector="Ranking del último mes"
      onSeleccionar={onSeleccionar}
      seleccionado={seleccionado}
      cargando={cargando}
      error={error}
      posicion={false}
    />
  );
}

function PanelGastoCabeceras({
  datos,
  cargando,
  error,
  vista: guardada,
  onVista,
}) {
  const [sel, setSel] = useState(12);
  const vista = VISTAS_CAB.some((v) => v.id === guardada) ? guardada : "lista";
  const periodo = PERIODOS_CAB.find((p) => p.id === sel);
  const filas = datos?.[`gasto_cab_${sel}`] ?? [];
  const total = filas.reduce((s, f) => s + Number(f.Gasto), 0);

  return (
    <TarjetaMicro
      icono="cabeceras"
      titulo={periodo.titulo}
      alto={vista === "torta" ? 200 : undefined}
      cols={2}
      valor={pesos(total)}
      detalle={`Gasto de las cabeceras · ${filas.length}`}
      accionesTitulo={
        <SelectorVista opciones={VISTAS_CAB} valor={vista} onCambio={onVista} />
      }
      acciones={
        <Pestanas
          chico
          opciones={PERIODOS_CAB}
          valor={sel}
          onCambio={setSel}
          etiqueta="Período del gasto"
        />
      }
      cargando={cargando}
      error={error}
      vacio={!cargando && filas.length === 0}
    >
      {vista === "torta" ? (
        <Suspense fallback={null}>
          <GraficoGastoTorta datos={filas} />
        </Suspense>
      ) : (
        <ListaGastoCabeceras key={sel} datos={filas} />
      )}
    </TarjetaMicro>
  );
}

function PanelCriticos({
  datos,
  cargando,
  error,
  onSeleccionar,
  seleccionado,
}) {
  const crit = datos?.crit_sin_exist ?? [];
  return (
    <TarjetaMicro
      icono="criticos"
      titulo="Críticos sin stock"
      acento={crit.length > 0 ? "var(--rojo)" : undefined}
      valor={crit.length}
      detalle="repuestos críticos con existencia 0"
      tono={crit.length > 0 ? "mal" : "ok"}
      cargando={cargando}
      error={error}
    >
      <ListaCompacta
        filas={crit}
        max={5}
        onSeleccionar={onSeleccionar}
        seleccionado={seleccionado}
        vacioTexto="Ningún crítico sin stock"
      />
    </TarjetaMicro>
  );
}

function PanelFijadosInicio({
  onSeleccionar,
  seleccionado,
  onFijadosCargados,
}) {
  return (
    <PanelFijados
      onSeleccionar={onSeleccionar}
      seleccionado={seleccionado}
      onCargado={onFijadosCargados}
    />
  );
}

export const PANELES = [
  {
    id: "fijados",
    titulo: "Repuestos fijados",
    descripcion: "Consumo y gasto de los repuestos que elegís",
    fuente: null,
    Componente: PanelFijadosInicio,
    vista: {
      titulo: "Repuestos fijados",
      valor: "$ 166 M",
      color: "var(--acento)",
      pildoras: 3,
      filas: [100, 62, 30, 6],
    },
  },
  {
    id: "importar",
    titulo: "Próximos a importar",
    descripcion: "Faltantes según la previsión a 3, 6 y 12 meses",
    fuente: "rapidos",
    Componente: PanelImportar,
    vista: {
      titulo: "Próximos a importar",
      valor: "14",
      color: "var(--acento)",
      pildoras: 3,
      filas: [100, 66, 40, 22, 10],
    },
  },
  {
    id: "criticos",
    titulo: "Críticos sin stock",
    descripcion: "Repuestos críticos con existencia 0",
    fuente: "rapidos",
    Componente: PanelCriticos,
    vista: {
      titulo: "Críticos sin stock",
      valor: "1",
      color: "var(--acento)",
      filas: [0, 0],
      sinBarra: true,
    },
  },
  {
    id: "gasto",
    titulo: "Mayor gasto y consumo",
    descripcion: "Top 10 del último mes",
    fuente: "rapidos",
    Componente: PanelGasto,
    vista: {
      titulo: "Artículos de mayor gasto",
      valor: "$ 1,4 MM",
      color: "var(--acento)",
      pildoras: 2,
      filas: [100, 55, 42, 25, 14],
    },
  },
  {
    id: "gasto_cabeceras",
    titulo: "Gasto por cabecera",
    descripcion: "Pesos gastados por cada cabecera: último mes, 12 y 24 meses",
    fuente: "rapidos",
    Componente: PanelGastoCabeceras,
    vista: {
      titulo: "Gasto por cabecera",
      valor: "$ 18 M",
      color: "var(--acento)",
      pildoras: 3,
      filas: [100, 78, 60, 44, 30, 18],
    },
  },
];

export const PANELES_POR_ID = Object.fromEntries(PANELES.map((p) => [p.id, p]));
export const POR_DEFECTO = PANELES.map((p) => p.id);
