import { memo, useState } from "react";
import PanelEsquema from "./PanelEsquema.jsx";
import PanelGuardadas from "./PanelGuardadas.jsx";
import PanelHistorial from "./PanelHistorial.jsx";

const PESTANAS = [
  ["esquema", "Esquema"],
  ["historial", "Historial"],
  ["guardadas", "Guardadas"],
];

// Panel derecho: el esquema queda montado (oculto); historial y guardadas se piden al abrirlas.
export default memo(function Lateral({
  obtenerSql,
  onInsertar,
  onConsultar,
  onCargar,
}) {
  const [vista, setVista] = useState("esquema");
  return (
    <>
      <header className="admin-panel-cab" role="tablist">
        {PESTANAS.map(([clave, titulo]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={vista === clave}
            className={`admin-pestana${vista === clave ? " activa" : ""}`}
            onClick={() => setVista(clave)}
          >
            {titulo}
          </button>
        ))}
      </header>
      <div className="admin-lateral-vista" hidden={vista !== "esquema"}>
        <PanelEsquema onInsertar={onInsertar} onConsultar={onConsultar} />
      </div>
      {vista === "historial" && (
        <div className="admin-lateral-vista">
          <PanelHistorial onCargar={onCargar} />
        </div>
      )}
      {vista === "guardadas" && (
        <div className="admin-lateral-vista">
          <PanelGuardadas obtenerSql={obtenerSql} onCargar={onCargar} />
        </div>
      )}
    </>
  );
});
