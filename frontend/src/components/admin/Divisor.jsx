import { useState } from "react";

const PASO = 0.02;

// Divisor arrastrable (o con flechas). `valor` es la fracción (0 a 1) del panel que ajusta;
// con `invertir` se mide desde el lado opuesto (el panel de la derecha).
export default function Divisor({
  eje,
  contenedor,
  valor,
  min,
  max,
  onCambio,
  invertir = false,
}) {
  const [arrastrando, setArrastrando] = useState(false);
  const ajustar = (f) => onCambio(Math.min(max, Math.max(min, f)));

  function mover(e) {
    const r = contenedor.current.getBoundingClientRect();
    const f =
      eje === "x"
        ? (e.clientX - r.left) / r.width
        : (e.clientY - r.top) / r.height;
    ajustar(invertir ? 1 - f : f);
  }

  function teclas(e) {
    const flechas =
      eje === "x"
        ? { ArrowLeft: -1, ArrowRight: 1 }
        : { ArrowUp: -1, ArrowDown: 1 };
    const dir = flechas[e.key];
    if (!dir) return;
    e.preventDefault();
    ajustar(valor + dir * PASO * (invertir ? -1 : 1));
  }

  return (
    <div
      role="separator"
      aria-orientation={eje === "x" ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(valor * 100)}
      aria-valuemin={Math.round(min * 100)}
      aria-valuemax={Math.round(max * 100)}
      tabIndex={0}
      className={`admin-divisor ${eje}${arrastrando ? " arrastrando" : ""}`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        setArrastrando(true);
      }}
      onPointerMove={(e) => arrastrando && mover(e)}
      onPointerUp={() => setArrastrando(false)}
      onPointerCancel={() => setArrastrando(false)}
      onKeyDown={teclas}
    />
  );
}
