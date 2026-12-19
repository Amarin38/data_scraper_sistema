const BASE_URL = import.meta.env.VITE_API_URL;

// 401 en cualquier ruta de datos => la sesión venció
function sesionVencida(res, ruta) {
  if (res.status === 401 && !ruta.startsWith("/auth/")) {
    window.dispatchEvent(new Event("sesion-expirada"));
  }
}

// errores de validación de FastAPI/Pydantic (type → texto en castellano)
const MOTIVOS = {
  missing: "es obligatorio",
  string_too_short: "no puede quedar vacío",
  string_too_long: "es demasiado largo",
  string_pattern_mismatch: "tiene un formato inválido",
  int_parsing: "tiene que ser un número",
  int_from_float: "tiene que ser un número entero",
  greater_than_equal: "está fuera de rango",
  less_than_equal: "está fuera de rango",
  greater_than: "está fuera de rango",
  less_than: "está fuera de rango",
  bool_parsing: "tiene que ser sí o no",
  date_from_datetime_parsing: "no es una fecha válida",
  date_parsing: "no es una fecha válida",
};

function unError(e) {
  const campo = (e.loc ?? []).filter((x) => x !== "body" && x !== "query").join(".");
  const texto =
    e.type === "value_error"
      ? String(e.msg).replace(/^Value error, /, "") // los nuestros (CUIT, rango…) ya están en castellano
      : (MOTIVOS[e.type] ?? e.msg);
  return campo ? `${campo}: ${texto}` : texto;
}

/** Texto legible del error de la API: `detail` texto, lista de validación o el código HTTP. */
function textoError(cuerpo, status) {
  const d = cuerpo?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d) && d.length) return d.map(unError).join(" · ");
  return `HTTP ${status}`;
}

async function leerError(res) {
  const cuerpo = await res.json().catch(() => null);
  return new Error(textoError(cuerpo, res.status));
}

export async function get(ruta, params = {}) {
  const limpio = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v != null),
  );
  const qs = new URLSearchParams(limpio).toString();
  const res = await fetch(`${BASE_URL}${ruta}${qs ? `?${qs}` : ""}`);

  sesionVencida(res, ruta);
  if (!res.ok) throw await leerError(res);
  return res.json();
}

export async function post(ruta, cuerpo) {
  const res = await fetch(`${BASE_URL}${ruta}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  sesionVencida(res, ruta);
  if (!res.ok) throw await leerError(res);
  return res.json().catch(() => null);
}

export async function put(ruta, cuerpo) {
  const res = await fetch(`${BASE_URL}${ruta}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  sesionVencida(res, ruta);
  if (!res.ok) throw await leerError(res);
  return res.json().catch(() => null);
}

const cache = new Map();

export function limpiarCache() {
  cache.clear();
}

export function getCacheado(ruta, params = {}) {
  const clave = ruta + JSON.stringify(params);

  if (!cache.has(clave)) {
    cache.set(
      clave,
      get(ruta, params).catch((e) => {
        cache.delete(clave);
        throw e;
      }),
    );
  }
  return cache.get(clave);
}

export function urlApi(ruta, params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(
      ([, v]) => v !== "" && v != null && v !== false,
    ),
  );
  return `${BASE_URL}${ruta}?${qs}`;
}

// `cuerpo` (opcional): si viene, el pedido es POST con ese JSON (selecciones que no entran en la URL)
export async function abrirStream(ruta, params, signal, cuerpo) {
  const res = await fetch(
    urlApi(ruta, params),
    cuerpo === undefined
      ? { signal }
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cuerpo),
          signal,
        },
  );
  sesionVencida(res, ruta);
  if (!res.ok) throw await leerError(res);
  return res;
}

async function pedir(metodo, ruta, cuerpo) {
  const r = await fetch(urlApi(ruta), {
    method: metodo,
    credentials: "include",
    headers:
      cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  sesionVencida(r, ruta);
  if (!r.ok) throw await leerError(r);
  return r.status === 204 ? null : r.json();
}

export const patch = (ruta, cuerpo) => pedir("PATCH", ruta, cuerpo);
export const borrar = (ruta) => pedir("DELETE", ruta);

// POST que devuelve un archivo (CSV): lo baja con el nombre indicado
export async function descargar(ruta, cuerpo, nombre) {
  const r = await fetch(urlApi(ruta), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  sesionVencida(r, ruta);
  if (!r.ok) throw await leerError(r);
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// sube un archivo como cuerpo crudo (sin multipart)
export async function subir(ruta, archivo) {
  const r = await fetch(urlApi(ruta), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": archivo.type || "application/octet-stream" },
    body: archivo,
  });
  sesionVencida(r, ruta);
  if (!r.ok) throw await leerError(r);
  return r.json();
}
