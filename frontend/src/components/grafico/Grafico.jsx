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
  return (
    <ReactECharts
      echarts={echarts}
      option={{ ...animacionRapida, ...option }}
      notMerge={true}
      style={{ height: alto, width: "100%" }}
    />
  );
}
