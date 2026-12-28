import { useState } from "react";
import Badge from "../../controles/Badge.jsx";
import Boton from "../../controles/Boton.jsx";
import Pestanas from "../../controles/Pestanas.jsx";
import TablaSimple from "../../controles/TablaSimple.jsx";
import Tarjeta from "../../controles/Tarjeta.jsx";
import { numero } from "../formato.js";

function semaforo(c) {
  if (c.error)
    return (
      <Badge tono="mal" titulo={c.error}>
        Falló
      </Badge>
    );
  return c.n === 0 ? <Badge tono="ok">OK</Badge> : <Badge tono="aviso">Revisar</Badge>;
}

export default function BloqueCalidad({ fuentes, onVer }) {
  const { datos, error } = fuentes.calidad;
  const [vista, setVista] = useState("revisar");
  const chequeos = datos?.chequeos ?? [];
  const revisar = chequeos.filter((c) => c.n !== 0);
  return (
    <Tarjeta
      titulo="Calidad de datos"
      error={error}
      listo={!!datos}
      acciones={
        <Pestanas
          chico
          etiqueta="Chequeos"
          opciones={[
            ["revisar", `Para revisar ${revisar.length}`],
            ["todos", `Todos ${chequeos.length}`],
          ]}
          valor={vista}
          onCambio={setVista}
        />
      }
    >
      <TablaSimple
        clave={(c) => c.clave}
        filas={vista === "todos" ? chequeos : revisar}
        vacio={`Los ${chequeos.length} chequeos están bien`}
        columnas={[
          { titulo: "Estado", render: semaforo },
          { titulo: "Chequeo", clase: "crece", render: (c) => c.titulo },
          { titulo: "Casos", clase: "num", render: (c) => numero(c.n) },
          {
            titulo: "",
            clase: "acciones",
            render: (c) =>
              c.n > 0 && (
                <Boton chico title="Abre los casos en Consulta" onClick={() => onVer(c.detalle_sql)}>
                  Ver
                </Boton>
              ),
          },
        ]}
      />
    </Tarjeta>
  );
}
