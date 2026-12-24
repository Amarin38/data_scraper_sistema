/** Dato de la cabecera de una garantía: título chico arriba, valor abajo. */
export default function FichaCab({ titulo, clase = "", children }) {
  return (
    <span className={`gar-ficha ${clase}`.trim()}>
      <span className="gar-ficha-titulo">{titulo}</span>
      <span className="gar-ficha-valor">{children}</span>
    </span>
  );
}
