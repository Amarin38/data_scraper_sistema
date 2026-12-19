/**
 * Badge "NUEVO" montado sobre el borde superior de una tarjeta.
 * El contenedor lleva la clase `con-nuevo` (position: relative).
 */
export default function BadgeNuevo({ visible = true, texto = "Nuevo" }) {
  if (!visible) return null;
  return <span className="badge-nuevo">{texto}</span>;
}
