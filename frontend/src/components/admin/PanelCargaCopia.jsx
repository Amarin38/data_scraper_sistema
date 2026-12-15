import Marco from "./Marco.jsx";
import PanelCarga from "./PanelCarga.jsx";
import PanelCopia from "./PanelCopia.jsx";

export default function PanelCargaCopia() {
  return (
    <Marco titulo="Carga de datos y copia a test">
      <div className="admin-doble">
        <PanelCarga />
        <PanelCopia />
      </div>
    </Marco>
  );
}
