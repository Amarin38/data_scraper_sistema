import { useEffect, useMemo, useState } from "react";
import SelectorPildoras from "../../components/botones/SelectorPildoras.jsx";
import CampoFecha from "../../components/external/CampoFecha.jsx";
import Grafico from "../../components/grafico/Grafico.jsx";
import Kpis from "../../components/grafico/Kpis.jsx";
import Spinner from "../../components/loading/Spinner.jsx";
import { fmt_numero, inicio_ep } from "../../constants.js";
import { useMediaQuery } from "../../hooks/useMediaQuery.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";
import GrillaEstacionalidad from "./GrillaEstacionalidad.jsx";

const fmtFecha = (iso) => iso.split("-").reverse().join("/");

const VISTAS = [
  { id: "consumo", etiqueta: "Consumo" },
  { id: "stock", etiqueta: "Stock proyectado" },
  { id: "estacionalidad", etiqueta: "Estacionalidad" },
];

const AVISOS = {
  pocas_salidas: "Pocas salidas en el período: la previsión es poco confiable.",
  nivel_bajo:
    "El consumo reciente cayó respecto al histórico: la previsión es poco confiable.",
  nivel_alto:
    "El consumo reciente subió mucho respecto al histórico: la previsión es poco confiable.",
  sin_historial: "Sin historial suficiente para una previsión confiable.",
};

const AZUL = "#3b82f6";
const AMBAR = "#f59e0b";
const AZUL_SUAVE = "rgba(59, 130, 246, 0.22)";
const AMBAR_SUAVE = "rgba(245, 158, 11, 0.28)";
const AMBAR_BANDA = "rgba(245, 158, 11, 0.18)";
const ROJO = "#d64545";
const VERDE = "#2e9e5b";
const ROJO_ZONA = "rgba(214, 69, 69, 0.1)";

const NOMBRE_BANDA = "Rango probable";

const pad = (n) => String(n).padStart(2, "0");

// paso "redondo" (1, 2 o 5 × 10ⁿ) para ≈ 5 divisiones del eje
function pasoEje(rango) {
  const crudo = Math.max(rango, 1) / 5;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  const f = crudo / pot;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pot;
}

