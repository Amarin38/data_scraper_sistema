import { CATEGORIAS, iconoDe } from "./formato.js";
import IconoResolucion from "./IconoResolucion.jsx";

// "Sin falla" es un grupo aparte: va debajo de Anuladas, donde sobra lugar
const NOMBRES = new Map(CATEGORIAS);
const COLUMNAS = [
  ["PENDIENTE"],
  ["RECONOCIDA"],
  ["NO_RECONOCIDA"],
  ["ANULADA", "SIN_FALLA"],
];

/**
 * Resultado como píldoras en 4 columnas, agrupadas por categoría.
 * valor: IDCodigo elegido (texto); actual: el guardado (se muestra aunque esté de baja).
 */
export default function SelectorCodigo({ codigos, valor, actual, onCambio }) {
  const visibles = codigos.filter(
    (c) => c.Activo || String(c.IDCodigo) === actual,
  );

  function pildora(c) {
    const elegida = String(c.IDCodigo) === valor;
    return (
      <button
        key={c.IDCodigo}
        type="button"
        aria-pressed={elegida}
        className={`gar-pildora${elegida ? ` elegida gar-${c.Tono}` : ""}`}
        onClick={() => onCambio(String(c.IDCodigo))}
      >
        <IconoResolucion icono={iconoDe(c)} />
        <span className="gar-pildora-cod">{c.Codigo}</span>
        <span>{c.Descripcion}</span>
      </button>
    );
  }

  return (
    <div className="gar-selector-codigo" role="group" aria-label="Resultado">
      {COLUMNAS.map((categorias) => (
        <div key={categorias[0]} className="gar-selector-col">
          {categorias.map((categoria) => (
            <div key={categoria} className="gar-selector-grupo">
              <span className="gar-selector-titulo">{NOMBRES.get(categoria)}</span>
              {visibles.filter((c) => c.Categoria === categoria).map(pildora)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
