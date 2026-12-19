/** Tilde con su texto al lado (mismo aspecto que los de los filtros). */
export default function Casilla({ etiqueta, marcado, onCambio, clase = "", ...resto }) {
  return (
    <label className={`check-filtro ${clase}`.trim()}>
      <input
        type="checkbox"
        checked={!!marcado}
        onChange={(e) => onCambio(e.target.checked)}
        {...resto}
      />
      {etiqueta}
    </label>
  );
}
