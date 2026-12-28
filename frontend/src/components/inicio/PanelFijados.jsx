import { useCallback, useEffect, useState } from "react";
import Icono from "../controles/Icono.jsx";
import Buscador from "../controles/Buscador.jsx";
import {
  buscarRepuestos,
  desfijar,
  fijar,
  getFijados,
} from "../../api/fijados.js";
import { fmt_numero, fmt_pesos } from "../../constants.js";
import TarjetaRanking from "./TarjetaRanking.jsx";

const COLUMNAS = [
  {
    campo: "Consumo",
    titulo: "Consumo",
    ancho: "64px",
    formato: (v) => fmt_numero(v),
  },
  {
    campo: "Gasto", // última columna: de acá sale el total del encabezado
    titulo: "Gasto",
    ancho: "120px",
    destacada: true,
    formato: (v) => fmt_pesos(v),
  },
];

// Períodos en años calendario, siempre relativos al año actual
const periodosDe = (anio) => [
  { id: "previos", desde: anio - 2, hasta: anio - 1 },
  { id: "previo-actual", desde: anio - 1, hasta: anio },
  { id: "tres", desde: anio - 2, hasta: anio },
];

const textoAnios = (desde, hasta) => {
  const a = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
  return a.length > 2
    ? `${a.slice(0, -1).join(", ")} y ${a.at(-1)}`
    : a.join("–");
};

const claveRepuesto = (r) => r.IDRepuesto;
const textoRepuesto = (r) => `${r.Codigo} · ${r.Descripcion}`;

function SelectorFijados({ fijados, onAlternar }) {
  return (
    <Buscador
      boton={{
        texto: "Fijar",
        icono: <Icono nombre="mas" />,
        titulo: "Agregar o quitar repuestos",
      }}
      buscar={buscarRepuestos}
      clave={claveRepuesto}
      texto={textoRepuesto}
      inicial={fijados}
      seleccion={new Set(fijados.map(claveRepuesto))}
      onAlternar={(r, marcado) => onAlternar(r.IDRepuesto, marcado)}
      placeholder="Buscar repuesto…"
    />
  );
}

// onCargado: avisa cuando termina la primera carga (bien o con error) para que Inicio muestre el tablero
export default function PanelFijados({
  onSeleccionar,
  seleccionado,
  onCargado,
}) {
  const [anio] = useState(() => new Date().getFullYear()); // fijo mientras el panel está montado
  const periodos = periodosDe(anio);
  const [datos, setDatos] = useState([]); // una lista de filas por período
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);

  const cargar = useCallback(
    () =>
      Promise.all(periodosDe(anio).map((p) => getFijados(p.desde, p.hasta)))
        .then((r) => {
          setDatos(r);
          setError(null);
        })
        .catch((e) =>
          setError(e.message ?? "No se pudieron cargar los fijados"),
        )
        .finally(() => setCargando(false)),
    [anio],
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  // primera carga terminada (bien o con error): Inicio ya puede mostrar el tablero
  useEffect(() => {
    if (!cargando) onCargado?.();
  }, [cargando, onCargado]);

  const alternar = async (id, estaFijado) => {
    try {
      await (estaFijado ? desfijar(id) : fijar(id));
    } finally {
      await cargar();
    }
  };

  const opciones = periodos.map((p, i) => {
    const filas = datos[i] ?? [];
    return {
      id: p.id,
      etiqueta: `${p.desde}–${p.hasta}`,
      titulo: `Repuestos fijados (${textoAnios(p.desde, p.hasta)})`,
      filas,
      valor: filas.length ? undefined : "—",
      detalle: !filas.length
        ? "Usá + para fijar repuestos"
        : p.hasta === anio
          ? `Gasto total · ${anio} hasta hoy`
          : "Gasto total",
    };
  });

  return (
    <TarjetaRanking
      icono="fijados"
      opciones={opciones}
      etiquetaSelector="Período"
      columnas={COLUMNAS}
      accionesTitulo={
        <SelectorFijados fijados={datos[0] ?? []} onAlternar={alternar} />
      }
      cols={3}
      posicion={false}
      onSeleccionar={onSeleccionar}
      seleccionado={seleccionado}
      cargando={cargando}
      error={error}
    />
  );
}
