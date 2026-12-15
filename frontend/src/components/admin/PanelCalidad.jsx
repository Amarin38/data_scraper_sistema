import { admin_calidad_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import { numero } from "./formato.js";
import Tarjeta from "./Tarjeta.jsx";
import TablaSimple from "./TablaSimple.jsx";

function semaforo(c) {
  if (c.error)
    return (
      <span className="badge mal" title={c.error}>
        Falló
      </span>
    );
  return c.n === 0 ? (
    <span className="badge ok">OK</span>
  ) : (
    <span className="badge mal">Revisar</span>
  );
}

export default function PanelCalidad({ onVer }) {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_calidad_ep);
  return (
    <Tarjeta
      titulo="Calidad de datos"
      estado={
        datos
          ? `${datos.chequeos.filter((c) => c.n === 0).length} de ${datos.chequeos.length} sin problemas`
          : ""
      }
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() => (
        <div className="admin-herr-col una">
          <TablaSimple
            clave={(c) => c.clave}
            filas={datos.chequeos}
            columnas={[
              { titulo: "Estado", render: semaforo },
              { titulo: "Chequeo", clase: "crece", render: (c) => c.titulo },
              {
                titulo: "Casos",
                render: (c) => (c.n == null ? "—" : numero(c.n)),
                clase: "num",
              },
              {
                titulo: "",
                clase: "acciones",
                render: (c) =>
                  c.n > 0 && (
                    <button type="button" onClick={() => onVer(c.detalle_sql)}>
                      Ver
                    </button>
                  ),
              },
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
