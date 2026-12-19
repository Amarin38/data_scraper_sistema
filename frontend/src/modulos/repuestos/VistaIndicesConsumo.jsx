import { useMemo } from "react";
import Grafico from "../../components/grafico/Grafico.jsx";
import Datos from "../../components/controles/Datos.jsx";
import { fmt_numero } from "../../constants.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";

const ROJO = "#d64545";
const VERDE = "#2e9e5b";
const GRIS = "#999";
const ROJO_SUAVE = "rgba(214, 69, 69, 0.3)";
const VERDE_SUAVE = "rgba(46, 158, 91, 0.3)";
const UMBRAL_ROJO = 1.3; // diferencia mínima para marcar (además de que no sea azar)
const UMBRAL_VERDE = 0.8;
const ALFA = 0.025; // prob. máxima de que la diferencia sea casualidad (Poisson, una cola)
const UMBRAL_POCOS_DATOS = 30; // unidades totales: debajo, el índice es poco confiable

// "posible": pasa el umbral pero con tan pocas unidades que puede ser casualidad
const CATEGORIAS = {
  alto: { texto: "Más de lo normal", fondo: ROJO },
  normal: { texto: "Normal", fondo: GRIS },
  bajo: { texto: "Menos de lo normal", fondo: VERDE },
  posible: {
    texto: "Posible, pocos datos",
    fondo: `linear-gradient(90deg, ${ROJO_SUAVE} 50%, ${VERDE_SUAVE} 50%)`,
    borde: `1.5px dashed ${GRIS}`,
  },
};

const coma = (n, dec = 2) => Number(n).toFixed(dec).replace(".", ",");
const veces = (x) => String(+x.toFixed(2)).replace(".", ",");
const log2 = (r) => Math.log2(Math.max(r, 1e-3));

// log(e^a + e^b) sin desbordar
const logSuma = (a, b) =>
  Math.max(a, b) + Math.log1p(Math.exp(-Math.abs(a - b)));

// P(X <= k) con X ~ Poisson(lambda), en escala log (exp(-lambda) desborda con lambda grande)
function poissonCdf(k, lambda) {
  if (k < 0) return 0;
  let termino = -lambda;
  let suma = termino;
  for (let i = 1; i <= k; i++) {
    termino += Math.log(lambda / i);
    suma = logSuma(suma, termino);
  }
  return Math.min(1, Math.exp(suma));
}

// alto/bajo: pasa el umbral y no se explica por azar; posible: pasa el umbral pero puede ser azar
function categoria(rel, unidades, esperado) {
  if (rel <= UMBRAL_ROJO && rel >= UMBRAL_VERDE) return "normal";
  const sentido = rel > 1 ? "alto" : "bajo";
  if (unidades == null || esperado == null) return sentido;
  const azar =
    rel > 1
      ? 1 - poissonCdf(unidades - 1, esperado)
      : poissonCdf(unidades, esperado);
  return azar < ALFA ? sentido : "posible";
}

const colorDe = (f) => (f.cat === "normal" ? GRIS : f.rel > 1 ? ROJO : VERDE);

function tooltip(f) {
  const lineas = [
    `<b>${f.deposito}</b>`,
    `×${coma(f.rel)} el índice global`,
    `Índice: ${coma(f.indice, 1)} unidades cada 100 coches por año`,
  ];
  if (f.unidades != null)
    lineas.push(
      `Unidades: ${f.unidades} (lo normal serían ≈ ${coma(f.esperado, 1)})`,
    );
  if (f.coches != null) lineas.push(`Coches: ${f.coches}`);
  if (f.cat === "posible")
    lineas.push(
      `<span style="opacity:.7">Con tan pocas unidades, la diferencia puede ser casualidad</span>`,
    );
  return lineas.join("<br>");
}

