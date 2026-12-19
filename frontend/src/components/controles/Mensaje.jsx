import Spinner from "./Spinner.jsx";

/**
 * Mensaje en lugar del contenido: tipo "vacio" (texto tenue centrado), "error" (rojo)
 * o "cargando" (el spinner de siempre, sin texto).
 */
export default function Mensaje({ tipo = "vacio", clase = "", children }) {
  if (tipo === "cargando")
    return (
      <div className={`mensaje mensaje-cargando ${clase}`.trim()}>
        <Spinner />
      </div>
    );
  return (
    <p
      className={`mensaje mensaje-${tipo} ${clase}`.trim()}
      role={tipo === "error" ? "alert" : undefined}
    >
      {children}
    </p>
  );
}
