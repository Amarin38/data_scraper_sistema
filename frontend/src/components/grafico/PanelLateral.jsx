import { useEffect, useState } from "react";
import PanelLateralDetalle from "./PanelLateralDetalle.jsx";

const MS_CIERRE = 450; // tiene que coincidir con --t-panel (0.45s)

/**
 * Panel lateral de las tablas. Con `vistas` muestra el detalle de un repuesto;
 * con `render(fila, cerrar)` muestra lo que devuelva esa función (ej. una garantía).
 */
export default function PanelLateral({
  vistas,
  subtitulo,
  seleccionado,
  setSeleccionado,
  render,
}) {
  // al cerrar, se conserva la última fila hasta que el panel termina de bajar
  const [ultimo, setUltimo] = useState(seleccionado);
  if (seleccionado && seleccionado !== ultimo) setUltimo(seleccionado); // se recuerda durante el render, sin efecto
  useEffect(() => {
    if (seleccionado) return;
    const t = setTimeout(() => setUltimo(null), MS_CIERRE);
    return () => clearTimeout(t);
  }, [seleccionado]);
  const mostrado = seleccionado ?? ultimo;
  const cerrar = () => setSeleccionado(null);

  // Arrastre del divisor: ancho del panel = distancia del mouse al borde derecho del libro
  function empezarArrastre(e) {
    e.preventDefault();
    const contenido = e.currentTarget.closest(".contenido"); // el libro, sin ref
    const caja = contenido.getBoundingClientRect();
    contenido.classList.add("arrastrando"); // apaga la transición mientras arrastrás

    function mover(ev) {
      const nuevo = caja.right - ev.clientX;
      // mínimo 300px para el panel y 300px para la tabla
      const limitado = Math.min(Math.max(nuevo, 300), caja.width - 300);
      contenido.style.setProperty("--ancho-panel", `${limitado}px`);
    }
    function soltar() {
      contenido.classList.remove("arrastrando");
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
    }
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
  }

  return (
    <>
      {/* fondo para tocar afuera y cerrar: solo se ve en el celular (display: none en escritorio) */}
      {mostrado && (
        <div
          className={`panel-fondo${seleccionado ? " visible" : ""}`}
          onClick={cerrar}
          aria-hidden="true"
        />
      )}
      <aside className="panel">
        {mostrado && (
          <div className="divisor" onPointerDown={empezarArrastre} />
        )}
        <div className="panel-interior">
          {mostrado &&
            (render ? (
              render(mostrado, cerrar)
            ) : (
              <PanelLateralDetalle
                vistas={vistas}
                repuesto={mostrado}
                subtitulo={subtitulo}
                onCerrar={cerrar}
              />
            ))}
        </div>
      </aside>
    </>
  );
}
