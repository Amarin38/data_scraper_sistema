const TRAZOS = {
  lista: (
    <>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </>
  ),
  torta: (
    <>
      <path d="M21 12A9 9 0 1 1 12 3" />
      <path d="M12 3a9 9 0 0 1 9 9h-9z" />
    </>
  ),
  barras: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
};

// Alterna entre formas de ver los mismos datos: opciones = [{ id: "lista" | "torta" | "barras", etiqueta }]
export default function SelectorVista({
  opciones,
  valor,
  onCambio,
  etiqueta = "Tipo de vista",
}) {
  return (
    <div className="selector-vista" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === valor}
          aria-label={o.etiqueta}
          title={o.etiqueta}
          className={o.id === valor ? "activo" : undefined}
          onClick={() => onCambio(o.id)}
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {TRAZOS[o.id]}
          </svg>
        </button>
      ))}
    </div>
  );
}
