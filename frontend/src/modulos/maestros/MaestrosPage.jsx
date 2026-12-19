import { useState } from "react";
import Pestanas from "../../components/controles/Pestanas.jsx";
import PanelCabeceras from "../../components/maestros/PanelCabeceras.jsx";
import PanelLineas from "../../components/maestros/PanelLineas.jsx";
import PanelProveedores from "../../components/maestros/PanelProveedores.jsx";

// cada pestaña pide sus datos la primera vez que se abre; después queda montada y oculta
const PANELES = {
  proveedores: PanelProveedores,
  cabeceras: PanelCabeceras,
  lineas: PanelLineas,
};

const PESTANAS = [
  ["proveedores", "Proveedores"],
  ["cabeceras", "Cabeceras"],
  ["lineas", "Líneas"],
];

export default function MaestrosPage() {
  const [vista, setVista] = useState("proveedores");
  const [abiertas, setAbiertas] = useState(() => new Set(["proveedores"]));

  function abrir(clave) {
    setVista(clave);
    setAbiertas((a) => (a.has(clave) ? a : new Set(a).add(clave)));
  }

  return (
    <div className="pagina">
      <div className="filtros admin-barra">
        <div className="admin-grupo">
          <Pestanas
            opciones={PESTANAS}
            valor={vista}
            onCambio={abrir}
            etiqueta="Tablas maestras"
          />
        </div>
      </div>

      {Object.entries(PANELES).map(
        ([clave, Panel]) =>
          abiertas.has(clave) && (
            <div
              key={clave}
              className="contenido admin-cuerpo admin-simple"
              hidden={vista !== clave}
            >
              <Panel />
            </div>
          ),
      )}
    </div>
  );
}
