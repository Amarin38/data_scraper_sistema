import { useState } from "react";
import { patch, post } from "../../api/client.js";
import { admin_usuarios_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import BadgeActivo from "../controles/BadgeActivo.jsx";
import Boton from "../controles/Boton.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Icono from "../controles/Icono.jsx";
import Pestanas from "../controles/Pestanas.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import EditorUsuario from "./EditorUsuario.jsx";
import { fecha } from "./formato.js";

const NUEVO = "nuevo";

export default function PanelUsuarios({ rol, onRol }) {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_usuarios_ep);
  const { datos: opciones, error: errorOpciones } = useAdminDatos(
    `${admin_usuarios_ep}/opciones`,
  );
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState(null); // null, NUEVO o el usuario
  const [aviso, setAviso] = useState(null);
  const listo = !!datos && !!opciones;

  // si falla, el error sube al editor, que lo muestra y queda abierto
  async function guardar(cuerpo, mensaje) {
    if (editando === NUEVO) await post(admin_usuarios_ep, cuerpo);
    else await patch(`${admin_usuarios_ep}/${editando.id}`, cuerpo);
    setAviso(mensaje);
    setEditando(null);
    recargar();
  }

  const q = busqueda.trim().toLowerCase();
  const visibles = (datos ?? []).filter(
    (u) =>
      (!rol || u.tipo === rol) &&
      (!q || u.usuario.toLowerCase().includes(q) || u.cabecera?.toLowerCase().includes(q)),
  );
  const cuantos = (r) => datos.filter((u) => u.tipo === r).length;

  return (
    <Tarjeta
      titulo="Usuarios"
      estado={aviso}
      error={error ?? errorOpciones}
      listo={listo}
      cargando={cargando}
      onActualizar={recargar}
      acciones={
        <Boton
          chico
          variante="principal"
          icono={<Icono nombre="mas" />}
          disabled={!listo}
          onClick={() => setEditando(NUEVO)}
        >
          Crear usuario
        </Boton>
      }
    >
      {() => (
        <div className="admin-herr-col">
          <div className="admin-form">
            <CampoTexto
              tipo="search"
              valor={busqueda}
              onCambio={setBusqueda}
              placeholder="Buscar usuario o cabecera"
              aria-label="Buscar usuario o cabecera"
            />
            <Pestanas
              chico
              etiqueta="Filtrar por rol"
              opciones={[
                ["", `Todos ${datos.length}`],
                ...opciones.roles.map((r) => [r, `${r} ${cuantos(r)}`]),
              ]}
              valor={rol}
              onCambio={onRol}
            />
          </div>
          <TablaSimple
            clave={(u) => u.id}
            filas={visibles}
            vacio="Ningún usuario coincide"
            onFila={setEditando}
            columnas={[
              { titulo: "Usuario", clase: "fuerte", render: (u) => u.usuario },
              { titulo: "Rol", render: (u) => u.tipo },
              { titulo: "Cabecera", clase: "crece", render: (u) => u.cabecera ?? "—" },
              { titulo: "Último login", render: (u) => fecha(u.ultimo_login) },
              { titulo: "Estado", render: (u) => <BadgeActivo activo={u.activo} /> },
              {
                titulo: "",
                clase: "acciones",
                // el clic sube a la fila; el botón está para llegar con el teclado
                render: (u) => (
                  <Boton
                    chico
                    variante="sutil"
                    icono={<Icono nombre="editar" />}
                    aria-label={`Editar ${u.usuario}`}
                  />
                ),
              },
            ]}
          />

          {editando && (
            <EditorUsuario
              usuario={editando === NUEVO ? null : editando}
              opciones={opciones}
              onGuardar={(cuerpo) =>
                guardar(cuerpo, editando === NUEVO ? `${cuerpo.usuario} creado` : `${editando.usuario} actualizado`)
              }
              onCerrarSesiones={() =>
                guardar({ cerrar_sesiones: true }, `Sesiones de ${editando.usuario} cerradas`)
              }
              onCancelar={() => setEditando(null)}
            />
          )}
        </div>
      )}
    </Tarjeta>
  );
}
