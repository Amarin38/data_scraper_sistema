/** Bloque con título dentro de un repuesto ("Cargado por el pañol", "Resolución", …). */
export default function Bloque({ titulo, clase = "", children }) {
  return (
    <div className={`gar-bloque ${clase}`.trim()}>
      <span className="gar-bloque-titulo">{titulo}</span>
      {children}
    </div>
  );
}
