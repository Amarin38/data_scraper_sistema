import { useEffect, useState } from "react";
import { get } from "../../api/client.js";

/** GET con parámetros. Mientras carga otra página conserva los datos anteriores (sin parpadeo). */
export function useListado(ruta, params = {}) {
  const pedido = JSON.stringify(params);
  const [version, setVersion] = useState(0);
  const [estado, setEstado] = useState({ datos: null, error: null, de: null });
  const clave = `${ruta}|${pedido}|${version}`;

  useEffect(() => {
    let vivo = true;
    get(ruta, JSON.parse(pedido))
      .then((datos) => {
        if (vivo) setEstado({ datos, error: null, de: clave });
      })
      .catch((e) => {
        if (vivo) setEstado((s) => ({ ...s, error: e.message, de: clave }));
      });
    return () => {
      vivo = false;
    };
  }, [ruta, pedido, clave]);

  return {
    datos: estado.datos,
    error: estado.error,
    cargando: estado.de !== clave,
    recargar: () => setVersion((v) => v + 1),
  };
}
