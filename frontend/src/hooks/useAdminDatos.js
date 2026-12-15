import { useCallback, useEffect, useState } from "react";
import { get } from "../api/client.js";

// Carga una vez al montar (o si cambian ruta/params) y después solo con `recargar()`.
export function useAdminDatos(ruta, params = null) {
  const clave = ruta + JSON.stringify(params);
  const [estado, setEstado] = useState({
    clave,
    datos: null,
    error: null,
    cargando: true,
  });
  const [version, setVersion] = useState(0);

  // otra consulta (por ejemplo, otra búsqueda): se descarta lo anterior
  if (estado.clave !== clave) {
    setEstado({ clave, datos: null, error: null, cargando: true });
  }

  useEffect(() => {
    let vivo = true;
    const url = params ? `${ruta}?${new URLSearchParams(params)}` : ruta;
    get(url)
      .then((datos) => {
        if (vivo)
          setEstado((e) => ({ ...e, datos, error: null, cargando: false }));
      })
      .catch((err) => {
        if (vivo)
          setEstado((e) => ({ ...e, error: err.message, cargando: false }));
      });
    return () => {
      vivo = false;
    };
    // `clave` resume ruta y params
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, version]);

  const recargar = useCallback(() => {
    setEstado((e) => ({ ...e, cargando: true }));
    setVersion((v) => v + 1);
  }, []);

  return {
    datos: estado.datos,
    error: estado.error,
    cargando: estado.cargando,
    recargar,
  };
}
