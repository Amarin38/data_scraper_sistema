import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { get } from "../../api/client.js";
import {
  comparador_resumen_ep,
  duracion_cabeceras_ep,
  estacionalidad_ep,
  fmt_fecha,
  fmt_numero,
  indices_ep,
  reincidentes_ep,
} from "../../constants.js";
import { useColoresGrafico } from "../../hooks/useColoresGrafico.js";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import Datos from "../controles/Datos.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import Pestanas from "../controles/Pestanas.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import Grafico from "../grafico/Grafico.jsx";
import GrillaEstacionalidad from "../../modulos/repuestos/GrillaEstacionalidad.jsx";
import SelectorRepuestos from "./SelectorRepuestos.jsx";
import { useMovil } from "../../hooks/paginasVisibles.js";
import { useCargaPorRepuesto } from "./useCargaPorRepuesto.js";

const MAX = 4;
const MODOS = [
  ["consumo", "Consumo y previsión"],
  ["stock", "Stock proyectado"],
  ["estacional", "Estacionalidad"],
  ["duracion", "Duración"],
  ["cabeceras", "Duración por cabecera"],
  ["indices", "Índices"],
  ["reincidentes", "Coches reincidentes"],
];
const TITULOS = {
  consumo: "Consumo mensual (línea punteada = previsión)",
  stock: "Stock proyectado: stock actual menos la previsión acumulada",
  estacional: "Estacionalidad: consumo típico de cada mes (×1 = mes normal)",
  duracion: "Duración: % de repuestos que siguen sin cambiarse",
  cabeceras: "Duración por cabecera: % que dura más que la mediana global",
  indices: "Índice relativo por cabecera (×1 = índice global)",
  reincidentes: "Coches reincidentes: los 10 coches con más cambios de cada repuesto",
};
const VACIO = {
  duracion: "Ninguno de los repuestos elegidos tiene duraciones suficientes.",
};
const MESES = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
];

// mismo período de consumo por defecto que Previsiones en la vista de un repuesto
const AHORA = new Date();
const PARAMS_EST = {
  consumo_desde: `${AHORA.getFullYear() - (AHORA.getMonth() < 6 ? 3 : 2)}-01-01`,
};
const SIN_PARAMS = {};

// la selección vive en la URL (?ids=12,45): se puede compartir y sobrevive a recargar
const leerIds = (texto) =>
  [
    ...new Set(
      texto
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0 && n < 1e9),
    ),
  ].slice(0, MAX);

const num = (v, dec = 1) => (v == null ? null : fmt_numero(Number(v), { dec }));
const coma = (n, dec = 2) => Number(n).toFixed(dec).replace(".", ",");
const veces = (x) => String(+x.toFixed(2)).replace(".", ",");
const log2 = (r) => Math.log2(Math.max(r, 1e-3));

function seAgota(c) {
  if (c.Stock == null) return null;
  if (Number(c.Stock) <= 0) return "Ya sin stock";
  if (c.Agotamiento) return fmt_fecha(c.Agotamiento);
  return c.MesesCubiertos > 0 ? "No se agota" : null;
}

const duracion = (anios) => {
  if (anios == null) return null;
  return anios >= 1
    ? `${fmt_numero(anios, { dec: 1 })} años`
    : `${Math.round(anios * 12)} meses`;
};

function datosTarjeta(r) {
  const minmax =
    r.Minimo != null && r.Maximo != null
      ? `${num(r.Minimo, 0)}–${num(r.Maximo, 0)}`
      : null;
  return [
    { titulo: "Stock", valor: num(r.Stock) },
    { titulo: "Se agota", valor: seAgota(r.Cobertura) },
    { titulo: "Mín – Máx", valor: minmax },
    { titulo: "Reponer", valor: Number(r.Reponer) > 0 ? num(r.Reponer) : null },
    { titulo: "Previsto 3 m", valor: num(r.Previsto3) },
    { titulo: "Previsto 12 m", valor: num(r.Previsto12) },
    { titulo: "Duración mediana", valor: duracion(r.Duracion.Mediana) },
    { titulo: "Índice global", valor: num(r.IndiceGlobal, 2) },
  ].map((i) => ({ ...i, valor: i.valor ?? "—" }));
}

