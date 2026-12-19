import { useCallback, useMemo, useRef, useState } from "react";
import { ContextoFormulario } from "./useValidacion.js";

/**
 * <form> con la validación de los controles genéricos: al enviar muestra todos los errores
 * y solo llama a onEnviar() si no queda ninguno. Sin validación nativa del navegador.
 */
export default function Formulario({ onEnviar, children, ...resto }) {
  const errores = useRef(new Map());
  const [intentado, setIntentado] = useState(false);

  const registrar = useCallback((id, error) => {
    if (error) errores.current.set(id, error);
    else errores.current.delete(id);
  }, []);

  const contexto = useMemo(() => ({ registrar, intentado }), [registrar, intentado]);

  function enviar(e) {
    e.preventDefault();
    setIntentado(true);
    if (errores.current.size === 0) onEnviar();
  }

  return (
    <ContextoFormulario.Provider value={contexto}>
      <form noValidate onSubmit={enviar} {...resto}>
        {children}
      </form>
    </ContextoFormulario.Provider>
  );
}
