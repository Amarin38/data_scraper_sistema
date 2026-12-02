import { useMemo } from "react";
import Grafico from "./Grafico.jsx";
import { fmt_dinero, fmt_monto_corto } from "../../constants.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";

const VIOLETA = "#8b5cf6";
const VIOLETA_SUAVE = "rgba(139, 92, 246, 0.45)";

// barras horizontales por cabecera, mismo estilo que Índices de consumo pero en violeta
export default function GraficoGastoCabeceras({ datos, alto }) {
  const oscuro = useTemaOscuro();

  const filas = useMemo(
    () => datos.map((d) => ({ deposito: d.Deposito, gasto: Number(d.Gasto) })),
    [datos],
  );

  const option = useMemo(() => {
    const texto = oscuro ? "#e5e7eb" : "#1f2937";
    const tenue = oscuro ? "#9ca3af" : "#6b7280";
    const grilla = oscuro ? "#263349" : "#eef2f7";
    const total = filas.reduce((s, f) => s + f.gasto, 0);
    const pct = (g) => (total ? Math.round((g / total) * 100) : 0);

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: oscuro ? "#1f2937" : "#fff",
        borderColor: oscuro ? "#374151" : "#e2e8f0",
        textStyle: { color: texto, fontSize: 12 },
        formatter: ({ dataIndex }) => {
          const f = filas[dataIndex];
          return `<b>${f.deposito}</b><br>${fmt_dinero.format(f.gasto)}<br>${pct(f.gasto)} % del total`;
        },
      },
      grid: { left: 120, right: 96, top: 8, bottom: 10 },
      xAxis: {
        type: "value",
        splitNumber: 4,
        axisLabel: {
          color: tenue,
          fontSize: 11,
          formatter: (v) => fmt_monto_corto(v),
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
          barMaxWidth: 18,
          data: filas.map((f) => ({
            value: f.gasto,
            itemStyle: {
              borderRadius: [0, 3, 3, 0],
              color: {
                type: "linear",
                x: 0,
                y: 0,
                x2: 1,
                y2: 0,
                colorStops: [
                  { offset: 0, color: VIOLETA_SUAVE },
                  { offset: 1, color: VIOLETA },
                ],
              },
            },
            label: {
              show: true,
              position: "right",
              formatter: `{m|${fmt_monto_corto(f.gasto)}}  {p|${pct(f.gasto)} %}`,
              rich: {
                m: { color: VIOLETA, fontWeight: 700, fontSize: 13 },
                p: { color: tenue, fontSize: 11 },
              },
            },
          })),
        },
      ],
    };
  }, [filas, oscuro]);

  return <Grafico option={option} alto={alto} />;
}
