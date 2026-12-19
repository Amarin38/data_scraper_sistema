import { createContext, useContext, useEffect, useId, useState } from "react";
import { validar } from "./validacion.js";

/** Lo comparte <Formulario>: dónde anotar los errores y si ya se intentó enviar. */
export const ContextoFormulario = createContext(null);

/**
 * Valida un control. El error se ve al salir del campo o al intentar enviar el formulario;
 * el formulario lo conoce siempre (para no enviar con errores).
 */
export function useValidacion(valor, reglas) {
  const id = useId();
  const formulario = useContext(ContextoFormulario);
  const [tocado, setTocado] = useState(false);
  const error = validar(valor, reglas);

  useEffect(() => {
    if (!formulario) return;
    formulario.registrar(id, error);
    return () => formulario.registrar(id, null);
  }, [formulario, id, error]);

  return {
    error: tocado || formulario?.intentado ? error : null,
    alSalir: () => setTocado(true),
  };
}