// valor de una curva de Kaplan-Meier (escalón "end") en x; null fuera de su rango
const valorEnX = (curva, x) => {
  if (!curva.length || x > curva[curva.length - 1][0]) return null;
  let y = null;
  for (const [px, py] of curva) {
    if (px > x) break;
    y = py;
  }
  return y;
};

// ---- piezas comunes de los gráficos --------------------------------------

const GRILLA = { top: 14, left: 44, right: 14, bottom: 78 };
const GRILLA_BARRAS = { top: 14, left: 110, right: 24, bottom: 78 };

const leyenda = (nombres, c) => ({
  bottom: 14,
  left: "center",
  itemGap: 18,
  itemWidth: 16,
  itemHeight: 10,
  textStyle: { color: c.texto, fontSize: 12 },
  backgroundColor: c.fondo,
  borderColor: c.borde,
  borderWidth: 1,
  borderRadius: 10,
  padding: [6, 14],
  data: nombres.map((name) => ({ name, icon: "roundRect" })),
});

const ejeY = (c) => ({
  axisLabel: { color: c.suave },
  splitLine: { lineStyle: { color: c.grilla } },
});

const lineaGuia = (c, data) => ({
  silent: true,
  symbol: "none",
  label: { show: false },
  lineStyle: { color: c.tenue, type: "dashed", width: 1 },
  data,
});

const punto = (color) =>
  `<span style="display:inline-block;width:10px;height:10px;margin-right:4px;border-radius:50%;background:${color}"></span>`;

// cada constructor devuelve { option, sinDatos: [códigos sin datos para ese gráfico] }

function opcionConsumo(datos, tinta, c) {
  const meses = [
    ...new Set(datos.flatMap((r) => r.Serie.map((f) => f.Mes))),
  ].sort();
  const ultimos = {}; // último mes con consumo de cada repuesto
  const series = datos.flatMap((r) => {
    const porMes = (tipo) => {
      const m = new Map(
        r.Serie.filter((f) => f.Tipo === tipo).map((f) => [
          f.Mes,
          Number(f.Cantidad),
        ]),
      );
      return meses.map((x) => m.get(x) ?? null);
    };
    const consumo = porMes("Consumo");
    const prev = porMes("Prevision");
    let iUlt = -1;
    consumo.forEach((v, i) => {
      if (v != null) iUlt = i;
    });
    ultimos[r.Codigo] = meses[iUlt];
    // la previsión arranca en el último mes con consumo, para que la línea no quede cortada
    const prevLinea = prev.map((v, i) =>
      i === iUlt && v == null ? consumo[i] : v,
    );
    const color = tinta(r);
    return [
      {
        id: `${r.IDRepuesto}-c`,
        name: r.Codigo,
        type: "line",
        data: consumo,
        symbolSize: 5,
        itemStyle: { color },
        lineStyle: { width: 2 },
      },
      {
        id: `${r.IDRepuesto}-p`,
        name: r.Codigo,
        type: "line",
        data: prevLinea,
        symbol: "none",
        itemStyle: { color },
        lineStyle: { width: 2, type: "dashed" },
      },
    ];
  });

  return {
    sinDatos: [],
    option: {
      legend: leyenda(
        datos.map((r) => r.Codigo),
        c,
      ),
      grid: GRILLA,
      tooltip: {
        trigger: "axis",
        confine: true,
        formatter: (ps) => {
          const filas = ps.filter(
            (p) =>
              typeof p.value === "number" &&
              !(
                p.seriesId.endsWith("-p") &&
                p.axisValue === ultimos[p.seriesName]
              ),
          );
          if (!filas.length) return "";
          return [
            ps[0].axisValueLabel,
            ...filas.map(
              (p) =>
                `${p.marker} ${p.seriesName}${p.seriesId.endsWith("-p") ? " (previsión)" : ""}: <b>${fmt_numero(p.value, { dec: 1 })}</b>`,
            ),
          ].join("<br>");
        },
      },
      xAxis: { type: "category", data: meses, axisLabel: { color: c.suave } },
      yAxis: {
        type: "value",
        min: 0,
        ...ejeY(c),
        axisLabel: {
          color: c.suave,
          formatter: (v) => fmt_numero(v, { dec: 1 }),
        },
      },
      series,
    },
  };
}

