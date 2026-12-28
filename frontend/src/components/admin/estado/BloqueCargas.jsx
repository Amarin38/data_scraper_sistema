import Badge from "../../controles/Badge.jsx";
import TablaSimple from "../../controles/TablaSimple.jsx";
import Tarjeta from "../../controles/Tarjeta.jsx";
import { duracion, fecha } from "../formato.js";
import CopiaTest from "./CopiaTest.jsx";

const ULTIMAS = { alto: 15, bajo: 5 }; // las que entran sin scroll

function resultado(c) {
  if (c.codigo === null) return <Badge>En curso</Badge>;
  return c.codigo === 0 ? (
    <Badge tono="ok">OK</Badge>
  ) : (
    <Badge tono="mal">Error {c.codigo}</Badge>
  );
}

export default function BloqueCargas({ fuentes, alto }) {
  const { datos, error } = fuentes.cargas;
  return (
    <Tarjeta titulo="Últimas cargas" error={error} listo={!!datos} acciones={<CopiaTest />}>
      {() => (
        <TablaSimple
          clave={(c) => c.id}
          vacio="Todavía no se registró ninguna carga"
          filas={datos.cargas.slice(0, alto ? ULTIMAS.alto : ULTIMAS.bajo)}
          columnas={[
            { titulo: "Resultado", render: resultado },
            { titulo: "Inicio", render: (c) => fecha(c.inicio) },
            { titulo: "Modo", clase: "crece", render: (c) => `${c.modo} · ${c.entorno}` },
            { titulo: "Duración", clase: "num", render: (c) => duracion(c.segundos) },
          ]}
        />
      )}
    </Tarjeta>
  );
}
