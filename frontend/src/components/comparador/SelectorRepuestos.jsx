import { get } from "../../api/client.js";
import { comparador_repuestos_ep } from "../../constants.js";
import Buscador from "../controles/Buscador.jsx";
import Campo from "../controles/Campo.jsx";

// definidas fuera del componente: `Buscador` necesita un `buscar` estable
const buscar = (texto) =>
  get(comparador_repuestos_ep, { buscar: texto, limit: 20 }).then(
    (r) => r.items,
  );
const texto = (r) => `${r.Codigo} · ${r.Descripcion}`;

/** Agregar repuestos de a uno; se deshabilita al llegar a `max`. Quitar se hace desde cada tarjeta. */
export default function SelectorRepuestos({ cantidad, max, onAgregar }) {
  const lleno = cantidad >= max;

  return (
    <div className="comparador-selector">
      <Campo titulo="Agregar repuesto" clase="comparador-buscar">
        <Buscador
          buscar={buscar}
          texto={texto}
          onElegir={onAgregar}
          placeholder={
            lleno
              ? `Máximo ${max}: quitá uno para agregar otro`
              : "Código o descripción"
          }
          etiqueta="Agregar repuesto"
          disabled={lleno}
        />
      </Campo>
    </div>
  );
}
