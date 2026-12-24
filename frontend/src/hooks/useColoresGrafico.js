import { useEffect, useState } from "react";

// variables de variables.css que usan los gráficos (todas son hex: ECharts no entiende color-mix)
const VARIABLES = {
  acento: "--acento",
  texto: "--texto-fuerte",
  suave: "--texto-suave",
  tenue: "--texto-tenue",
  grilla: "--linea-grafico",
  sup: "--sup",
  fondo: "--pop-fondo",
  borde: "--pop-borde",
  serie1: "--serie-1",
  serie2: "--serie-2",
  serie3: "--serie-3",
  serie4: "--serie-4",
};

const leer = () => {
  const estilo = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    Object.entries(VARIABLES).map(([k, v]) => [
      k,
      estilo.getPropertyValue(v).trim(),
    ]),
  );
};

// los colores se releen al cambiar el modo noche o el acento
export function useColoresGrafico() {
  const [colores, setColores] = useState(leer);
  useEffect(() => {
    const obs = new MutationObserver(() => setColores(leer()));
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-tema", "data-acento"],
    });
    return () => obs.disconnect();
  }, []);
  return colores;
}

const canales = (hex) => {
  const h = hex.replace("#", "");
  const partes = h.length === 3 ? [...h].map((c) => c + c) : h.match(/../g);
  return partes.map((p) => parseInt(p, 16));
};

// "#3b82f6" + 0.4 → "rgba(59, 130, 246, 0.4)"
export function conAlfa(hex, alfa) {
  const [r, g, b] = canales(hex);
  return `rgba(${r}, ${g}, ${b}, ${alfa})`;
}

// mezcla con blanco: t = 0 (igual) … 1 (blanco)
export function aclarar(hex, t) {
  const [r, g, b] = canales(hex).map((x) => Math.round(x + (255 - x) * t));
  return `rgb(${r}, ${g}, ${b})`;
}
