import Icono from "./Icono.jsx";

/**
 * Etiqueta de estado. tono: "ok" | "mal" | "aviso" | "neutro" (o una clase de color propia,
 * como los tonos de garantías "gar-ok"). icono: SVG chico delante del texto.
 * onQuitar: agrega una ✕ para sacarla (chips de una lista elegida); etiquetaQuitar = su nombre accesible.
 */
export default function Badge({
  tono = "neutro",
  icono,
  titulo,
  onQuitar,
  etiquetaQuitar = "Quitar",
  clase = "",
  children,
}) {
  return (
    <span
      className={`badge ${tono}${icono ? " badge-icono" : ""}${onQuitar ? " badge-quitable" : ""} ${clase}`.trim()}
      title={titulo}
    >
      {icono}
      {children}
      {onQuitar && (
        <button
          type="button"
          className="badge-quitar"
          aria-label={etiquetaQuitar}
          title={etiquetaQuitar}
          onClick={onQuitar}
        >
          <Icono nombre="cerrar" />
        </button>
      )}
    </span>
  );
}
