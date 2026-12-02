import { useEffect, useMemo, useState } from "react";
import { fmt_charts } from "../../constants.js";
import Grafico from "../../components/grafico/Grafico.jsx";
import SelectorPildoras from "../../components/grafico/SelectorPildoras.jsx";
import CampoFecha from "../../components/CampoFecha.jsx";
import ListaCabeceras from "./ListaCabeceras.jsx";
import Spinner from "../../components/loading/Spinner.jsx";

const UMBRAL_DISCONTINUADO_ANIOS = 2;

const NOMBRE_CURVA = "Sigue en uso";

const VISTAS = [
  { id: "general", etiqueta: "General" },
  { id: "cabeceras", etiqueta: "Por cabecera" },
];

const discontinuado = (f) =>
  f &&
  new Date(f) <
    new Date(Date.now() - UMBRAL_DISCONTINUADO_ANIOS * 365 * 24 * 3600 * 1000);

// un solo formato numérico (1 decimal, coma) para KPIs y gráfico
const fmt_dec = new Intl.NumberFormat(fmt_charts.resolvedOptions().locale, {
  maximumFractionDigits: 1,
});
const num = (n) => fmt_dec.format(Number(n));
const pct = (v) => `${Math.round(v * 100)} %`;

// "2,9 años | 34,8 meses"; con menos de 12 meses, solo "5,9 meses"
const aniosYMeses = (a) => {
  if (a == null) return null;
  const meses = `${num(Number(a) * 12)} meses`;
  return Number(a) * 12 >= 12 ? [`${num(a)} años`, meses] : [meses];
}; // "hace 3 meses", "ayer", "hoy"
const rtf = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
const hace = (f) => {
  const dias = Math.max(0, Math.floor((Date.now() - new Date(f)) / 86400000));
  if (dias < 31) return rtf.format(-dias, "day");
  if (dias < 730) return rtf.format(-Math.floor(dias / 30.44), "month");
  return rtf.format(-Math.floor(dias / 365.25), "year");
};

