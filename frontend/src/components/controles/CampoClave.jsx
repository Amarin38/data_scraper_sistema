import { useState } from "react";
import Campo from "./Campo.jsx";
import Icono from "./Icono.jsx";
import { useValidacion } from "./useValidacion.js";

/** Contraseña oculta, con botón para mostrarla. Validación: requerido, minLargo, maxLargo, validar.
 *  pie: texto chico debajo (ej. aviso de Bloq Mayús). onBlur propio se suma al de la validación. */
export default function CampoClave({
  titulo,
  valor,
  onCambio,
  error,
  clase,
  requerido,
  minLargo,
  maxLargo,
  validar,
  pie,
  onBlur,
  ...resto
}) {
  const [ver, setVer] = useState(false);
  const v = useValidacion(valor, { requerido, minLargo, maxLargo, validar });
  const mensaje = error ?? v.error;
  return (
    <Campo titulo={titulo} error={mensaje} pie={pie} clase={clase} elemento="div">
      <div className="control-caja" aria-invalid={mensaje ? "true" : undefined}>
        <input
          type={ver ? "text" : "password"}
          value={valor ?? ""}
          onChange={(e) => onCambio(e.target.value)}
          onBlur={(e) => {
            v.alSalir(e);
            onBlur?.(e);
          }}
          maxLength={maxLargo}
          autoComplete="new-password"
          aria-label={titulo}
          aria-required={requerido || undefined}
          {...resto}
        />
        <button
          type="button"
          onClick={() => setVer((x) => !x)}
          aria-label={ver ? "Ocultar" : "Mostrar"}
          title={ver ? "Ocultar" : "Mostrar"}
        >
          <Icono nombre={ver ? "ojoNo" : "ojo"} />
        </button>
      </div>
    </Campo>
  );
}
