/**
 * Envoltorio de cualquier control: título arriba, el control, un pie opcional (contador)
 * y el cartelito de error debajo. Es un <label>; usá elemento="div" si adentro hay más de un control.
 */
export default function Campo({
  titulo,
  error,
  pie,
  clase = "",
  elemento = "label",
  children,
}) {
  const Elemento = elemento;
  return (
    <Elemento className={`filtro campo-ancla ${clase}`.trim()}>
      {titulo && <span className="filtro-titulo">{titulo}</span>}
      {children}
      {pie && <span className="campo-pie">{pie}</span>}
      {error && <span className="campo-error">{error}</span>}
    </Elemento>
  );
}
