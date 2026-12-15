import Marco from "./Marco.jsx";
import PanelCalidad from "./PanelCalidad.jsx";
import PanelImagenes from "./PanelImagenes.jsx";
import PanelUsuarios from "./PanelUsuarios.jsx";

// Izquierda: Calidad arriba y Usuarios abajo. Derecha: Imágenes.
export default function PanelUsuariosCalidadImagenes({ onVer }) {
  return (
    <Marco titulo="Calidad, usuarios e imágenes">
      <div className="admin-doble">
        <div className="admin-doble-col">
          <PanelCalidad onVer={onVer} />
          <PanelUsuarios />
        </div>
        <PanelImagenes />
      </div>
    </Marco>
  );
}
