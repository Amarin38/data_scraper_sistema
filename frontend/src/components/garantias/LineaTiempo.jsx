import { fechaCorta } from "./formato.js";

const DIA = 86_400_000;
const dias = (desde, hasta) =>
  Math.round((new Date(`${hasta}T00:00`) - new Date(`${desde}T00:00`)) / DIA);

/** Colocado → Recepción → Retiro → Entrega, con los días entre cada paso. */
export default function LineaTiempo({ item }) {
  const r = item.Resolucion;
  const pasos = [
    ["Colocado", item.FechaColocadoDesde],
    ...(item.FechaColocadoHasta
      ? [["Colocado hasta", item.FechaColocadoHasta]]
      : []),
    ["Recepción", r.FechaRecepcion],
    ["Retiro proveedor", r.FechaRetiroProveedor],
    ["Entrega proveedor", r.FechaEntregaProveedor],
  ];

  const filas = [];
  let anterior = null;
  for (const [titulo, fecha] of pasos) {
    filas.push({
      titulo,
      fecha,
      salto: fecha && anterior ? dias(anterior, fecha) : null,
    });
    if (fecha) anterior = fecha;
  }

  return (
    <ol className="gar-tiempo">
      {filas.map(({ titulo, fecha, salto }) => (
        <li key={titulo} className={fecha ? "hecho" : undefined}>
          <span className="gar-tiempo-punto" aria-hidden="true" />
          <span className="gar-tiempo-titulo">{titulo}</span>
          <span className="gar-tiempo-fecha">
            {fecha ? fechaCorta(fecha) : "—"}
          </span>
          {salto !== null && (
            <span className="gar-tiempo-salto">+{salto} d</span>
          )}
        </li>
      ))}
    </ol>
  );
}