// stock de hoy menos la previsión acumulada, mes a mes (cruzar el 0 = sin stock)
function opcionStock(datos, tinta, c) {
  const prevDe = (r) => r.Serie.filter((f) => f.Tipo === "Prevision");
  const con = datos.filter(
    (r) => r.Cobertura?.Stock != null && prevDe(r).length,
  );
  const sinDatos = datos.filter((r) => !con.includes(r)).map((r) => r.Codigo);
  if (!con.length) return { option: null, sinDatos };

  const meses = [
    ...new Set(con.flatMap((r) => prevDe(r).map((f) => f.Mes))),
  ].sort();
  const series = con.map((r, i) => {
    const prev = new Map(prevDe(r).map((f) => [f.Mes, Number(f.Cantidad)]));
    let nivel = Number(r.Cobertura.Stock);
    const data = meses.map((m) => {
      if (!prev.has(m)) return null;
      nivel -= prev.get(m);
      return +nivel.toFixed(2);
    });
    return {
      name: r.Codigo,
      type: "line",
      data,
      symbolSize: 5,
      itemStyle: { color: tinta(r) },
      lineStyle: { width: 2 },
      markLine: i === 0 ? lineaGuia(c, [{ yAxis: 0 }]) : undefined,
    };
  });

  return {
    sinDatos,
    option: {
      legend: leyenda(
        con.map((r) => r.Codigo),
        c,
      ),
      grid: GRILLA,
      tooltip: {
        trigger: "axis",
        confine: true,
        valueFormatter: (v) => (v == null ? "—" : fmt_numero(v, { dec: 1 })),
      },
      xAxis: { type: "category", data: meses, axisLabel: { color: c.suave } },
      yAxis: {
        type: "value",
        ...ejeY(c),
        axisLabel: {
          color: c.suave,
          formatter: (v) => fmt_numero(v, { dec: 1 }),
        },
      },
      series,
    },
  };
}


// curva de Kaplan-Meier de cada repuesto (fracción que sigue sin cambiarse)
function opcionDuracion(datos, tinta, c) {
  const con = datos.filter((r) => r.Duracion.Curva.length);
  const sinDatos = datos.filter((r) => !con.includes(r)).map((r) => r.Codigo);
  if (!con.length) return { option: null, sinDatos };

  const series = con.map((r, i) => ({
    name: r.Codigo,
    type: "line",
    step: "end",
    symbol: "none",
    data: r.Duracion.Curva,
    itemStyle: { color: tinta(r) },
    lineStyle: { width: 2 },
    markLine: i === 0 ? lineaGuia(c, [{ yAxis: 0.5 }]) : undefined,
  }));

  return {
    sinDatos,
    option: {
      legend: leyenda(
        con.map((r) => r.Codigo),
        c,
      ),
      grid: GRILLA,
      tooltip: {
        trigger: "axis",
        confine: true,
        formatter: (ps) => {
          const x = Number(ps[0].axisValue ?? ps[0].value[0]);
          const filas = series.map((s) => {
            const y = valorEnX(s.data, x);
            return `${punto(s.itemStyle.color)} ${s.name}: <b>${y == null ? "—" : `${Math.round(y * 100)} %`}</b>`;
          });
          return [
            `A los ${fmt_numero(x, { dec: 1 })} años (% que sigue sin cambiarse)`,
            ...filas,
          ].join("<br>");
        },
      },
      xAxis: {
        type: "value",
        name: "Años",
        nameLocation: "end",
        nameTextStyle: { color: c.suave },
        axisLabel: {
          color: c.suave,
          formatter: (v) => fmt_numero(v, { dec: 1 }),
        },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        ...ejeY(c),
        axisLabel: {
          color: c.suave,
          formatter: (v) => `${Math.round(v * 100)} %`,
        },
      },
      series,
    },
  };
}

