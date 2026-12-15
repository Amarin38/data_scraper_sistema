import { useMemo } from "react";
import { fmt_pesos } from "../../constants.js";
import { aclarar, useColoresGrafico } from "../../hooks/useColoresGrafico.js";
import Grafico from "./Grafico.jsx";

const TOP = 6; // gajos propios; el resto se agrupa en "Otras"

function agrupar(datos) {
  const filas = datos
    .map((d) => ({ nombre: d.Deposito, valor: Number(d.Gasto) }))
    .sort((a, b) => b.valor - a.valor);
  if (filas.length <= TOP + 1) return filas;
  const resto = filas.slice(TOP);
  return [
    ...filas.slice(0, TOP),
    {
      nombre: `Otras (${resto.length})`,
      valor: resto.reduce((s, f) => s + f.valor, 0),
      otras: true,
    },
  ];
}

// torta (dona) con el total al centro + leyenda con porcentaje y monto
export default function GraficoGastoTorta({ datos, alto = 190 }) {
  const c = useColoresGrafico();
  const filas = useMemo(() => agrupar(datos), [datos]);
  const total = useMemo(() => filas.reduce((s, f) => s + f.valor, 0), [filas]);
  const colores = useMemo(
    () =>
      filas.map((f, i) => (f.otras ? c.tenue : aclarar(c.acento, i * 0.11))),
    [filas, c],
  );
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);

  const option = useMemo(
    () => ({
      tooltip: {
        confine: true,
        trigger: "item",
        backgroundColor: c.fondo,
        borderColor: c.borde,
        textStyle: { color: c.texto, fontSize: 12 },
        formatter: ({ name, value, percent }) =>
          `<b>${name}</b><br>${fmt_pesos(value)} · ${Math.round(percent)} %`,
      },
      title: {
        text: fmt_pesos(total),
        subtext: "total",
        left: "center",
        top: "center",
        itemGap: 2,
        textStyle: { color: c.texto, fontSize: 15, fontWeight: 700 },
        subtextStyle: { color: c.suave, fontSize: 11 },
      },
      series: [
        {
          type: "pie",
          radius: ["58%", "88%"],
          label: { show: false },
          labelLine: { show: false },
          itemStyle: { borderColor: c.sup, borderWidth: 2, borderRadius: 3 },
          emphasis: { scaleSize: 4 },
          data: filas.map((f, i) => ({
            name: f.nombre,
            value: f.valor,
            itemStyle: { color: colores[i] },
          })),
        },
      ],
    }),
    [filas, total, colores, c],
  );

  return (
    <div className="gasto-torta">
      <div className="gasto-torta-grafico">
        <Grafico option={option} alto={alto} />
      </div>
      <ul className="gasto-torta-leyenda">
        {filas.map((f, i) => (
          <li key={f.nombre} style={{ "--punto": colores[i] }}>
            <span className="gasto-torta-nombre">{f.nombre}</span>
            <span className="gasto-torta-pct">{pct(f.valor)} %</span>
            <span className="gasto-torta-valor">{fmt_pesos(f.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
