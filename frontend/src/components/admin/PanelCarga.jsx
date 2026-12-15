import { admin_cargas_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import { duracion, fecha } from "./formato.js";
import Tarjeta from "./Tarjeta.jsx";
import TablaSimple from "./TablaSimple.jsx";

function resultado(c) {
  if (c.codigo === null) return <span className="badge neutro">En curso</span>;
  return c.codigo === 0 ? (
    <span className="badge ok">OK</span>
  ) : (
    <span className="badge mal">Error {c.codigo}</span>
  );
}

export default function PanelCarga() {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_cargas_ep);
  return (
    <Tarjeta
      titulo="Carga de datos"
      estado={datos?.en_curso ? "Hay una carga en curso" : ""}
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() => (
        <div className="admin-herr-col">
          <div className="admin-kpis">
            {datos.fechas.map((f) => (
              <div key={f.tabla} className="admin-kpi">
                <span>{f.tabla} hasta</span>
                <strong>{fecha(f.valor)}</strong>
              </div>
            ))}
          </div>
          <TablaSimple
            clave={(c) => c.id}
            vacio="Todavía no se registró ninguna carga (empieza con el hook de update-db.sh)"
            filas={datos.cargas}
            columnas={[
              { titulo: "Inicio", render: (c) => fecha(c.inicio) },
              { titulo: "Modo", render: (c) => c.modo },
              { titulo: "Entorno", render: (c) => c.entorno },
              {
                titulo: "Duración",
                render: (c) => duracion(c.segundos),
                clase: "num",
              },
              { titulo: "Resultado", clase: "crece", render: resultado },
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
