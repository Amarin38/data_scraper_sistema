import { useState } from "react";
import { put } from "../../api/client.js";
import { admin_permisos_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Boton from "../controles/Boton.jsx";
import Casilla from "../controles/Casilla.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";

/** Grilla secciones × roles. `rol`: el filtrado en Usuarios, su columna se marca. */
export default function PanelPermisos({ rol: marcado }) {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_permisos_ep);
  const [borrador, setBorrador] = useState(null); // null = sin cambios sin guardar
  const [aviso, setAviso] = useState(null);

  const permisos = borrador ?? datos?.permisos ?? {};

  function alternar(rol, seccion) {
    const actuales = new Set(permisos[rol] ?? []);
    if (actuales.has(seccion)) actuales.delete(seccion);
    else actuales.add(seccion);
    setBorrador({ ...permisos, [rol]: [...actuales] });
  }

  async function guardar() {
    try {
      await put(admin_permisos_ep, { permisos });
      setBorrador(null);
      setAviso("Permisos guardados");
      recargar();
    } catch (e) {
      setAviso(e.message);
    }
  }

  return (
    <Tarjeta
      titulo="Permisos por rol"
      estado={borrador ? "Cambios sin guardar" : aviso}
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
      acciones={
        borrador && (
          <>
            <Boton chico variante="principal" onClick={guardar}>
              Guardar
            </Boton>
            <Boton chico onClick={() => setBorrador(null)}>
              Descartar
            </Boton>
          </>
        )
      }
    >
      {() => (
        <div className="admin-herr-col">
          <p className="admin-nota">
            El Owner ve todo siempre. La pestaña Admin es solo del Owner.
          </p>
          <TablaSimple
            clave={(s) => s.id}
            filas={datos.secciones}
            columnas={[
              { titulo: "Sección", clase: "crece", render: (s) => s.nombre },
              ...datos.roles.map((rol) => ({
                titulo: rol,
                clase: rol === marcado ? "tilde marcada" : "tilde",
                render: (s) => (
                  <Casilla
                    marcado={(permisos[rol] ?? []).includes(s.id)}
                    onCambio={() => alternar(rol, s.id)}
                    aria-label={`${rol}: ${s.nombre}`}
                  />
                ),
              })),
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
