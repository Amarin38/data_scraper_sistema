import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";

const Flecha = ({ d }) => (
  <svg
    width="8"
    height="8"
    viewBox="0 0 8 8"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);

/**
 * Número con decimales y flechas para subir/bajar de a `paso` (mínimo, máximo de meses…).
 * valor y onCambio en texto ("" = vacío). min (def. 0) y max acotan las flechas y validan.
 */
export default function CampoDecimal({
  titulo,
  valor,
  onCambio,
  min = 0,
  max,
  paso = 1,
  requerido,
  validar,
  error,
  clase,
  onBlur,
}) {
  const v = useValidacion(valor, { requerido, min, max, validar });
  const mensaje = error ?? v.error;

  function mover(delta) {
    let n = Math.round((Number(valor || 0) + delta) * 1000) / 1000;
    if (n < min) n = min;
    if (max != null && n > max) n = max;
    onCambio(String(n));
  }

  return (
    <Campo titulo={titulo} error={mensaje} clase={clase}>
      <div className="num-caja" aria-invalid={mensaje ? "true" : undefined}>
        <input
          type="number"
          min={min}
          max={max}
          step={paso}
          value={valor ?? ""}
          onChange={(e) => onCambio(e.target.value)}
          onBlur={(e) => {
            v.alSalir();
            onBlur?.(e);
          }}
          aria-label={titulo}
        />
        <div className="num-pasos">
          <button type="button" tabIndex={-1} aria-label="Subir" onClick={() => mover(paso)}>
            <Flecha d="M1 5.5 4 2.5 7 5.5" />
          </button>
          <button type="button" tabIndex={-1} aria-label="Bajar" onClick={() => mover(-paso)}>
            <Flecha d="M1 2.5 4 5.5 7 2.5" />
          </button>
        </div>
      </div>
    </Campo>
  );
}
