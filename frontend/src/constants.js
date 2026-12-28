export const cabeceras_ep = "/cabeceras";

export const admin_ep = "/admin";
export const admin_sql_ep = `${admin_ep}/sql`;
export const admin_base_ep = `${admin_ep}/base`;
export const admin_esquema_ep = `${admin_ep}/esquema`;
export const admin_sql_csv_ep = `${admin_ep}/sql/csv`;
export const admin_historial_ep = `${admin_ep}/historial`;
export const admin_consultas_ep = `${admin_ep}/consultas`;
export const admin_salud_ep = `${admin_ep}/salud`;
export const admin_conexiones_ep = `${admin_ep}/conexiones`;
export const admin_cargas_ep = `${admin_ep}/cargas`;
export const admin_calidad_ep = `${admin_ep}/calidad`;
export const admin_usuarios_ep = `${admin_ep}/usuarios`;
export const admin_imagenes_ep = `${admin_ep}/imagenes`;
export const admin_copia_ep = `${admin_ep}/copia-test`;
export const admin_servidor_ep = `${admin_ep}/servidor`;
export const admin_permisos_ep = `${admin_ep}/permisos`;
export const datos_actualizacion_ep = "/datos/actualizacion";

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

export const garantias_ep = "/garantias"; // API y ruta del revisor
export const cargar_garantia_ep = "/cargar-garantia"; // ruta del pañol (solo front)
export const garantias_repuestos_ep = `${garantias_ep}/repuestos`;
export const garantias_cabeceras_ep = `${garantias_ep}/cabeceras`;
export const resolucion_ep = (idItem) =>
  `${garantias_ep}/items/${idItem}/resolucion`;
export const mail_item_ep = (idItem) => `${garantias_ep}/items/${idItem}/mail`;
export const proveedores_ep = "/proveedores";
export const codigos_resolucion_ep = "/codigos-resolucion";

// ── Fechas ──────────────────────────────────────────────────────────────────
export const fecha_hoy = () => new Date().toLocaleDateString("en-CA");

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

// ── Números y dinero ────────────────────────────────────────────────────────
// Dos formateadores para toda la app. Desde 100 mil abrevian ("312,1 mil", "2,3 M", "1,4 MM").
//   fmt_numero(v, { dec = 0, fijo = false, corto = true })
//     dec:   decimales máximos          fijo:  fuerza esos decimales (1 → "1,0")
//     corto: false = valor exacto (tablas, exportaciones)
//   fmt_pesos(v, opciones) = "$ " + fmt_numero, mismas opciones.
const LIMITE_CORTO = 100_000;
const ESCALAS = [
  [1e9, " MM"],
  [1e6, " M"],
  [1e3, " mil"],
];
const formatos = new Map();

function formato(max, min) {
  const clave = `${min}-${max}`;
  if (!formatos.has(clave)) {
    formatos.set(
      clave,
      new Intl.NumberFormat("es-AR", {
        minimumFractionDigits: min,
        maximumFractionDigits: max,
        useGrouping: "always",
      }),
    );
  }
  return formatos.get(clave);
}

export function fmt_numero(
  valor,
  { dec = 0, fijo = false, corto = true } = {},
) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  if (corto && abs >= LIMITE_CORTO) {
    for (const [div, sufijo] of ESCALAS) {
      if (abs >= div * 0.9995) return formato(1, 0).format(n / div) + sufijo;
    }
  }
  const factor = 10 ** dec;
  const redondeado = Math.round(n * factor) / factor + 0; // "+ 0" evita "-0"
  return formato(dec, fijo ? dec : 0).format(redondeado);
}

export function fmt_pesos(valor, opciones) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return "—";
  return `${n < 0 ? "-" : ""}$ ${fmt_numero(Math.abs(n), opciones)}`;
}

// avisos "NUEVO" y eventos en tiempo real (SSE)
export const avisos_ep = "/avisos";
export const eventos_ep = "/eventos";
export const AVISO_GARANTIA_NUEVA = "garantia_nueva"; // = TipoAvisoEnum y nombre del evento SSE
export const maestros_ep = "/maestros"; // página y API de Maestros
export const comparador_ep = "/comparador"; // página y API del Comparador
export const comparador_repuestos_ep = `${comparador_ep}/repuestos`;
export const comparador_resumen_ep = `${comparador_ep}/resumen`;
export const comparador_repuestos_ids_ep = `${comparador_repuestos_ep}/ids`;
export const comparador_tabla_ep = `${comparador_ep}/fichas`;
export const comparador_exportar_ep = `${comparador_ep}/fichas/exportar`;
