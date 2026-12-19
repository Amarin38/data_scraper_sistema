import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";
import { MASCARAS } from "./validacion.js";

/**
 * Texto libre. onCambio(valor) recibe el texto, no el evento.
 * Validación: requerido, minLargo, maxLargo (además corta lo que se escribe de más),
 * formato ("mail" | "cuit" | "telefono" | fn) y validar(fn).
 * mascara ("cuit" | fn): da forma al texto mientras se escribe.
 */
export default function CampoTexto({
  titulo,
  valor,
  onCambio,
  error,
  pie,
  clase,
  tipo = "text",
  requerido,
  minLargo,
  maxLargo,
  formato,
  validar,
  mascara,
  onBlur,
  ...resto
}) {
  const v = useValidacion(valor, { requerido, minLargo, maxLargo, formato, validar });
  const mensaje = error ?? v.error;
  const darForma = typeof mascara === "function" ? mascara : MASCARAS[mascara];
  return (
    <Campo titulo={titulo} error={mensaje} pie={pie} clase={clase}>
      <input
        className="control"
        type={tipo}
        value={valor ?? ""}
        onChange={(e) => onCambio(darForma ? darForma(e.target.value) : e.target.value)}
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
