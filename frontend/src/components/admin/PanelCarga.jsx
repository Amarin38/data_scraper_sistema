import { admin_cargas_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Badge from "../controles/Badge.jsx";
import Datos from "../controles/Datos.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { duracion, fecha } from "./formato.js";

function resultado(c) {
  if (c.codigo === null) return <Badge>En curso</Badge>;
  return c.codigo === 0 ? (
    <Badge tono="ok">OK</Badge>
  ) : (
    <Badge tono="mal">Error {c.codigo}</Badge>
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
          <Datos
            chico
            items={datos.fechas.map((f) => [`${f.tabla} hasta`, fecha(f.valor)])}
          />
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
