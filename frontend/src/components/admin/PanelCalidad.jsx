import { admin_calidad_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { numero } from "./formato.js";

function semaforo(c) {
  if (c.error)
    return (
      <Badge tono="mal" titulo={c.error}>
        Falló
      </Badge>
    );
  return c.n === 0 ? <Badge tono="ok">OK</Badge> : <Badge tono="mal">Revisar</Badge>;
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
                    <Boton chico onClick={() => onVer(c.detalle_sql)}>
                      Ver
                    </Boton>
                  ),
              },
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
