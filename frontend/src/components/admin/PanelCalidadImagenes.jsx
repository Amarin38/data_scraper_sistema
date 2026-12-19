import Tarjeta from "../controles/Tarjeta.jsx";
import PanelCalidad from "./PanelCalidad.jsx";
import PanelImagenes from "./PanelImagenes.jsx";

export default function PanelCalidadImagenes({ onVer }) {
  return (
    <Tarjeta marco titulo="Calidad e imágenes">
      <div className="admin-doble">
        <PanelCalidad onVer={onVer} />
        <PanelImagenes />
      </div>
    </Tarjeta>
  );
}
