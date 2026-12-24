import { BarChart, LineChart, PieChart } from "echarts/charts";
import {
  GridComponent,
  LegendComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TitleComponent,
  TooltipComponent,
} from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import ReactEChartsCore from "echarts-for-react/lib/core";
import { useEffect, useRef } from "react";
import { useColoresGrafico } from "../../hooks/useColoresGrafico.js";

echarts.use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  TitleComponent,
  TooltipComponent,
  LegendComponent,
  MarkAreaComponent,
  CanvasRenderer,
  MarkLineComponent,
]);

const ReactECharts = ReactEChartsCore.default ?? ReactEChartsCore;

const animacionRapida = {
  animationDuration: 300,
  animationEasing: "cubicOut",
  animationDurationUpdate: 150,
  animationEasingUpdate: "cubicOut",
};

export default function Grafico({ option, alto }) {
  const ref = useRef(null);
  const c = useColoresGrafico(); // se relee al cambiar tema o acento: el gráfico se redibuja

  // Redimensionado propio (reemplaza al autoResize de echarts-for-react): como máximo
  // un resize por frame y con la medida que ya tomó el ResizeObserver, así ECharts no
  // vuelve a leer el DOM (sin reflow forzado). El gráfico sigue estirándose junto con
  // la barra lateral igual que antes.
  // Ojo: echarts-for-react crea una instancia temporal, la destruye y crea la definitiva;
  // por eso se observa el div contenedor (estable) y la instancia se busca en cada frame.
  useEffect(() => {
    const comp = ref.current;
    const nodo = comp?.ele ?? comp?.getEchartsInstance()?.getDom();
    if (!nodo) return;
    let cuadro = 0;
    let medida = null;

    const observador = new ResizeObserver(([entrada]) => {
      const caja = entrada.contentBoxSize?.[0];
      medida = caja
        ? { width: caja.inlineSize, height: caja.blockSize }
        : { width: entrada.contentRect.width, height: entrada.contentRect.height };
      if (cuadro) return; // ya hay un resize pedido para este frame
      cuadro = requestAnimationFrame(() => {
        cuadro = 0;
        const chart = echarts.getInstanceByDom(nodo); // la vigente; no crea ninguna
        const { width, height } = medida;
        if (!chart || chart.isDisposed() || !width || !height) return; // oculto o sin crear
        if (width === chart.getWidth() && height === chart.getHeight()) return;
        chart.resize({ width, height });
      });
    });

    observador.observe(nodo);
    return () => {
      observador.disconnect();
      cancelAnimationFrame(cuadro);
    };
  }, []);

  return (
    <ReactECharts
      ref={ref}
      echarts={echarts}
      option={{
        ...animacionRapida,
        ...option,
        // hover (tooltip) siempre con los colores del tema actual; lo que defina el gráfico gana
        ...(option?.tooltip && {
          tooltip: {
            backgroundColor: c.fondo,
            borderColor: c.borde,
            ...option.tooltip,
            textStyle: { color: c.texto, ...option.tooltip.textStyle },
          },
        }),
      }}
      notMerge={true}
      autoResize={false}
      style={{ height: alto, width: "100%" }}
    />
  );
}
