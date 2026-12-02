import { useEffect, useRef, useState } from "react";

// ¿hay pestañas escondidas a la izquierda o a la derecha? y cómo desplazarlas
export function useFlechasPestanas() {
  const marco = useRef(null);
  const barra = useRef(null);
  const [flechas, setFlechas] = useState({ izq: false, der: false });

  useEffect(() => {
    const el =
      marco.current?.querySelector(".panel-tabs") ??
      marco.current?.firstElementChild;
    if (!el) return;
    barra.current = el;

    const actualizar = () => {
      const izq = el.scrollLeft > 1;
      const der = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setFlechas((f) => (f.izq === izq && f.der === der ? f : { izq, der }));
    };
    el.addEventListener("scroll", actualizar, { passive: true });
    const ro = new ResizeObserver(actualizar); // avisa al montar y al redimensionar
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", actualizar);
      ro.disconnect();
    };
  }, []);

  const mover = (sentido) =>
    barra.current?.scrollBy({
      left: sentido * barra.current.clientWidth * 0.6,
      behavior: "smooth",
    });

  return { marco, flechas, mover };
}
