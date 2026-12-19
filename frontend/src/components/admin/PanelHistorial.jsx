import { admin_historial_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import { fecha } from "./formato.js";

const PARAMS = { limite: 100 };

// Cargar pone la consulta en el editor; nunca la ejecuta sola (puede ser una escritura)
export default function PanelHistorial({ onCargar }) {
  const { datos, error, cargando, recargar } = useAdminDatos(
    admin_historial_ep,
    PARAMS,
  );
  let cuerpo;
  if (error) cuerpo = <Mensaje tipo="error">{error}</Mensaje>;
  else if (!datos) cuerpo = <Mensaje tipo="cargando" />;
  else if (datos.length === 0) cuerpo = <Mensaje>Todavía no hay consultas</Mensaje>;
  else
    cuerpo = (
      <ul className="lat-lista">
        {datos.map((h) => (
          <li key={h.id} className="lat-item">
            <div className="lat-meta">
              <span>{fecha(h.fecha)}</span>
              <span>{h.usuario}</span>
              <span>{h.ms} ms</span>
              {h.error ? (
                <Badge tono="mal">error</Badge>
              ) : (
                <span>{h.filas ?? 0} filas</span>
              )}
              {h.escritura && <Badge tono="aviso">escritura</Badge>}
            </div>
            <pre className="lat-sql">{h.sql}</pre>
            <div className="lat-acciones">
              <Boton
                chico
                icono={<Icono nombre="cargar" />}
                onClick={() => onCargar(h.sql)}
                disabled={h.truncado}
                title={
                  h.truncado ? "La consulta es demasiado larga para cargarla" : ""
                }
              >
                Cargar
              </Boton>
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="lat-panel">
      <div className="lat-barra">
        <span className="esq-tipo">Últimas {PARAMS.limite} ejecuciones</span>
        <Boton
          chico
          icono={<Icono nombre="actualizar" />}
          onClick={recargar}
          disabled={cargando}
        >
          Actualizar
        </Boton>
      </div>
      {cuerpo}
    </div>
  );
}