export default function VistaDuracionRepuestos({
  datos,
  desde = "",
  hasta = "",
  onFechas,
}) {
  const [vista, setVista] = useState("general");
  const hayCabeceras = !!datos.cargarCabeceras;
  const modo = hayCabeceras ? vista : "general";

  // las cabeceras se piden recién al abrir la píldora
  const [cabRes, setCabRes] = useState({ id: null, datos: null, error: false });
  const cab = cabRes.id === datos.claveCab ? cabRes.datos : null;
  const errorCab = cabRes.id === datos.claveCab && cabRes.error;

  useEffect(() => {
    if (modo !== "cabeceras" || cab || errorCab) return;
    let vivo = true;
    const id = datos.claveCab;
    datos
      .cargarCabeceras()
      .then((r) => vivo && setCabRes({ id, datos: r, error: false }))
      .catch(() => vivo && setCabRes({ id, datos: null, error: true }));
    return () => {
      vivo = false;
    };
  }, [modo, cab, errorCab, datos]);

  const option = useMemo(() => {
    const cruda = datos.Curva ?? [];
    if (cruda.length < 2) return null;

    // el eje se corta donde quedan pocos casos en observación (lo calcula el backend)
    const corte = datos.Corte ?? null;
    const xFinal = corte ?? cruda[cruda.length - 1][0];
    // hasta 2 años se muestra en meses, como la tarjeta de duración
    const enMeses = xFinal <= 2;
    const k = enMeses ? 12 : 1;
    const unidad = enMeses ? "meses" : "años";

    const curva = cruda.map(([x, y]) => [x * k, y]);
    const banda = (datos.Banda ?? []).map(([x, inf, sup]) => [x * k, inf, sup]);
    const xMax = corte != null ? corte * k : undefined;
    const med = datos.Mediana != null ? Number(datos.Mediana) * k : null;
    const medVisible = med != null && (xMax == null || med <= xMax);

    const etiquetaMediana = {
      show: true,
      position: "middle",
      formatter: `Mediana: ${num(med)} ${unidad}`,
      color: "#fff",
      backgroundColor: "#d64545",
      borderRadius: 4,
      padding: [3, 8],
      fontWeight: 600,
    };

    return {
      tooltip: {
        trigger: "axis",
        confine: true,
        formatter: (ps) => {
          const p = ps.find((x) => x.seriesName === NOMBRE_CURVA);
          if (!p) return "";
          const [x, y] = p.value;
          const b = banda.findLast((v) => v[0] <= x);
          const margen = b
            ? ` (probablemente entre ${pct(b[1])} y ${pct(b[2])})`
            : "";
          const cuando = enMeses
            ? `${num(x)} meses`
            : `${num(x)} años (${num(x * 12)} meses)`;
          return `${cuando}: ${pct(y)} sigue en uso${margen}`;
        },
      },
      grid: { left: 45, right: 44, top: 30, bottom: 40 },
      xAxis: {
        type: "value",
        name: enMeses ? "Meses" : "Años",
        min: 0,
        max: xMax,
        splitLine: { show: false },
        axisLabel: { formatter: (v) => num(v), showMaxLabel: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitLine: { lineStyle: { type: "dashed", opacity: 0.6 } },
        axisLabel: { formatter: (v) => `${Math.round(v * 100)}%` },
      },
      series: [
        {
          name: "Inferior",
          type: "line",
          stack: "banda",
          step: "end",
          data: banda.map(([x, inf]) => [x, inf]),
          showSymbol: false,
          silent: true,
          lineStyle: { opacity: 0 },
        },
        {
          name: "Margen de error",
          type: "line",
          stack: "banda",
          step: "end",
          data: banda.map(([x, inf, sup]) => [x, sup - inf]),
          showSymbol: false,
          silent: true,
          lineStyle: { opacity: 0 },
          areaStyle: { color: "rgba(59, 130, 246, 0.18)" },
        },
        {
          name: NOMBRE_CURVA,
          type: "line",
          step: "end",
          showSymbol: false,
          data: curva,
          itemStyle: { color: "#3b82f6" },
          lineStyle: { width: 2.5 },
          areaStyle: {
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: "rgba(59, 130, 246, 0.28)" },
                { offset: 1, color: "rgba(59, 130, 246, 0.03)" },
              ],
            },
          },
          // la mediana: donde la curva cruza el 50 %
          markLine: medVisible
            ? {
                silent: true,
                symbol: ["none", "circle"],
                symbolSize: 7,
                label: { show: false },
                lineStyle: { color: "#d64545", type: "dashed", width: 1 },
                itemStyle: { color: "#d64545" },
                data: [
                  [{ coord: [med, 0] }, { coord: [med, 0.5] }],
                  [
                    { coord: [0, 0.5], label: etiquetaMediana },
                    { coord: [med, 0.5], label: etiquetaMediana },
                  ],
                ],
              }
            : undefined,
        },
      ],
    };
  }, [datos]);

  const disc = discontinuado(datos.UltimoCambio);
  const sinMediana = datos.Mediana == null && datos.P25 != null;
  const duracion = aniosYMeses(datos.Mediana ?? datos.P25);
  const referencia =
    cab?.Referencia != null ? aniosYMeses(cab.Referencia).join(" · ") : null;
  return (
    <>
      <div className="kpis kpis-datos">
        <div className="kpi">
          <span className="kpi-titulo">
            {sinMediana ? "Se cambia el 25 % a los" : "Duración"}
          </span>
          <span
            className={`kpi-valor${duracion?.length === 2 ? " largo" : ""}`}
          >
            {duracion ? (
              duracion.length === 2 ? (
                <>
                  {duracion[0]} <span className="kpi-sep">|</span>{" "}
                  <span className="kpi-meses">{duracion[1]}</span>
                </>
              ) : (
                duracion[0]
              )
            ) : (
              "—"
            )}
          </span>
          <span className="kpi-detalle">
            {sinMediana
              ? "Menos de la mitad se cambia: no hay duración típica"
              : datos.Mediana == null
                ? datos.Curva?.length
                  ? "Menos de un cuarto se cambia"
                  : ""
                : disc
                  ? "Ya no se usa: refleja el período en que se usó"
                  : datos.N < 30
                    ? "Pocos datos: poco confiable"
                    : "El 50 % dura más que esto"}
          </span>
        </div>

        <div className="kpi">
          <span className="kpi-titulo">Cambios</span>
          <span className="kpi-valor">{String(datos.N)}</span>
          <span className="kpi-detalle">cambios registrados</span>
        </div>

        <div className={`kpi ${disc ? "disc" : ""}`}>
          <span className="kpi-titulo">Último cambio</span>
          <span className="kpi-valor">
            {datos.UltimoCambio
              ? datos.UltimoCambio.split("-").reverse().join("/")
              : "—"}
          </span>
          <span className="kpi-detalle">
            {datos.UltimoCambio ? hace(datos.UltimoCambio) : ""}
          </span>
        </div>
      </div>

      <div className="kpis kpis-filtros">
        <CampoFecha
          titulo="Patentado desde"
          valor={desde}
          max={hasta}
          onCommit={(v) => onFechas({ desde: v, hasta })}
        />
        <CampoFecha
          titulo="Patentado hasta"
          valor={hasta}
          min={desde}
          alinear="derecha"
          onCommit={(v) => onFechas({ desde, hasta: v })}
        />
      </div>

      <div className="grafico-card">
        {hayCabeceras && (
          <div
            className="previsiones-modo"
            style={{ "--acento-tarjeta": "var(--acento)" }}
          >
            <SelectorPildoras
              opciones={VISTAS}
              valor={modo}
              onCambio={setVista}
              etiqueta="Vista del gráfico"
            />
          </div>
        )}
        <div className="previsiones-cuerpo">
          {modo === "cabeceras" ? (
            cab ? (
              <ListaCabeceras datos={cab} referencia={referencia} />
            ) : (
              <p className="vacio-grafico">
                {errorCab ? "No se pudieron cargar las cabeceras" : <Spinner />}
              </p>
            )
          ) : option ? (
            <Grafico option={option} alto="100%" />
          ) : (
            <p className="vacio-grafico">
              Sin datos suficientes para este rango
            </p>
          )}
        </div>
      </div>
    </>
  );
}
