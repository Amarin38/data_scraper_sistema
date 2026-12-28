import { useState } from "react";
import Tarjeta from "../controles/Tarjeta.jsx";
import PanelPermisos from "./PanelPermisos.jsx";
import PanelUsuarios from "./PanelUsuarios.jsx";

/** Quién entra (usuarios) y qué ve (permisos de su rol). El rol filtrado se marca en la grilla. */
export default function PanelAccesos() {
  const [rol, setRol] = useState("");
  return (
    <Tarjeta marco titulo="Usuarios y permisos">
      <div className="admin-doble accesos">
        <PanelUsuarios rol={rol} onRol={setRol} />
        <PanelPermisos rol={rol} />
      </div>
    </Tarjeta>
  );
}
