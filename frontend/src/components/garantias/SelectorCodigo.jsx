import { CATEGORIAS, iconoDe } from "./formato.js";
import IconoResolucion from "./IconoResolucion.jsx";

/**
 * Resultado como píldoras en 4 columnas (una por categoría).
 * valor: IDCodigo elegido (texto); actual: el guardado (se muestra aunque esté de baja).
 */
export default function SelectorCodigo({ codigos, valor, actual, onCambio }) {
  return (
    <div className="gar-selector-codigo" role="group" aria-label="Resultado">
      {CATEGORIAS.map(([categoria, nombre]) => (
        <div key={categoria} className="gar-selector-col">
          <span className="gar-selector-titulo">{nombre}</span>
          {codigos
            .filter(
              (c) =>
                c.Categoria === categoria &&
                (c.Activo || String(c.IDCodigo) === actual),
            )
            .map((c) => {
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
            })}
        </div>
      ))}
    </div>
  );
}
