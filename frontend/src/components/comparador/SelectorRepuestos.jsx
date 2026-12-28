import { get } from "../../api/client.js";
import { comparador_repuestos_ep } from "../../constants.js";
import Buscador from "../controles/Buscador.jsx";
import Campo from "../controles/Campo.jsx";

const buscar = (texto) => get(comparador_repuestos_ep, { buscar: texto });
const clave = (r) => r.IDRepuesto;
const texto = (r) => `${r.Codigo} · ${r.Descripcion}`;

/** Marcar agrega y desmarcar quita. `elegidos` = repuestos que se listan antes de escribir. */
export default function SelectorRepuestos({
  ids,
  elegidos,
  max = Infinity,
  onAgregar,
  onQuitar,
}) {
  const lleno = ids.length >= max;
  return (
    <Campo titulo="Agregar repuesto" clase="comparador-buscar" elemento="div">
      <Buscador
        buscar={buscar}
        clave={clave}
        texto={texto}
        inicial={elegidos}
        seleccion={new Set(ids)}
        onAlternar={(r, marcado) => {
          if (marcado) onQuitar(r.IDRepuesto);
          else if (!lleno) onAgregar(r);
        }}
        aviso={lleno ? `Máximo ${max}: destildá uno para cambiarlo` : null}
        etiqueta="Agregar repuesto"
      />
    </Campo>
  );
}
