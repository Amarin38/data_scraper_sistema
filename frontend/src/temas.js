/**
 * Temas de color por usuario (columna usuario."Acento"). Los colores están en variables.css
 * (data-acento en <html>); acá solo el orden, el nombre y si el tema fuerza el modo noche.
 * Tema nuevo: agregarlo acá, en variables.css y en el Literal Acento del backend.
 */
export const TEMA_DEFECTO = "azul";

export const TEMAS = [
  { id: "azul", nombre: "Azul" },
  { id: "verde", nombre: "Verde" },
  { id: "amarillo", nombre: "Amarillo" },
  { id: "rojo", nombre: "Rojo" },
  { id: "violeta", nombre: "Violeta" },
  { id: "marron", nombre: "Marrón" },
  { id: "catppuccin", nombre: "Catppuccin", oscuro: true },
  { id: "onedark", nombre: "One Dark", oscuro: true },
  { id: "dracula", nombre: "Dracula", oscuro: true },
  { id: "nord", nombre: "Nord", oscuro: true },
  { id: "gruvbox", nombre: "Gruvbox", oscuro: true },
];

const POR_ID = new Map(TEMAS.map((t) => [t.id, t]));

/** El tema del usuario, o el azul si no tiene o es uno que ya no existe. */
export const temaDe = (id) => POR_ID.get(id) ?? POR_ID.get(TEMA_DEFECTO);
