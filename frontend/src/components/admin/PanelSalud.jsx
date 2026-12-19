import { useState } from "react";
import { borrar, post } from "../../api/client.js";
import { admin_conexiones_ep, admin_salud_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Boton from "../controles/Boton.jsx";
import Datos from "../controles/Datos.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { duracion, fecha, numero, tam } from "./formato.js";

export default function PanelSalud() {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_salud_ep);
  const [aviso, setAviso] = useState(null);

  async function accion(promesa, mensaje) {
    try {
      const r = await promesa;
      setAviso(mensaje(r));
    } catch (e) {
      setAviso(e.message);
    }
    recargar();
  }

  const cerrar = (pid) =>
    accion(
      borrar(`${admin_conexiones_ep}/${pid}`),
      () => `Conexión ${pid} cerrada`,
    );
  const cerrarInactivas = () =>
    accion(
      post(`${admin_conexiones_ep}/cerrar-inactivas?minutos=5`, {}),
      (r) => `${r.cerradas} conexiones inactivas cerradas`,
    );

  return (
    <Tarjeta
      marco
      titulo="Salud de la base"
      estado={
        aviso ??
        (datos?.stats_desde
          ? `Estadísticas desde ${fecha(datos.stats_desde)}`
          : "")
      }
      acciones={
        <Boton
          chico
          onClick={cerrarInactivas}
          title="Cierra las conexiones inactivas hace más de 5 minutos"
        >
          Cerrar inactivas
        </Boton>
      }
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() => (
        <div className="admin-herr-salud">
          <Datos
            chico
            clase="ancha"
            items={[
              ["Base", datos.base],
              ["Tamaño", tam(datos.bytes_base)],
              ["Conexiones", `${datos.conexiones.length} / ${datos.max_conexiones}`],
              ["shared_buffers", datos.shared_buffers],
              ["work_mem", datos.work_mem],
              ["PostgreSQL", datos.version],
            ]}
          />

          <Tarjeta titulo="Conexiones" clase="ancha">
            <TablaSimple
              clave={(c) => c.pid}
              vacio="No hay otras conexiones"
              filas={datos.conexiones}
              columnas={[
                { titulo: "PID", render: (c) => c.pid },
                { titulo: "Usuario", render: (c) => c.usuario },
                { titulo: "Origen", render: (c) => c.origen },
                { titulo: "Estado", render: (c) => c.estado ?? "—" },
                {
                  titulo: "Hace",
                  render: (c) => duracion(c.segundos),
                  clase: "num",
                },
                { titulo: "Aplicación", render: (c) => c.aplicacion || "—" },
                {
                  titulo: "Última consulta",
                  render: (c) => c.consulta,
                  clase: "sql",
                },
                {
                  titulo: "",
                  clase: "acciones",
                  render: (c) =>
                    c.estado === "idle" && (
                      <Boton chico variante="peligro" onClick={() => cerrar(c.pid)}>
                        Cerrar
                      </Boton>
                    ),
                },
              ]}
            />
          </Tarjeta>

          <Tarjeta titulo="Tablas más grandes">
            <TablaSimple
              clave={(t) => t.tabla}
              filas={datos.tablas}
              columnas={[
                { titulo: "Tabla", render: (t) => t.tabla },
                { titulo: "Tamaño", render: (t) => tam(t.bytes), clase: "num" },
                {
                  titulo: "Vivas",
                  render: (t) => numero(t.filas_vivas),
                  clase: "num",
                },
                {
                  titulo: "Muertas",
                  render: (t) => numero(t.filas_muertas),
                  clase: "num",
                },
                {
                  titulo: "Autovacuum",
                  render: (t) => fecha(t.ultimo_autovacuum),
                },
              ]}
            />
          </Tarjeta>

          <Tarjeta titulo="Índices sin uso">
            <TablaSimple
              clave={(i) => i.indice}
              vacio="No hay índices sin uso"
              filas={datos.indices_sin_uso}
              columnas={[
                { titulo: "Índice", render: (i) => i.indice },
                { titulo: "Tabla", render: (i) => i.tabla },
                { titulo: "Tamaño", render: (i) => tam(i.bytes), clase: "num" },
              ]}
            />
          </Tarjeta>
        </div>
      )}
    </Tarjeta>
  );
}
