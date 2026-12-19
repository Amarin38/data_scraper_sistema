import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";

/**
 * Entero sin signo: solo acepta dígitos (teclado numérico en el celular).
 * maxDigitos corta lo que se escribe de más; min y max controlan el valor.
 */
export default function CampoNumero({
  titulo,
  valor,
  onCambio,
  error,
  clase,
  maxDigitos = 9,
  min,
  max,
  requerido,
  validar,
  onBlur,
  ...resto
}) {
  const v = useValidacion(valor, { requerido, min, max, validar });
  const mensaje = error ?? v.error;
  return (
    <Campo titulo={titulo} error={mensaje} clase={clase}>
      <input
        className="control"
        inputMode="numeric"
        value={valor ?? ""}
        onChange={(e) => onCambio(e.target.value.replace(/\D/g, ""))}
        onBlur={(e) => {
          v.alSalir();
          onBlur?.(e);
        }}
        maxLength={maxDigitos}
        aria-invalid={mensaje ? "true" : undefined}
        aria-required={requerido || undefined}
        {...resto}
      />
    </Campo>
  );
}