export default function VistaIndicesConsumo({ datos }) {
  const oscuro = useTemaOscuro();

  // una fila por cabecera, ordenada por relativo (desempate por índice)
  const filas = useMemo(
    () =>
      datos
        .map((d) => {
          const rel = Number(d.IndiceRelativo);
          const unidades = d.Unidades == null ? null : Number(d.Unidades);
          const esperado = unidades != null && rel > 0 ? unidades / rel : null;
          return {
            deposito: d.Deposito,
            rel,
            indice: Number(d.Indice) * 100,
            unidades,
            coches: d.Coches == null ? null : Number(d.Coches),
            esperado,
            cat: categoria(rel, unidades, esperado),
          };
        })
        .sort((a, b) => b.rel - a.rel || b.indice - a.indice),
    [datos],
  );

  const option = useMemo(() => {
    const texto = oscuro ? "#e5e7eb" : "#1f2937";
    const tenue = oscuro ? "#9ca3af" : "#6b7280";
    const eje = oscuro ? "#4b5563" : "#9ca3af";
    const grilla = oscuro ? "#263349" : "#eef2f7";

    // eje log2 en enteros (×0,5 · ×1 · ×2); 1 unidad de margen para la etiqueta
    const logs = filas.map((f) => log2(f.rel));
    const min = Math.min(-1, Math.floor(Math.min(0, ...logs) - 1));
    const max = Math.max(1, Math.ceil(Math.max(0, ...logs) + 1));

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: oscuro ? "#1f2937" : "#fff",
        borderColor: oscuro ? "#374151" : "#e2e8f0",
        textStyle: { color: texto, fontSize: 12 },
        formatter: ({ dataIndex }) => tooltip(filas[dataIndex]),
      },
      grid: { left: 120, right: 24, top: 8, bottom: 10 },
      xAxis: {
        type: "value",
        min,
        max,
        interval: 1,
        axisLabel: {
          color: tenue,
          fontSize: 11,
          formatter: (v) => `×${veces(2 ** v)}`,
        },
        splitLine: { lineStyle: { color: grilla } },
      },
      yAxis: {
        type: "category",
        inverse: true,
        data: filas.map((f) => f.deposito),
        axisLabel: { color: texto, fontSize: 13 },
        axisLine: { show: false },
        axisTick: { show: false },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 24,
          data: filas.map((f, i) => {
            const c = colorDe(f);
            const posible = f.cat === "posible";
            const arriba = logs[i] >= 0;
            const confirmada = f.cat === "alto" || f.cat === "bajo";
            return {
              value: +logs[i].toFixed(4),
              itemStyle: {
                color: posible ? (f.rel > 1 ? ROJO_SUAVE : VERDE_SUAVE) : c,
                borderColor: c,
                borderWidth: posible ? 1.5 : 0,
                borderType: "dashed",
                borderRadius: arriba ? [0, 3, 3, 0] : [3, 0, 0, 3],
              },
              label: {
                show: true,
                position: arriba ? "right" : "left",
                formatter:
                  f.unidades == null
                    ? `{r|×${coma(f.rel)}}`
                    : `{r|×${coma(f.rel)}}  {u|${f.unidades} u.}`,
                rich: {
                  r: {
                    color: confirmada ? c : tenue,
                    fontWeight: 700,
                    fontSize: 13,
                  },
                  u: { color: tenue, fontSize: 11 },
                },
              },
            };
          }),
          markLine: {
            silent: true,
            symbol: "none",
            label: { show: false },
            lineStyle: { color: eje, type: "solid", width: 1 },
            data: [{ xAxis: 0 }],
          },
        },
      ],
    };
  }, [filas, oscuro]);

  const kpis = useMemo(() => {
    const global = Number(datos[0]?.IndiceGlobal) * 100;
    const peor = filas[0];
    const mejor = filas.at(-1);
    const altos = filas.filter((f) => f.rel > UMBRAL_ROJO).length;

    return [
      {
        titulo: "Índice global",
        valor: fmt_numero(global, { dec: 1 }),
        detalle: "unidades cada 100 coches por año",
      },
      {
        titulo: "Mejor cabecera",
        valor: mejor?.deposito ?? "—",
        detalle: mejor ? `×${coma(mejor.rel)} el índice global` : null,
        tono: mejor?.cat === "bajo" ? "ok" : undefined,
      },
      {
        titulo: "Peor cabecera",
        valor: peor?.deposito ?? "—",
        detalle: peor ? `×${coma(peor.rel)} el índice global` : null,
        tono: peor?.cat === "alto" ? "mal" : undefined,
      },
      {
        titulo: "Cabeceras en rojo",
        valor: `${altos} de ${filas.length}`,
        tono: altos > 0 ? "mal" : "ok",
        detalle: "consumen más de lo normal",
      },
    ];
  }, [datos, filas]);

  const presentes = Object.entries(CATEGORIAS).filter(([k]) =>
    filas.some((f) => f.cat === k),
  );

  const totalUnidades = datos.reduce((s, d) => s + Number(d.Unidades ?? 0), 0);
  const pocosDatos =
    datos.some((d) => d.Unidades != null) && totalUnidades < UMBRAL_POCOS_DATOS;

  return (
    <div className="indices-vista">
      <Datos items={kpis} clase="indices" />
      {pocosDatos && (
        <p className="indices-aviso">
          Pocos datos: {totalUnidades}{" "}
          {totalUnidades === 1 ? "unidad" : "unidades"} en el período analizado.
          Los índices por cabecera pueden no ser representativos.
        </p>
      )}
      <div className="grafico-card indices-grafico">
        <Grafico option={option} alto="100%" />
        <div className="indices-leyenda">
          {presentes.map(([k, { texto, fondo, borde }]) => (
            <span key={k}>
              <i
                style={{
                  background: fondo,
                  border: borde,
                  boxSizing: "border-box",
                }}
              />{" "}
              {texto}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