// barras horizontales agrupadas: una fila por cabecera, una barra por repuesto
function opcionBarras({ con, nombres, valor, extremos, tinta, c, formatter, eje }) {
  const series = con.map(({ r }, i) => ({
    name: r.Codigo,
    type: "bar",
    barMaxWidth: 14,
    itemStyle: { color: tinta(r), borderRadius: 2 },
    data: nombres.map((n) => valor(con[i], n)),
    markLine: i === 0 ? lineaGuia(c, [{ xAxis: eje.guia }]) : undefined,
  }));
  return {
    legend: leyenda(
      con.map(({ r }) => r.Codigo),
      c,
    ),
    grid: GRILLA_BARRAS,
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      confine: true,
      formatter,
    },
    xAxis: {
      type: "value",
      min: extremos.min,
      max: extremos.max,
      interval: eje.intervalo,
      axisLabel: { color: c.suave, formatter: eje.rotulo },
      splitLine: { lineStyle: { color: c.grilla } },
    },
    yAxis: {
      type: "category",
      inverse: true,
      data: nombres,
      axisLabel: { color: c.texto, fontSize: 12 },
      axisLine: { show: false },
      axisTick: { show: false },
    },
    series,
  };
}

function opcionCabeceras(datos, cab, tinta, c) {
  const filas = datos.map((r) => ({
    r,
    lista: cab.de(r.IDRepuesto)?.Cabeceras ?? [],
  }));
  const con = filas.filter((f) => f.lista.length);
  const sinDatos = filas.filter((f) => !f.lista.length).map((f) => f.r.Codigo);
  if (!con.length) return { option: null, sinDatos };

  const de = (f, n) => f.lista.find((x) => x.Cabecera === n);
  const nombres = [...new Set(con.flatMap((f) => f.lista.map((x) => x.Cabecera)))];
  const mejor = (n) => Math.max(...con.map((f) => de(f, n)?.Supera ?? 0));
  nombres.sort((a, b) => mejor(b) - mejor(a));

  return {
    sinDatos,
    option: opcionBarras({
      con,
      nombres,
      tinta,
      c,
      extremos: { min: 0, max: 100 },
      eje: { guia: 50, intervalo: 25, rotulo: (v) => `${v} %` },
      valor: (f, n) => {
        const x = de(f, n);
        return x ? { value: +(x.Supera * 100).toFixed(1), cambios: x.Cambios } : null;
      },
      formatter: (ps) =>
        [
          ps[0].axisValueLabel,
          ...ps
            .filter((p) => p.data)
            .map(
              (p) =>
                `${p.marker} ${p.seriesName}: <b>${Math.round(p.data.value)} %</b> (${p.data.cambios} cambios)`,
            ),
        ].join("<br>"),
    }),
  };
}

function opcionIndices(datos, ind, tinta, c) {
  const filas = datos.map((r) => ({ r, lista: ind.de(r.IDRepuesto) ?? [] }));
  const con = filas.filter((f) => f.lista.length);
  const sinDatos = filas.filter((f) => !f.lista.length).map((f) => f.r.Codigo);
  if (!con.length) return { option: null, sinDatos };

  const de = (f, n) => f.lista.find((x) => x.Deposito === n);
  const nombres = [...new Set(con.flatMap((f) => f.lista.map((x) => x.Deposito)))];
  const mejor = (n) =>
    Math.max(...con.map((f) => Number(de(f, n)?.IndiceRelativo ?? 0)));
  nombres.sort((a, b) => mejor(b) - mejor(a));

  // eje log2 en enteros (×0,5 · ×1 · ×2)
  const logs = con.flatMap((f) =>
    f.lista.map((x) => log2(Number(x.IndiceRelativo))),
  );
  const min = Math.min(-1, Math.floor(Math.min(0, ...logs) - 1));
  const max = Math.max(1, Math.ceil(Math.max(0, ...logs) + 1));

  return {
    sinDatos,
    option: opcionBarras({
      con,
      nombres,
      tinta,
      c,
      extremos: { min, max },
      eje: { guia: 0, intervalo: 1, rotulo: (v) => `×${veces(2 ** v)}` },
      valor: (f, n) => {
        const x = de(f, n);
        if (!x) return null;
        const rel = Number(x.IndiceRelativo);
        return {
          value: +log2(rel).toFixed(4),
          rel,
          unidades: x.Unidades,
        };
      },
      formatter: (ps) =>
        [
          ps[0].axisValueLabel,
          ...ps
            .filter((p) => p.data)
            .map(
              (p) =>
                `${p.marker} ${p.seriesName}: <b>×${coma(p.data.rel)}</b> (${p.data.unidades} u.)`,
            ),
        ].join("<br>"),
    }),
  };
}

