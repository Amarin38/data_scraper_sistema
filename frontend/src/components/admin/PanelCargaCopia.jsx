import Tarjeta from "../controles/Tarjeta.jsx";
import PanelCarga from "./PanelCarga.jsx";
import PanelCopia from "./PanelCopia.jsx";

export default function PanelCargaCopia() {
  return (
    <Tarjeta marco titulo="Carga de datos y copia a test">
      <div className="admin-doble">
        <PanelCarga />
        <PanelCopia />
      </div>
    </Tarjeta>
  );
}
