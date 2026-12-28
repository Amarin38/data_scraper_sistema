import { fmt_numero } from "../../../constants.js";
import { duracion, fecha, tam } from "../formato.js";

const HORA = 3600;
const VIEJO = 20 * 60; // el dato se renueva cada 5 minutos
const haceSeg = (iso) => Math.floor((Date.now() - new Date(iso)) / 1000);
const nivel = (mal, aviso) => (mal ? "mal" : aviso ? "aviso" : "ok");
const libreDe = ({ libre, total }) => `${tam(libre)} libres de ${tam(total)}`;

const disco = (d) => ({
  titulo: d.nombre,
  valor: d.montado ? libreDe(d) : "No está montado",
  tono: nivel(!d.montado || d.libre < d.total * 0.05, d.libre < d.total * 0.15),
});

function backup({ backup: b }) {
  // hay uno antes y otro después de la carga de cada día
  const horas = b && haceSeg(b.fecha) / HORA;
  return {
    titulo: "Último backup",
    valor: b ? `${fecha(b.fecha)} · ${tam(b.bytes)}` : "No se encontró ninguno",
    tono: nivel(!b || horas > 50, horas > 26),
  };
}

function alimentacion({ alimentacion: bits }) {
  // bits 0 a 3: ahora mismo; 16 a 19: pasó desde el último arranque; 0 y 16 = bajo voltaje
  const ahora = bits & 0xf;
  const antes = bits & 0xf0000;
  const que = (ahora || antes >> 16) & 1 ? "Bajo voltaje" : "Frenada por temperatura";
  return {
    titulo: "Alimentación",
    valor: ahora ? `${que} ahora` : antes ? `${que} desde que arrancó` : "Sin problemas",
    tono: nivel(ahora, antes),
  };
}

// una fila por línea: [dato que necesita, función]. Sin el dato, la fila no se muestra.
const FILAS = [
  [
    "fallidos",
    (s) => ({
      titulo: "Servicios",
      valor: s.fallidos.length ? `Fallaron: ${s.fallidos.join(", ")}` : "Ninguno falló",
      tono: nivel(s.fallidos.length),
    }),
  ],
  [
    "temperatura",
    (s) => ({
      titulo: "Temperatura",
      valor: `${fmt_numero(s.temperatura, { dec: 1 })} °C`,
      tono: nivel(s.temperatura >= 80, s.temperatura >= 70), // a los 80 se frena sola
    }),
  ],
  ["alimentacion", alimentacion],
  [
    "memoria",
    (s) => ({
      titulo: "Memoria",
      valor: libreDe(s.memoria),
      tono: nivel(
        s.memoria.libre < s.memoria.total * 0.05,
        s.memoria.libre < s.memoria.total * 0.15,
      ),
    }),
  ],
  [
    "carga",
    (s) => ({
      titulo: "Procesador",
      valor: `${fmt_numero(s.carga, { dec: 1 })} de ${s.nucleos} núcleos en uso`,
      tono: nivel(false, s.carga > s.nucleos * 1.5),
    }),
  ],
  [
    "encendida",
    (s) => ({
      titulo: "Encendida hace",
      valor:
        s.encendida >= 48 * HORA
          ? `${Math.floor(s.encendida / (24 * HORA))} días`
          : duracion(s.encendida),
    }),
  ],
];

export function filasServidor(s) {
  return [
    backup(s),
    ...s.discos.map(disco),
    ...FILAS.filter(([dato]) => s[dato] != null).map(([, fila]) => fila(s)),
  ];
}

/** Texto si el dato quedó viejo (el timer del host no está corriendo) o null. */
export function atrasoServidor(s) {
  const seg = haceSeg(s.fecha);
  return seg > VIEJO ? `Dato de hace ${duracion(seg)}: revisar estado-servidor.timer` : null;
}

export function fichaServidor(s) {
  const filas = filasServidor(s);
  const mal = filas.filter((f) => f.tono === "mal" || f.tono === "aviso");
  const atraso = atrasoServidor(s);
  return {
    valor: atraso ? "Dato viejo" : mal.length ? `${mal.length} para revisar` : "Sin problemas",
    detalle: atraso ?? (mal.map((f) => f.titulo).join(" · ") || `Backup ${filas[0].valor}`),
    tono: mal.some((f) => f.tono === "mal") ? "mal" : atraso || mal.length ? "aviso" : "ok",
  };
}