export default function VistaPrevisiones({
  datos,
  desde = "",
  hasta = "",
  onFechas,
}) {
  const oscuro = useTemaOscuro();
  const texto = oscuro ? "#e5e7eb" : "#1f2937";
  const [vista, setVista] = useState("consumo");

  const [estRes, setEstRes] = useState({ id: null, datos: null, error: false });
  const est = estRes.id === datos.claveEst ? estRes.datos : null;
  const errorEst = estRes.id === datos.claveEst && estRes.error;

  // período de consumo: abierto por defecto solo en Inicio y en desktop;
  // reacciona al redimensionar la ventana
  const esMovil = useMediaQuery("(max-width: 768px)");
  const porDefecto = !esMovil && window.location.pathname === inicio_ep;
  const [filtro, setFiltro] = useState({ movil: esMovil, abierto: porDefecto });
  if (filtro.movil !== esMovil) {
    setFiltro({ movil: esMovil, abierto: porDefecto });
  }

  // el stock proyectado necesita stock y previsión; sin eso solo hay consumo
  const hayProyeccion =
    datos.cobertura?.Stock != null && datos.some((d) => d.Tipo === "Prevision");
  const disponible = {
    stock: hayProyeccion,
    estacionalidad: !!datos.cargarEstacionalidad,
  };
  const opciones = VISTAS.filter((v) => disponible[v.id] ?? true);
  const modo = opciones.some((v) => v.id === vista) ? vista : "consumo";

  // la estacionalidad se pide recién al abrir la píldora
  useEffect(() => {
    if (modo !== "estacionalidad" || est || errorEst) return;
    let vivo = true;
    const id = datos.claveEst;
    datos
      .cargarEstacionalidad()
      .then((r) => vivo && setEstRes({ id, datos: r, error: false }))
      .catch(() => vivo && setEstRes({ id, datos: null, error: true }));
    return () => {
      vivo = false;
    };
  }, [modo, est, errorEst, datos]);

  // motivo de poca confiabilidad (igual en todas las filas de previsión)
  const aviso = AVISOS[datos.find((d) => d.Aviso)?.Aviso];

  // con poca historia, la estacionalidad usa el mismo aviso que la previsión
  const mesesEst = est
    ? est.Anios.reduce((s, a) => s + a.Meses.filter((v) => v != null).length, 0)
    : 0;
  const avisoEst =
    est?.Patron === "pocos_datos" && mesesEst
      ? `Hay ${mesesEst} ${mesesEst === 1 ? "mes" : "meses"} de historial: hacen falta al menos 2 años completos para detectar estacionalidad.`
      : null;
  const avisoVisible = modo === "estacionalidad" ? avisoEst : aviso;
  const avisos = avisoVisible ? [avisoVisible] : [];

  const option = useMemo(() => {
    if (modo === "estacionalidad") return null;

    const comun = {
      tooltip: {
        trigger: "axis",
        confine: true,
        valueFormatter: (v) => fmt_numero(v, { dec: 1 }),
      },
      legend: {
        bottom: 2,
        left: "center",
        orient: "horizontal",
        itemGap: 18,
        itemWidth: 16,
        itemHeight: 10,
        textStyle: { color: texto, fontSize: 12 },
        backgroundColor: oscuro ? "#1f2937" : "#fff",
        borderColor: oscuro ? "#374151" : "#e2e8f0",
        borderWidth: 1,
        borderRadius: 10,
        padding: [6, 14],
      },
      grid: { top: 14, left: 40, right: 10, bottom: 60 },
    };
    const formatoEje = { formatter: (v) => fmt_numero(v, { dec: 1 }) };

    if (modo === "consumo") {
      // todos los meses, sin repetir y en orden ("YYYY-MM" ordena bien como texto)
      const meses = [...new Set(datos.map((d) => d.Mes))].sort();
      // un valor por mes (null donde la serie no tiene)
      const porMes = (tipo, campo = "Cantidad") => {
        const m = new Map(
          datos
            .filter((d) => d.Tipo === tipo && d[campo] != null)
            .map((d) => [d.Mes, Number(d[campo])]),
        );
        return meses.map((x) => m.get(x) ?? null);
      };
      const consumo = porMes("Consumo");
      const prev = porMes("Prevision");
      const minimos = porMes("Prevision", "Min");
      const maximos = porMes("Prevision", "Max");
      const hayBanda = maximos.some((v) => v != null);

      // la línea de previsión arranca en el último mes con consumo, para que no quede cortada
      let iUlt = -1;
      for (let i = 0; i < consumo.length; i++) if (consumo[i] != null) iUlt = i;
      const ultimoConsumo = meses[iUlt];
      const prevLinea = prev.map((v, i) =>
        i === iUlt && v == null ? { value: consumo[i], symbol: "none" } : v,
      );

      // banda apilada: base invisible (mínimo) + alto (máximo − mínimo);
      // en el último mes real tiene ancho 0, así nace de la línea
      const bandaBase = minimos.map((v, i) =>
        i === iUlt && v == null ? consumo[i] : v,
      );
      const bandaAlto = maximos.map((v, i) => {
        if (v != null) return v - minimos[i];
        return i === iUlt ? 0 : null;
      });

      return {
        ...comun,
        tooltip: {
          ...comun.tooltip,
          formatter: (ps) => {
            // una fila por serie: las barras repiten el valor de la línea
            const filas = ps.filter(
              (p) =>
                p.seriesType === "line" &&
                (p.seriesName === "Consumo" || p.seriesName === "Previsión") &&
                typeof p.value === "number" &&
                !(
                  p.seriesName === "Previsión" && p.axisValue === ultimoConsumo
                ),
            );
            if (!filas.length) return "";
            const i = ps[0].dataIndex;
            const rango =
              hayBanda && i > iUlt && maximos[i] != null
                ? `<span style="display:inline-block;margin-right:4px;border-radius:2px;width:10px;height:10px;background:${AMBAR_BANDA}"></span>${NOMBRE_BANDA}: <b>${fmt_numero(minimos[i], { dec: 1 })} – ${fmt_numero(maximos[i], { dec: 1 })}</b>`
                : null;
            return [
              ps[0].axisValueLabel,
              ...filas.map(
                (p) =>
                  `${p.marker} ${p.seriesName}: <b>${fmt_numero(p.value, { dec: 1 })}</b>`,
              ),
              ...(rango ? [rango] : []),
            ].join("<br>");
          },
        },
        legend: {
          ...comun.legend,
          data: [
            { name: "Consumo", icon: "roundRect", itemStyle: { color: AZUL } },
            {
              name: "Previsión",
              icon: "roundRect",
              itemStyle: { color: AMBAR },
            },
            ...(hayBanda
              ? [
                  {
                    name: NOMBRE_BANDA,
                    icon: "roundRect",
                    itemStyle: { color: AMBAR_BANDA },
                  },
                ]
              : []),
          ],
        },
        xAxis: { type: "category", data: meses },
        yAxis: { type: "value", min: 0, axisLabel: formatoEje },
        series: [
          // barras tenues de fondo (comparten columna: un mes es consumo o previsión)
          {
            name: "Consumo",
            type: "bar",
            stack: "mes",
            data: consumo,
            barMaxWidth: 18,
            itemStyle: { color: AZUL_SUAVE, borderRadius: [3, 3, 0, 0] },
          },
          {
            name: "Previsión",
            type: "bar",
            stack: "mes",
            data: prev,
            barMaxWidth: 18,
            itemStyle: { color: AMBAR_SUAVE, borderRadius: [3, 3, 0, 0] },
          },
          // banda de incertidumbre de la previsión (percentiles 10–90)
          ...(hayBanda
            ? [
                {
                  name: "Mínimo",
                  type: "line",
                  stack: "banda",
                  data: bandaBase,
                  symbol: "none",
                  silent: true,
                  lineStyle: { opacity: 0 },
                },
                {
                  name: NOMBRE_BANDA,
                  type: "line",
                  stack: "banda",
                  data: bandaAlto,
                  symbol: "none",
                  silent: true,
                  lineStyle: { opacity: 0 },
                  areaStyle: { color: AMBAR_BANDA },
                },
              ]
            : []),
          // líneas por encima
          {
            name: "Consumo",
            type: "line",
            data: consumo,
            symbolSize: 5,
            itemStyle: { color: AZUL },
            lineStyle: { width: 2 },
          },
          {
            name: "Previsión",
            type: "line",
            data: prevLinea,
            symbolSize: 5,
            itemStyle: { color: AMBAR },
            lineStyle: { width: 2, type: "dashed" },
          },
        ],
      };
    }

    // stock proyectado: stock actual menos la previsión, mes a mes, si no se repone
    const cob = datos.cobertura;
    const prev = datos
      .filter((d) => d.Tipo === "Prevision")
      .map((d) => [d.Mes, Number(d.Cantidad)])
      .sort((a, b) => a[0].localeCompare(b[0]));
    const stock = Number(cob.Stock);

    // del mes del stock solo se descuenta lo que queda después de esa fecha
    const hoy = new Date();
    const [a, m, d] = cob.FechaStock
      ? cob.FechaStock.split("-").map(Number)
      : [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()];
    const mesRef = `${a}-${pad(m)}`;
    const diasMes = new Date(a, m, 0).getDate();
    const restante = (diasMes - d) / diasMes;

    const proyectado = [];
    let nivel = stock;
    for (const [mes, v] of prev) {
      if (mes < mesRef) continue;
      nivel -= mes === mesRef ? v * restante : v;
      proyectado.push([mes, Math.round(nivel) || 0]);
    }

    const valores = proyectado.map(([, v]) => v);
    const seAgota = stock <= 0 || valores.some((v) => v <= 0);
    const color = seAgota ? ROJO : VERDE;

    // eje con números redondos, para que la zona "sin stock" llegue justo hasta el borde
    const alto = Math.max(stock, 0, ...valores);
    const bajo = Math.min(0, ...valores);
    const paso = pasoEje(alto - bajo);
    const yMax = Math.max(Math.ceil(alto / paso) * paso, paso);
    const yMin = Math.floor(bajo / paso) * paso;

    return {
      ...comun,
      xAxis: {
        type: "category",
        data: proyectado.map(([mes]) => mes),
        axisLine: { onZero: false }, // el eje queda abajo, no sobre el 0
      },
      yAxis: {
        type: "value",
        min: yMin,
        max: yMax,
        interval: paso,
        axisLabel: formatoEje,
      },
      series: [
        {
          name: "Stock a fin de mes, sin reponer",
          type: "line",
          data: proyectado,
          symbolSize: 6,
          itemStyle: { color },
          lineStyle: { width: 2 },
          markLine: {
            silent: true,
            symbol: "none",
            label: { show: false },
            lineStyle: { color: ROJO, width: 1.5, type: "solid" },
            data: [{ yAxis: 0 }],
          },
          markArea:
            yMin < 0
              ? {
                  silent: true,
                  itemStyle: { color: ROJO_ZONA },
                  label: {
                    show: true,
                    position: "insideBottomLeft",
                    formatter: "Sin stock",
                    color: ROJO,
                    fontWeight: 600,
                  },
                  data: [[{ yAxis: 0 }, { yAxis: yMin }]],
                }
              : undefined,
        },
      ],
    };
  }, [datos, oscuro, texto, modo]);

  // datos rapidos
  const { kpis, consumoKpi, stockKpi, agotaKpi } = useMemo(() => {
    const nums = (tipo) =>
      datos
        .filter((d) => d.Tipo === tipo)
        .sort((a, b) => a.Mes.localeCompare(b.Mes))
        .map((d) => Number(d.Cantidad));
    const suma = (a) => a.reduce((s, v) => s + v, 0);

    const consumo = nums("Consumo");
    const prev = nums("Prevision");
    const cob = datos.cobertura;
    const stock = cob?.Stock != null ? Number(cob.Stock) : null;

    const ult12 = consumo.slice(-12);
    const promConsumo = ult12.length ? suma(ult12) / ult12.length : null;

    const horizonte = (n) => {
      const tono = `prev${n}`;
      if (prev.length < n) {
        return {
          titulo: `Próximos ${n} meses`,
          valor: "—",
          detalle: "sin previsión",
          tono,
        };
      }
      const obj = cob?.[`Objetivo${n}`];
      let detalle = "";
      if (obj != null) {
        detalle = `Stock objetivo: ${fmt_numero(obj, { dec: 1 })}`;
        if (stock != null) {
          const falta = Number(obj) - stock;
          detalle +=
            falta > 0
              ? ` · faltan ${fmt_numero(falta, { dec: 1 })}`
              : " · cubierto";
        }
      }
      return {
        titulo: `Próximos ${n} meses`,
        valor: fmt_numero(suma(prev.slice(0, n)), { dec: 1 }),
        detalle,
        tono,
      };
    };

    // stock actual y cuándo se agota: dos tarjetas
    const alDia = cob?.FechaStock ? `al ${fmtFecha(cob.FechaStock)}` : "";
    const st = {
      valor: stock != null ? fmt_numero(stock, { dec: 1 }) : "—",
      detalle: alDia || "sin dato de stock",
      tono: stock != null && stock <= 0 ? "mal" : undefined,
    };

    const ag = { valor: "—", detalle: "", tono: undefined };
    if (stock != null) {
      if (stock <= 0) {
        ag.valor = "Ya sin stock";
        ag.tono = "mal";
      } else if (cob.Agotamiento) {
        const meses =
          (new Date(cob.Agotamiento) - Date().now) / (30.44 * 24 * 3600 * 1000);
        if (meses <= 0) {
          ag.valor = "Ya sin stock";
          ag.detalle = "según lo previsto";
          ag.tono = "mal";
        } else {
          ag.valor = fmtFecha(cob.Agotamiento);
          ag.detalle = `en ≈ ${fmt_numero(meses, { dec: 1 })} meses`;
          ag.tono = meses <= 3 ? "mal" : undefined;
        }
      } else if (cob.MesesCubiertos > 0) {
        ag.valor = "No se agota";
        ag.detalle = `en los ${cob.MesesCubiertos} meses previstos`;
        ag.tono = "ok";
      } else {
        ag.detalle = "la previsión no llega a esa fecha";
      }
    }

    return {
      kpis: [horizonte(3), horizonte(6), horizonte(12)],
      consumoKpi: {
        titulo: "Consumo mensual",
        valor: promConsumo != null ? fmt_numero(promConsumo, { dec: 1 }) : "—",
        detalle: "promedio últimos 12 meses",
      },
      stockKpi: st,
      agotaKpi: ag,
    };
  }, [datos]);
  return (
    <>
      <Kpis
        items={kpis}
        className={`kpis-horizontes${avisos.length ? " compacto" : ""}`}
      />

      <div className={`kpis kpis-stock${avisos.length ? " compacto" : ""}`}>
        <div className={`kpi${stockKpi.tono ? ` ${stockKpi.tono}` : ""}`}>
          <span className="kpi-titulo">Stock actual</span>
          <span className="kpi-valor">{stockKpi.valor}</span>
          <span className="kpi-detalle">{stockKpi.detalle}</span>
        </div>

        <div className={`kpi${agotaKpi.tono ? ` ${agotaKpi.tono}` : ""}`}>
          <span className="kpi-titulo">Se agota</span>
          <span className="kpi-valor">{agotaKpi.valor}</span>
          <span className="kpi-detalle">{agotaKpi.detalle}</span>
        </div>

        <div className="kpi">
          <span className="kpi-titulo">{consumoKpi.titulo}</span>
          <span className="kpi-valor">{consumoKpi.valor}</span>
          <span className="kpi-detalle">{consumoKpi.detalle}</span>
        </div>
      </div>

      {onFechas && (
        <details
          className="filtro-desplegable"
          open={filtro.abierto}
          onToggle={(e) => {
            const abierto = e.currentTarget.open;
            if (abierto !== filtro.abierto) setFiltro({ ...filtro, abierto });
          }}
        >
          <summary>
            <span className="filtro-titulo">Período de consumo</span>
            <span className="filtro-valor">
              {desde ? fmtFecha(desde) : "inicio"} –{" "}
              {hasta ? fmtFecha(hasta) : "hoy"}
            </span>
          </summary>
          <div className="kpis kpis-filtros">
            <CampoFecha
              titulo="Consumo desde"
              valor={desde}
              max={hasta}
              onCommit={(v) => onFechas({ desde: v, hasta })}
            />
            <CampoFecha
              titulo="Consumo hasta"
              valor={hasta}
              min={desde}
              alinear="derecha"
              onCommit={(v) => onFechas({ desde, hasta: v })}
            />
          </div>
        </details>
      )}
      {avisos.length > 0 && (
        <div className="kpis kpis-avisos">
          {avisos.map((t) => (
            <p key={t} className="previsiones-aviso" role="note">
              {t}
            </p>
          ))}
        </div>
      )}

      <div className="grafico-card">
        {opciones.length > 1 && (
          <div className="previsiones-modo">
            <SelectorPildoras
              opciones={opciones}
              valor={modo}
              onCambio={setVista}
              etiqueta="Vista del gráfico"
            />
          </div>
        )}
        <div className="previsiones-cuerpo">
          {modo === "estacionalidad" ? (
            est ? (
              <GrillaEstacionalidad datos={est} />
            ) : (
              <p className="vacio-grafico">
                {errorEst ? "No se pudo cargar la estacionalidad" : <Spinner />}
              </p>
            )
          ) : (
            <Grafico option={option} alto="100%" />
          )}
        </div>
      </div>
    </>
  );
}
