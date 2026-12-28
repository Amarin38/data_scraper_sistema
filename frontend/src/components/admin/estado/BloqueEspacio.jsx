import { useState } from "react";
import Badge from "../../controles/Badge.jsx";
import Pestanas from "../../controles/Pestanas.jsx";
import TablaSimple from "../../controles/TablaSimple.jsx";
import Tarjeta from "../../controles/Tarjeta.jsx";
import { fecha, numero, tam } from "../formato.js";

// nombre con una barra debajo: cuánto ocupa comparado con la más grande
const conBarra = (nombre, bytes, mayor, detalle) => (
  <span className="admin-espacio" title={detalle}>
    {nombre}
    <i style={{ "--parte": `${(bytes / mayor) * 100}%` }} />
  </span>
);

function muertas(t) {
  const muchas = t.filas_muertas > 1000 && t.filas_muertas > t.filas_vivas * 0.2;
  const n = numero(t.filas_muertas);
  return muchas ? (
    <Badge tono="aviso" titulo="Más del 20 %: conviene un VACUUM">
      {n}
    </Badge>
  ) : (
    n
  );
}

export default function BloqueEspacio({ fuentes }) {
  const { datos, error } = fuentes.salud;
  const [vista, setVista] = useState("tablas");
  const filas = (vista === "tablas" ? datos?.tablas : datos?.indices_sin_uso) ?? [];
  const mayor = filas[0]?.bytes || 1; // vienen de mayor a menor
  const tamano = { titulo: "Tamaño", clase: "num", render: (f) => tam(f.bytes) };

  const columnas = {
    tablas: [
      {
        titulo: "Tabla",
        clase: "crece",
        render: (t) =>
          conBarra(t.tabla, t.bytes, mayor, `Último autovacuum: ${fecha(t.ultimo_autovacuum)}`),
      },
      tamano,
      { titulo: "Filas", clase: "num", render: (t) => numero(t.filas_vivas) },
      { titulo: "Muertas", clase: "num", render: muertas },
    ],
    indices: [
      {
        titulo: "Índice",
        clase: "crece",
        render: (i) => conBarra(i.indice, i.bytes, mayor, `Tabla ${i.tabla}`),
      },
      { titulo: "Tabla", render: (i) => i.tabla },
      tamano,
    ],
  };

  return (
    <Tarjeta
      titulo="Espacio"
      estado={
        vista === "indices" && datos?.stats_desde
          ? `Sin lecturas desde ${fecha(datos.stats_desde)}`
          : ""
      }
      error={error}
      listo={!!datos}
      acciones={
        <Pestanas
          chico
          etiqueta="Espacio"
          opciones={[
            ["tablas", "Tablas"],
            ["indices", `Índices sin uso ${datos?.indices_sin_uso.length ?? ""}`],
          ]}
          valor={vista}
          onCambio={setVista}
        />
      }
    >
      <TablaSimple
        clave={(f) => f.indice ?? f.tabla}
        vacio="No hay índices sin uso"
        filas={filas}
        columnas={columnas[vista]}
      />
    </Tarjeta>
  );
}
