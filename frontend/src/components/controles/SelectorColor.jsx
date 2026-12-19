/**
 * Elegir un color entre varios: fila de círculos (radio group, flechas del teclado del navegador).
 * opciones: [{ id, nombre, color }] (color: cualquier valor de `background`, idealmente var(--…)).
 * etiqueta: texto para lectores de pantalla. chico: círculos de 18 px.
 */
export default function SelectorColor({
  opciones,
  valor,
  onCambio,
  etiqueta,
  chico = false,
  clase = "",
}) {
  return (
    <div
      className={`selector-color ${chico ? "selector-color-chico" : ""} ${clase}`.trim()}
      role="radiogroup"
      aria-label={etiqueta}
    >
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === valor}
          aria-label={o.nombre}
          title={o.nombre}
          className="selector-color-punto"
          style={{ "--punto": o.color }}
          onClick={() => o.id !== valor && onCambio(o.id)}
        />
      ))}
    </div>
  );
}
