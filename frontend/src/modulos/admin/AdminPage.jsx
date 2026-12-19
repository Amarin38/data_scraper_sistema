import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { get } from "../../api/client.js";
import { useAuth } from "../../auth/AuthContext.jsx";
import { esOwner } from "../../auth/esOwner.js";
import ConsolaSql from "../../components/admin/ConsolaSql.jsx";
import Badge from "../../components/controles/Badge.jsx";
import Mensaje from "../../components/controles/Mensaje.jsx";
import Pestanas from "../../components/controles/Pestanas.jsx";
import { admin_base_ep } from "../../constants.js";

// cada herramienta se descarga y se monta la primera vez que se abre; después queda oculta
const PANELES = {
  salud: lazy(() => import("../../components/admin/PanelSalud.jsx")),
  carga: lazy(() => import("../../components/admin/PanelCargaCopia.jsx")),
  calidad: lazy(() => import("../../components/admin/PanelCalidadImagenes.jsx")),
  usuarios: lazy(() => import("../../components/admin/PanelUsuarios.jsx")),
  permisos: lazy(() => import("../../components/admin/PanelPermisos.jsx")),
};

const PESTANAS = [
  ["sql", "Consulta"],
  ["der", "DER"],
  ["salud", "Salud"],
  ["carga", "Carga y copia"],
  ["calidad", "Calidad e imágenes"],
  ["usuarios", "Usuarios"],
  ["permisos", "Permisos"],
];

function Admin() {
  const [vista, setVista] = useState("sql");
  const [abiertas, setAbiertas] = useState(() => new Set());
  const [base, setBase] = useState(null);
  const consola = useRef(null);

  useEffect(() => {
    let vivo = true;
    get(admin_base_ep)
      .then((d) => {
        if (vivo) setBase(d.base);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  function abrir(clave) {
    setVista(clave);
    if (clave in PANELES)
      setAbiertas((a) => (a.has(clave) ? a : new Set(a).add(clave)));
  }

  // "Ver" de Calidad: abre la consulta en la consola y la ejecuta
  function verEnConsola(consulta) {
    setVista("sql");
    consola.current?.consultar(consulta);
  }

  const esProd = !!base && !base.endsWith("_test");

  return (
    <div className="pagina">
      <div className="filtros admin-barra">
        <div className="admin-grupo">
          <Badge tono={esProd ? "aviso" : "neutro"}>Base: {base ?? "…"}</Badge>
          <Pestanas
            opciones={PESTANAS}
            valor={vista}
            onCambio={abrir}
            etiqueta="Herramientas"
          />
        </div>
      </div>

      <ConsolaSql ref={consola} vista={vista} onVista={setVista} />

      {Object.entries(PANELES).map(
        ([clave, Panel]) =>
          abiertas.has(clave) && (
            <div
              key={clave}
              className="contenido admin-cuerpo admin-simple"
              hidden={vista !== clave}
            >
              <Suspense fallback={<Mensaje tipo="cargando" />}>
                <Panel onVer={verEnConsola} />
              </Suspense>
            </div>
          ),
      )}
    </div>
  );
}

export default function AdminPage() {
  const { usuario } = useAuth();
  if (!esOwner(usuario)) return <Navigate to="/" replace />;
  return <Admin />;
}
