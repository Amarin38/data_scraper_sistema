import Badge from "../../controles/Badge.jsx";
import TablaSimple from "../../controles/TablaSimple.jsx";
import Tarjeta from "../../controles/Tarjeta.jsx";
import { fecha } from "../formato.js";
import { atrasoServidor, filasServidor } from "./servidor.js";

const TEXTOS = { ok: "OK", aviso: "Revisar", mal: "Mal" };

export default function BloqueServidor({ fuentes }) {
  const { datos, error } = fuentes.servidor;
  return (
    <Tarjeta
      titulo="Servidor"
      estado={datos && (atrasoServidor(datos) ?? `Medido ${fecha(datos.fecha)}`)}
      error={error}
      listo={!!datos}
    >
      {() => (
        <TablaSimple
          clave={(f) => f.titulo}
          filas={filasServidor(datos)}
          columnas={[
            {
              titulo: "Estado",
              render: (f) => f.tono && <Badge tono={f.tono}>{TEXTOS[f.tono]}</Badge>,
            },
            { titulo: "Qué", render: (f) => f.titulo },
            { titulo: "Detalle", clase: "crece", render: (f) => f.valor },
          ]}
        />
      )}
    </Tarjeta>
  );
}
