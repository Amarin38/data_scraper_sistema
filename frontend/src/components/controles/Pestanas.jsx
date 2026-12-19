/**
 * Selector de una opción entre varias: pestañas de una página o de una tarjeta, período, modo.
 * opciones = [[id, texto]] (o [{ id, etiqueta }]); valor = id elegido; onCambio(id).
 * chico: dentro de tarjetas (Inicio, panel lateral). etiqueta: nombre accesible del grupo.
 */
const normalizar = (o) => (Array.isArray(o) ? o : [o.id, o.etiqueta]);

export default function Pestanas({
  opciones,
  valor,
  onCambio,
  chico = false,
  etiqueta = "Opciones",
  clase = "",
}) {
  return (
    <div
      className={`pestanas${chico ? " pestanas-chicas" : ""} ${clase}`.trim()}
      role="tablist"
      aria-label={etiqueta}
    >
      {opciones.map(normalizar).map(([id, texto]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={id === valor}
          className={id === valor ? "activa" : undefined}
          onClick={() => onCambio(id)}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}
