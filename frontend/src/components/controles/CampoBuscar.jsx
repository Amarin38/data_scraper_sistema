import Badge from "./Badge.jsx";
import Buscador from "./Buscador.jsx";
import Campo from "./Campo.jsx";
import { useValidacion } from "./useValidacion.js";

/**
 * Elegir un registro buscándolo (repuesto, proveedor…): mientras no hay uno, el buscador;
 * elegido, una etiqueta con ✕ para cambiarlo.
 * valor: el registro elegido o null · onCambio(registro | null)
 * buscar(texto) → promesa con la lista · texto(registro) → cómo se ve.
 */
export default function CampoBuscar({
  titulo,
  valor,
  onCambio,
  buscar,
  texto,
  placeholder,
  requerido,
  error,
  clase,
}) {
  const v = useValidacion(valor ? "elegido" : "", { requerido });
  const mensaje = error ?? v.error;
  return (
    <Campo
      titulo={titulo}
      error={mensaje}
      clase={clase}
      elemento={valor ? "div" : "label"}
    >
      {valor ? (
        <span className="chips">
          <Badge
            onQuitar={() => {
              onCambio(null);
              v.alSalir();
            }}
            etiquetaQuitar={`Cambiar ${titulo ?? "elección"}`}
          >
            {texto(valor)}
          </Badge>
        </span>
      ) : (
        <Buscador
          buscar={buscar}
          texto={texto}
          onElegir={onCambio}
          placeholder={placeholder}
          etiqueta={titulo}
        />
      )}
    </Campo>
  );
}
