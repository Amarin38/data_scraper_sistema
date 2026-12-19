import { useEffect, useMemo, useState } from "react";
import { getCacheado } from "../../api/client.js";

/**
 * Pide `${ruta}/${id}` de cada repuesto (solo los que faltan) mientras `activo`.
 * `params` tiene que ser una constante (no cambia entre renders).
 * `de(id)` devuelve los datos, o null si falta, falló o no vino nada.
 */
export function useCargaPorRepuesto(activo, ruta, ids, params) {
  const [res, setRes] = useState({}); // `${ruta}|${id}` → datos | null (error)
  const faltan = activo ? ids.filter((id) => !(`${ruta}|${id}` in res)) : [];
  const clave = faltan.join(",");

  useEffect(() => {
    if (!clave) return;
    let vivo = true;
    for (const id of clave.split(",")) {
      const k = `${ruta}|${id}`;
      getCacheado(`${ruta}/${id}`, params)
        .then((d) => vivo && setRes((r) => ({ ...r, [k]: d })))
        .catch(
          (e) =>
            vivo && setRes((r) => ({ ...r, [k]: { __error: e.message } })),
        );
    }
    return () => {
      vivo = false;
    };
  }, [clave, ruta, params]);

  const cargando = faltan.length > 0;
  return useMemo(
    () => ({
      cargando,
      de: (id) => {
        const v = res[`${ruta}|${id}`];
        return v && !v.__error ? v : null;
      },
      error: (id) => res[`${ruta}|${id}`]?.__error ?? null,
    }),
    [cargando, res, ruta],
  );
}
