import { useState } from "react";
import { borrar, post } from "../../../api/client.js";
import { admin_conexiones_ep } from "../../../constants.js";
import Badge from "../../controles/Badge.jsx";
import Boton from "../../controles/Boton.jsx";
import TablaSimple from "../../controles/TablaSimple.jsx";
import Tarjeta from "../../controles/Tarjeta.jsx";
import { duracion } from "../formato.js";

const ESTADOS = { idle: "Inactiva", active: "Trabajando" };
// la conexión que escucha los avisos en tiempo real: siempre inactiva, y no se puede cerrar
const esAvisos = (c) => /^listen\b/i.test(c.consulta);

function estado(c) {
  if (esAvisos(c)) return <Badge tono="ok">Avisos</Badge>;
  if (c.estado?.startsWith("idle in")) return <Badge tono="aviso">En transacción</Badge>;
  return <Badge>{ESTADOS[c.estado] ?? c.estado ?? "—"}</Badge>;
}

export default function BloqueConexiones({ fuentes }) {
  const { datos, error, recargar } = fuentes.salud;
  const [aviso, setAviso] = useState(null);

  async function accion(promesa, mensaje) {
    try {
      setAviso(mensaje(await promesa));
    } catch (e) {
      setAviso(e.message);
    }
    recargar();
  }

  return (
    <Tarjeta
      titulo="Conexiones"
      estado={aviso}
      error={error}
      listo={!!datos}
      acciones={
        <Boton
          chico
          title="Cierra las inactivas hace más de 5 minutos (la de los avisos no se toca)"
          onClick={() =>
            accion(
              post(`${admin_conexiones_ep}/cerrar-inactivas?minutos=5`, {}),
              (r) => `${r.cerradas} cerradas`,
            )
          }
        >
          Cerrar inactivas
        </Boton>
      }
    >
      {() => (
        <TablaSimple
          clave={(c) => c.pid}
          vacio="No hay otras conexiones"
          filas={datos.conexiones}
          columnas={[
            { titulo: "Estado", render: estado },
            {
              titulo: "Usuario",
              render: (c) => (
                <span title={`PID ${c.pid} · ${c.origen}${c.aplicacion ? ` · ${c.aplicacion}` : ""}`}>
                  {c.usuario}
                </span>
              ),
            },
            { titulo: "Hace", clase: "num", render: (c) => duracion(c.segundos) },
            {
              titulo: "Última consulta",
              clase: "sql",
              render: (c) => <span title={c.consulta}>{c.consulta}</span>,
            },
            {
              titulo: "",
              clase: "acciones",
              render: (c) =>
                c.estado === "idle" &&
                !esAvisos(c) && (
                  <Boton
                    chico
                    variante="peligro"
                    onClick={() =>
                      accion(
                        borrar(`${admin_conexiones_ep}/${c.pid}`),
                        () => `Conexión ${c.pid} cerrada`,
                      )
                    }
                  >
                    Cerrar
                  </Boton>
                ),
            },
          ]}
        />
      )}
    </Tarjeta>
  );
}