const TOP_COCHES = 10;

// un panel por repuesto (los coches de cada uno son distintos): ranking de coches por cambios
function opcionReincidentes(datos, rei, tinta, c) {
  const filas = datos.map((r) => {
    const d = rei.de(r.IDRepuesto);
    const lista = Array.isArray(d) ? d : (d?.Coches ?? []);
    return {
      r,
      lista: [...lista]
        .sort((a, b) => b.Fallas - a.Fallas || b.PorAnio - a.PorAnio)
        .slice(0, TOP_COCHES),
    };
  });
  const con = filas.filter((f) => f.lista.length);
  const sinDatos = filas.filter((f) => !f.lista.length).map((f) => f.r.Codigo);
  if (!con.length) return { option: null, sinDatos };

  const ancho = 100 / con.length;
  return {
    sinDatos,
    option: {
      title: con.map(({ r }, i) => ({
        text: r.Codigo,
        left: `${i * ancho + ancho / 2}%`,
        top: 2,
        textAlign: "center",
        textStyle: { color: tinta(r), fontSize: 13, fontWeight: 700 },
      })),
      grid: con.map((_, i) => ({
        top: 32,
        bottom: 24,
        left: `${i * ancho + 1}%`,
        width: `${ancho - 4}%`,
        containLabel: true,
      })),
      tooltip: {
        trigger: "item",
        confine: true,
        formatter: (p) =>
          `${p.marker} <b>${p.name}</b><br>${p.value} ${p.value === 1 ? "cambio" : "cambios"} en ${coma(p.data.anios, 1)} años (${coma(p.data.porAnio)} por año)`,
      },
      xAxis: con.map((_, i) => ({
        type: "value",
        gridIndex: i,
        min: 0,
        minInterval: 1,
        axisLabel: { color: c.suave },
        splitLine: { lineStyle: { color: c.grilla } },
      })),
      yAxis: con.map(({ lista }, i) => ({
        type: "category",
        gridIndex: i,
        inverse: true,
        data: lista.map((x) => x.Dominio),
        axisLabel: { color: c.texto, fontSize: 12 },
        axisLine: { show: false },
        axisTick: { show: false },
      })),
      series: con.map(({ r, lista }, i) => ({
        type: "bar",
        xAxisIndex: i,
        yAxisIndex: i,
        barMaxWidth: 16,
        itemStyle: { color: tinta(r), borderRadius: 2 },
        label: { show: true, position: "right", color: c.suave, fontSize: 11 },
        data: lista.map((x) => ({
          value: Number(x.Fallas),
          anios: Number(x.Anios),
          porAnio: Number(x.PorAnio),
        })),
      })),
    },
  };
}

