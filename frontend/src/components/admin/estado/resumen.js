import { duracion, fecha, numero, tam } from "../formato.js";
import { fichaServidor } from "./servidor.js";

const DIA = 86_400_000;
const diasDesde = (dia) => Math.floor((Date.now() - new Date(`${dia}T00:00`)) / DIA);

function datosAl({ fechas }, esTest) {
  const [principal, ...resto] = fechas;
  const viejo = !principal?.valor || diasDesde(principal.valor) > 2;
  return {
    valor: fecha(principal?.valor),
    detalle: resto.map((f) => `${f.tabla} ${fecha(f.valor)}`).join(" · "),
    tono: esTest ? null : viejo ? "aviso" : "ok", // en test los datos son una foto vieja
  };
}

function ultimaCarga({ en_curso, cargas }) {
  const c = cargas[0];
  if (en_curso) return { valor: "En curso", detalle: c && `Desde ${fecha(c.inicio)}` };
  if (!c) return { valor: "Sin registro", detalle: "La anota update-db.sh" };
  return {
    valor: c.codigo === 0 ? "Correcta" : c.codigo === null ? "Sin terminar" : `Error ${c.codigo}`,
    detalle: `${fecha(c.inicio)} · ${duracion(c.segundos)}`,
    tono: c.codigo === 0 ? "ok" : "mal",
  };
}

function calidad({ chequeos }) {
  const mal = chequeos.filter((c) => c.n !== 0).length;
  return {
    valor: mal ? `${mal} para revisar` : "Sin problemas",
    detalle: `${chequeos.length - mal} de ${chequeos.length} chequeos bien`,
    tono: mal ? "aviso" : "ok",
  };
}

function conexiones({ conexiones: lista, max_conexiones: max }) {
  const activas = lista.filter((c) => c.estado !== "idle").length;
  return {
    valor: `${numero(lista.length)} de ${numero(max)}`,
    detalle: `${numero(activas)} trabajando`,
    tono: lista.length > max * 0.8 ? "aviso" : "ok",
  };
}

const base = (s) => ({
  valor: tam(s.bytes_base),
  detalle: `PostgreSQL ${s.version.split(" ")[0]} · shared_buffers ${s.shared_buffers} · work_mem ${s.work_mem}`,
});

// una ficha por línea: [título, fuente de datos, función]
const FICHAS = [
  ["Datos al", "cargas", datosAl],
  ["Última carga", "cargas", ultimaCarga],
  ["Calidad de datos", "calidad", calidad],
  ["Servidor", "servidor", fichaServidor],
  ["Conexiones", "salud", conexiones],
  ["Tamaño de la base", "salud", base],
];

export function resumir(fuentes) {
  const esTest = !!fuentes.salud.datos?.base.endsWith("_test");
  // lo que este entorno no tiene (el servidor, en test) no lleva ficha
  const visibles = FICHAS.filter(([, clave]) => fuentes[clave].datos?.disponible !== false);
  return visibles.map(([titulo, clave, calcular]) => {
    const { datos, error } = fuentes[clave];
    if (error) return { titulo, valor: "No disponible", detalle: error, tono: "mal" };
    return { titulo, ...(datos ? calcular(datos, esTest) : { valor: "…" }) };
  });
}
