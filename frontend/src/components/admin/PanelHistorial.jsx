import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import { admin_historial_ep } from "../../constants.js";
import { fecha } from "./formato.js";

const PARAMS = { limite: 100 };

// Cargar pone la consulta en el editor; nunca la ejecuta sola (puede ser una escritura)
export default function PanelHistorial({ onCargar }) {
  const { datos, error, cargando, recargar } = useAdminDatos(
    admin_historial_ep,
    PARAMS,
  );
  return (
    <div className="lat-panel">
      <div className="lat-barra">
        <span className="esq-tipo">Últimas {PARAMS.limite} ejecuciones</span>
        <button type="button" onClick={recargar} disabled={cargando}>
          Actualizar
        </button>
      </div>
      {error ? (
        <p className="admin-error">{error}</p>
      ) : !datos ? (
        <p className="admin-vacio">Cargando…</p>
      ) : datos.length === 0 ? (
        <p className="admin-vacio">Todavía no hay consultas</p>
      ) : (
        <ul className="lat-lista">
          {datos.map((h) => (
            <li key={h.id} className="lat-item">
              <div className="lat-meta">
                <span>{fecha(h.fecha)}</span>
                <span>{h.usuario}</span>
                <span>{h.ms} ms</span>
                {h.error ? (
                  <span className="badge mal">error</span>
                ) : (
                  <span>{h.filas ?? 0} filas</span>
                )}
                {h.escritura && <span className="badge aviso">escritura</span>}
              </div>
              <pre className="lat-sql">{h.sql}</pre>
              <div className="lat-acciones">
                <button
                  type="button"
                  onClick={() => onCargar(h.sql)}
                  disabled={h.truncado}
                  title={
                    h.truncado
                      ? "La consulta es demasiado larga para cargarla"
                      : ""
                  }
                >
                  Cargar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
