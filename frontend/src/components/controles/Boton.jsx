/**
 * Botón único de la app.
 * variante: "normal" | "principal" (acento: la acción de la pantalla) | "peligro" (rojo)
 *           | "sutil" (sin borde) | "enlace" (texto clickeable, sin caja: listas y árboles).
 * chico: filas de tabla y barras de tarjetas. icono: <Icono nombre="…" />.
 * activo: interruptor encendido (aria-pressed); con variante "peligro" se pinta en rojo.
 */
export default function Boton({
  variante = "normal",
  chico = false,
  activo,
  icono,
  type = "button",
  clase = "",
  children,
  ...resto
}) {
  const clases = [
    "boton",
    variante !== "normal" && `boton-${variante}`,
    chico && "boton-chico",
    activo && "boton-activo",
    !children && icono && "boton-solo-icono",
    clase,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button
      type={type}
      className={clases}
      aria-pressed={activo === undefined ? undefined : activo}
      {...resto}
    >
      {icono && <span className="boton-icono">{icono}</span>}
      {children}
    </button>
  );
}
