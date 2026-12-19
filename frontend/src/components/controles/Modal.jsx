import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * Ventana modal única de la app. Se dibuja en <body> (no hereda estilos de donde se use)
 * y se abre al montarse; Esc o clic afuera → onCerrar.
 * Los clics y teclas no salen del modal: en React un portal burbujea hasta su "padre"
 * (p. ej. la fila de una tabla) y la seleccionaría. onTecla(e): teclas propias (flechas…).
 * clase: "modal-ancho" (formularios de 2 columnas) u otra del contenido.
 * bloqueado: mientras hay algo en curso (una descarga), ni Esc ni el clic afuera lo cierran.
 */
export default function Modal({
  titulo,
  subtitulo,
  onCerrar,
  onTecla,
  bloqueado = false,
  clase = "",
  children,
}) {
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return createPortal(
    <dialog
      ref={ref}
      className={`modal ${clase}`.trim()}
      onClose={onCerrar}
      onCancel={(e) => {
        if (bloqueado) e.preventDefault();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === ref.current && !bloqueado) ref.current.close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        onTecla?.(e);
      }}
    >
      <div className="modal-caja">
        {titulo && <h3>{titulo}</h3>}
        {subtitulo && <p className="modal-sub">{subtitulo}</p>}
        {children}
      </div>
    </dialog>,
    document.body,
  );
}
