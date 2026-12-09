export const cabeceras_ep = "/cabeceras";

export const inicio_ep = "/inicio";
export const datos_rapidos_ep = `${inicio_ep}/datos-rapidos`;
export const preferencias_inicio_ep = `/usuario/preferencias${inicio_ep}`;

export const existencia_stock_ep = "/existencia-stock";
export const existencia_stock_exportar_ep = `${existencia_stock_ep}/exportar`;

export const estadisticas_ep = "/estadisticas";
export const indices_ep = `${estadisticas_ep}/indices-consumo`;
export const previsiones_ep = `${estadisticas_ep}/previsiones`;
export const estacionalidad_ep = `${estadisticas_ep}/estacionalidad`;
export const duraciones_ep = `${estadisticas_ep}/duracion-repuestos`;
export const duracion_cabeceras_ep = `${estadisticas_ep}/duracion-cabeceras`;
export const reincidentes_ep = `${estadisticas_ep}/coches-reincidentes`;

export const ficha_stock_ep = "/ficha-stock";
export const movimientos_ep = `${ficha_stock_ep}/movimientos`;
export const ficha_stock_exportar_ep = `${ficha_stock_ep}/exportar`;

export const repuestos_ep = "/repuestos";
export const conjuntos_ep = `${repuestos_ep}/conjuntos`;
export const repuestos_exportar_ep = `${repuestos_ep}/exportar`;
export const repuesto_imagenes_ep = (id) => `${repuestos_ep}/${id}/imagenes`;

export const parque_movil_ep = "/parque-movil";
export const parque_movil_exportar_ep = `${parque_movil_ep}/exportar`;
export const parque_movil_hist_ep = `${parque_movil_ep}/historiales`;
export const carrocerias_ep = `${parque_movil_ep}/carrocerias`;
export const chasis_marcas_ep = `${parque_movil_ep}/chasis-marcas`;
export const chasis_modelos_ep = `${parque_movil_ep}/chasis-modelos`;
export const motor_marcas_ep = `${parque_movil_ep}/motor-marcas`;
export const motor_modelos_ep = `${parque_movil_ep}/motor-modelos`;

export const fecha_hoy = () => new Date().toLocaleDateString("en-CA");

const ESCALAS = [
  [1e9, "MM"],
  [1e6, "M"],
  [1e3, "K"],
];
const fmt_corto_num = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

export function fmt_monto_corto(v) {
  const n = Number(v);
  const [div, sufijo] = ESCALAS.find(([d]) => Math.abs(n) >= d) ?? [1, ""];
  return `$ ${fmt_corto_num.format(n / div)}${sufijo ? ` ${sufijo}` : ""}`;
}

export const fmt_dinero_corto = { format: fmt_monto_corto };

export const fmt_spark = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 0,
});

export const fmt_dinero = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  maximumFractionDigits: 0,
});

export const fmt_charts = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

export const fmt_num = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const fmt_fecha = (s) => {
  if (!s) return null;
  const [a, m, d] = String(s).slice(0, 10).split("-");
  return `${d}/${m}/${a}`; // 21/10/2026
};

export function fechaHoy() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

// cantidades de stock: sin decimales fijos (5, 1.848, 0,5), hasta 2 decimales
export const fmt_cant = new Intl.NumberFormat(
  fmt_num.resolvedOptions().locale,
  {
    maximumFractionDigits: 2,
  },
);

// precios en pesos: $ 3.447,40
export const fmt_precio = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});
