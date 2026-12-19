import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";

/** opciones = [[valor, texto]]; `vacio` agrega una primera opción con valor "". Validación: requerido, validar. */
export default function Desplegable({
  titulo,
  valor,
  onCambio,
  opciones,
  vacio,
  error,
  clase,
  requerido,
  validar,
  onBlur,
  ...resto
}) {
  const v = useValidacion(valor, { requerido, validar });
  const mensaje = error ?? v.error;
  return (
    <Campo titulo={titulo} error={mensaje} clase={clase}>
      <select
        className="control"
        value={valor ?? ""}
        onChange={(e) => onCambio(e.target.value)}
        onBlur={(e) => {
          v.alSalir();
          onBlur?.(e);
        }}
        aria-invalid={mensaje ? "true" : undefined}
        aria-required={requerido || undefined}
        {...resto}
      >
        {vacio != null && <option value="">{vacio}</option>}
        {opciones.map(([op, texto]) => (
          <option key={op} value={op}>
            {texto}
          </option>
        ))}
      </select>
    </Campo>
  );
}
