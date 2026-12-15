import { useEffect, useState } from "react";
import { getCacheado } from "../../api/client.js";
import { datos_actualizacion_ep } from "../../constants.js";
import { fecha } from "../admin/formato.js";

export default function DatosActualizados() {
  const [d, setD] = useState(null);

  useEffect(() => {
    let vivo = true;
    getCacheado(datos_actualizacion_ep)
      .then((x) => {
        if (vivo) setD(x);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  if (!d?.ultimo_movimiento) return null;
  return (
    <span
      className="nav-datos"
      title={
        d.ultima_carga ? `Última carga: ${fecha(d.ultima_carga)}` : undefined
      }
    >
      {d.en_curso
        ? "Actualizando datos…"
        : `Datos al ${fecha(d.ultimo_movimiento)}`}
    </span>
  );
}
