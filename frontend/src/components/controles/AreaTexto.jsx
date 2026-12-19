import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";

/**
 * Texto largo (varias líneas). contador: muestra "n / maxLargo" debajo.
 * Validación: requerido, minLargo, maxLargo (además corta lo que se escribe de más), validar.
 */
export default function AreaTexto({
  titulo,
  valor,
  onCambio,
  error,
  clase,
  requerido,
  minLargo,
  maxLargo,
  validar,
  contador = false,
  onBlur,
  ...resto
}) {
  const v = useValidacion(valor, { requerido, minLargo, maxLargo, validar });
  const mensaje = error ?? v.error;
  const pie = contador && maxLargo ? `${(valor ?? "").length} / ${maxLargo}` : undefined;
  return (
    <Campo titulo={titulo} error={mensaje} pie={pie} clase={clase}>
      <textarea
        className="control control-area"
        value={valor ?? ""}
        onChange={(e) => onCambio(e.target.value)}
        onBlur={(e) => {
          v.alSalir();
          onBlur?.(e);
        }}
        maxLength={maxLargo}
        aria-invalid={mensaje ? "true" : undefined}
        aria-required={requerido || undefined}
        {...resto}
      />
    </Campo>
  );
}
