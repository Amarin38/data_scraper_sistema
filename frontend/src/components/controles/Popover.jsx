import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

function colocar(ancla, caja, alinear) {
  const a = ancla?.getBoundingClientRect();
  if (!a || !caja) return;
  const ancho = Math.min(
    Math.max(340, alinear === "inicio" ? a.width : 0),
    window.innerWidth - 16,
  );
  const izq = alinear === "fin" ? a.right - ancho : a.left;
  const abajo = window.innerHeight - a.bottom - 14;
  const arriba = a.top - 14;
  const sube = abajo < 240 && arriba > abajo;
  caja.style.width = `${ancho}px`;
  caja.style.left = `${Math.max(8, Math.min(izq, window.innerWidth - ancho - 8))}px`;
  caja.style.top = sube ? "auto" : `${a.bottom + 6}px`;
  caja.style.bottom = sube ? `${window.innerHeight - a.top + 6}px` : "auto";
  caja.style.maxHeight = `${Math.min(360, sube ? arriba : abajo)}px`;
}

/** Caja flotante bajo `ancla` (o arriba si no entra). Se cierra con Esc o clic afuera. */
export default function Popover({ ancla, alinear = "inicio", onCerrar, onTecla, children }) {
  const caja = useRef(null);

  useLayoutEffect(() => colocar(ancla.current, caja.current, alinear));

  useEffect(() => {
    const mover = () => colocar(ancla.current, caja.current, alinear);
    const fuera = (e) => {
      if (!caja.current?.contains(e.target) && !ancla.current?.contains(e.target))
        onCerrar();
    };
    const tecla = (e) => e.key === "Escape" && onCerrar();
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    window.addEventListener("resize", mover);
    window.addEventListener("scroll", mover, true);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("resize", mover);
      window.removeEventListener("scroll", mover, true);
    };
  }, [ancla, alinear, onCerrar]);

  return createPortal(
    <div ref={caja} className="lista-pop" onKeyDown={onTecla}>
      {children}
    </div>,
    document.body,
  );
}