export default function VistaResumen() {
  const [params, setParams] = useSearchParams();
  const clave = params.get("ids") ?? "";
  const ids = useMemo(() => leerIds(clave), [clave]);
  const colores = useColoresGrafico();
  // pantalla chica o baja: selector de gráficos aparte y estacionalidad de a un repuesto
  const chico = useMovil("(max-width: 1100px), (max-height: 820px)");

  const [cache, setCache] = useState({}); // IDRepuesto → resumen; solo se piden los que faltan
  const [fallo, setFallo] = useState(null); // { clave, texto }
  const [modo, setModo] = useState("consumo");
  const [estSel, setEstSel] = useState(null);
  const estId = ids.includes(estSel) ? estSel : ids[0];

  const faltan = ids.filter((id) => !cache[id]).join(",");
  const error = fallo?.clave === faltan ? fallo.texto : null;
  const cargando = faltan !== "" && !error;

  useEffect(() => {
    if (!faltan || error) return;
    let vivo = true;
    get(comparador_resumen_ep, { ids: faltan })
      .then((lista) => {
        if (vivo)
          setCache((c) => ({
            ...c,
            ...Object.fromEntries(lista.map((r) => [r.IDRepuesto, r])),
          }));
      })
      .catch((e) => {
        if (vivo) setFallo({ clave: faltan, texto: e.message });
      });
    return () => {
      vivo = false;
    };
  }, [faltan, error]);

  const datos = useMemo(
    () => ids.map((id) => cache[id]).filter(Boolean),
    [ids, cache],
  );

  // estas tres estadísticas se piden por repuesto recién al abrir su pestaña
  const est = useCargaPorRepuesto(
    modo === "estacional",
    estacionalidad_ep,
    ids,
    PARAMS_EST,
  );
  const cab = useCargaPorRepuesto(
    modo === "cabeceras",
    duracion_cabeceras_ep,
    ids,
    SIN_PARAMS,
  );
  const ind = useCargaPorRepuesto(
    modo === "indices",
    indices_ep,
    ids,
    SIN_PARAMS,
  );
  const rei = useCargaPorRepuesto(
    modo === "reincidentes",
    reincidentes_ep,
    ids,
    SIN_PARAMS,
  );
  const cargandoExtra =
    (modo === "estacional" && est.cargando) ||
    (modo === "cabeceras" && cab.cargando) ||
    (modo === "indices" && ind.cargando) ||
    (modo === "reincidentes" && rei.cargando);

  const ponerIds = (nuevos) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (nuevos.length) n.set("ids", nuevos.join(","));
        else n.delete("ids");
        return n;
      },
      { replace: true },
    );

  function agregar(rep) {
    if (ids.includes(rep.IDRepuesto) || ids.length >= MAX) return;
    ponerIds([...ids, rep.IDRepuesto]);
  }
  const quitar = (id) => ponerIds(ids.filter((x) => x !== id));

  const color = (id) => `var(--serie-${ids.indexOf(id) + 1})`;
  const { option, sinDatos } = useMemo(() => {
    if (!datos.length) return { option: null, sinDatos: [] };
    const tinta = (r) => colores[`serie${ids.indexOf(r.IDRepuesto) + 1}`];
    switch (modo) {
      case "stock":
        return opcionStock(datos, tinta, colores);
      case "estacional":
        return { option: null, sinDatos: [] }; // se dibuja con la grilla
      case "duracion":
        return opcionDuracion(datos, tinta, colores);
      case "cabeceras":
        return opcionCabeceras(datos, cab, tinta, colores);
      case "indices":
        return opcionIndices(datos, ind, tinta, colores);
      case "reincidentes":
        return opcionReincidentes(datos, rei, tinta, colores);
      default:
        return opcionConsumo(datos, tinta, colores);
    }
  }, [datos, ids, modo, colores, est, cab, ind, rei]);

  const selectorModos = (
    <Pestanas
      chico
      opciones={MODOS}
      valor={modo}
      onCambio={setModo}
      etiqueta="Gráfico"
    />
  );

  const detalleVacio =
    modo === "estacional"
      ? datos
          .map(
            (r) =>
              `${r.Codigo}: ${est.error(r.IDRepuesto) ?? est.de(r.IDRepuesto)?.Patron ?? "sin respuesta"}`,
          )
          .join(" · ")
      : null;

  return (
    <div className="comparador-col">
      <SelectorRepuestos cantidad={ids.length} max={MAX} onAgregar={agregar} />

      {ids.length === 0 && (
        <Mensaje tipo="vacio">
          Elegí de 1 a {MAX} repuestos para compararlos.
        </Mensaje>
      )}
      {error && <Mensaje tipo="error">{error}</Mensaje>}
      {cargando && datos.length === 0 && <Mensaje tipo="cargando" />}

      {datos.length > 0 && (
        <>
          <div
            className={`comparador-grilla${cargando ? " comparador-ocupado" : ""}`}
            style={{ "--n": datos.length, "--n2": Math.min(datos.length, 2) }}
          >
            {datos.map((r) => (
              <Tarjeta
                key={r.IDRepuesto}
                titulo={
                  <span
                    className="comparador-titulo"
                    title={`${r.Codigo} · ${r.Descripcion}`}
                  >
                    <i
                      className="comparador-punto"
                      style={{ "--serie": color(r.IDRepuesto) }}
                    />
                    <span className="comparador-nombre">
                      <b>{r.Codigo}</b> · {r.Descripcion}
                    </span>
                  </span>
                }
                estado={
                  <>
                    {r.Critico && <Badge tono="mal">Crítico</Badge>}
                    {r.SinUso && <Badge>No se usa</Badge>}
                  </>
                }
                acciones={
                  <Boton
                    chico
                    variante="sutil"
                    icono={<Icono nombre="cerrar" />}
                    onClick={() => quitar(r.IDRepuesto)}
                    aria-label={`Quitar ${r.Codigo} de la comparación`}
                    title="Quitar de la comparación"
                  />
                }
              >
                <Datos chico items={datosTarjeta(r)} />
              </Tarjeta>
            ))}
          </div>

          {chico && <div className="comparador-modos">{selectorModos}</div>}
          <Tarjeta
            clase="comparador-grafico"
            titulo={TITULOS[modo]}
            estado={
              !cargandoExtra &&
              option && (
                <>
                  {sinDatos.length > 0 && (
                    <Badge
                      tono="aviso"
                      titulo="No tienen datos para este gráfico"
                    >
                      Sin datos: {sinDatos.join(", ")}
                    </Badge>
                  )}
                </>
              )
            }
            acciones={chico ? undefined : selectorModos}
          >
            {cargandoExtra ? (
              <Mensaje tipo="cargando" />
            ) : modo === "estacional" ? (
              <div className="comparador-grafico-ajuste">
                {chico ? (
                  <div className="comparador-estacional unica">
                    <div className="comparador-estacional-barra">
                      <Pestanas
                        chico
                        opciones={datos.map((r) => [r.IDRepuesto, r.Codigo])}
                        valor={estId}
                        onCambio={setEstSel}
                        etiqueta="Repuesto"
                      />
                      {est.de(estId)?.Patron === "pocos_datos" && (
                        <Badge
                          tono="aviso"
                          titulo="Menos de 2 años completos: no se calcula el patrón típico"
                        >
                          Pocos años
                        </Badge>
                      )}
                    </div>
                    <div className="comparador-estacional-cuerpo">
                      {est.de(estId) ? (
                        <GrillaEstacionalidad datos={est.de(estId)} />
                      ) : (
                        <Mensaje>Sin datos</Mensaje>
                      )}
                    </div>
                  </div>
                ) : (
                  <div
                    className="comparador-estacional"
                    style={{ "--cols": Math.min(datos.length, 2) }}
                  >
                    {datos.map((r) => {
                      const e = est.de(r.IDRepuesto);
                      return (
                        <section
                          key={r.IDRepuesto}
                          className="comparador-estacional-celda"
                        >
                          <header className="comparador-estacional-cab">
                            <i
                              className="comparador-punto"
                              style={{ "--serie": color(r.IDRepuesto) }}
                            />
                            <b>{r.Codigo}</b>
                            {e?.Patron === "pocos_datos" && (
                              <Badge
                                tono="aviso"
                                titulo="Menos de 2 años completos: no se calcula el patrón típico"
                              >
                                Pocos años
                              </Badge>
                            )}
                          </header>
                          <div className="comparador-estacional-cuerpo">
                            {e ? (
                              <GrillaEstacionalidad datos={e} />
                            ) : (
                              <Mensaje>Sin datos</Mensaje>
                            )}
                          </div>
                        </section>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : option ? (
              <div className="comparador-grafico-ajuste">
                <Grafico option={option} alto="100%" />
              </div>
            ) : (
              <Mensaje>
                {VACIO[modo] ??
                  "Ninguno de los repuestos elegidos tiene datos para este gráfico."}
                {detalleVacio && (
                  <>
                    <br />
                    {detalleVacio}
                  </>
                )}
              </Mensaje>
            )}
          </Tarjeta>
        </>
      )}
    </div>
  );
}
