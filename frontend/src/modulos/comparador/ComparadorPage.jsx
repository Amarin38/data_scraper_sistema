import { useState } from "react";
import VistaResumen from "../../components/comparador/VistaResumen.jsx";
import VistaTabla from "../../components/comparador/VistaTabla.jsx";
import Pestanas from "../../components/controles/Pestanas.jsx";

const PESTANAS = [
  ["resumen", "Resumen (hasta 4)"],
  ["tabla", "Tabla (sin límite)"],
];

export default function ComparadorPage() {
  const [vista, setVista] = useState("resumen");

  return (
    <div className="pagina">
      <div className="filtros admin-barra">
        <div className="admin-grupo">
          <Pestanas
            opciones={PESTANAS}
            valor={vista}
            onCambio={setVista}
            etiqueta="Comparador de repuestos"
          />
        </div>
      </div>

      <div
        className="contenido admin-cuerpo admin-simple"
        hidden={vista !== "resumen"}
      >
        <VistaResumen />
      </div>
      <div
        className="contenido admin-cuerpo admin-simple"
        hidden={vista !== "tabla"}
      >
        <VistaTabla />
      </div>
    </div>
  );
}
