import { eventos_ep } from "../constants.js";
import { urlApi } from "./client.js";

/**
 * Una sola conexión SSE para todo el sitio: se abre con el primer oyente y se cierra
 * con el último. Si se corta, el navegador reintenta solo (el server manda `retry`);
 * si la sesión venció (401), deja de reintentar.
 */
let fuente = null;
const oyentes = new Map(); // tipo de evento → Set de funciones

function despachar(evento) {
  let datos;
  try {
    datos = JSON.parse(evento.data);
  } catch {
    return;
  }
  for (const fn of oyentes.get(evento.type) ?? []) fn(datos);
}

/** Escucha un tipo de evento. Devuelve la función para dejar de escuchar. */
export function escucharEvento(tipo, fn) {
  fuente ??= new EventSource(urlApi(eventos_ep, {}));
  if (!oyentes.has(tipo)) {
    oyentes.set(tipo, new Set());
    fuente.addEventListener(tipo, despachar);
  }
  oyentes.get(tipo).add(fn);

  return () => {
    const lista = oyentes.get(tipo);
    if (!lista) return;
    lista.delete(fn);
    if (lista.size === 0) {
      oyentes.delete(tipo);
      fuente?.removeEventListener(tipo, despachar);
    }
    if (oyentes.size === 0) {
      fuente?.close();
      fuente = null;
    }
  };
}
