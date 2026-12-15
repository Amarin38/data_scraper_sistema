import { fmt_numero } from "../../constants.js";

const MAX_FILAS = 8;

// Top por faltante y "Otros (N)" con el resto. Cada fila: % del previsto cubierto por stock.
function prepararFilas(filas, codigo, descripcion) {
  const ordenadas = [...filas]
    .map((f) => ({
      nombre: f[codigo],
      detalle: f[descripcion],
      stock: Number(f.Stock) || 0,
      faltante: Number(f.Faltante) || 0,
    }))
    .sort((a, b) => b.faltante - a.faltante);
  const resto = ordenadas.slice(MAX_FILAS);
  const visibles =
    ordenadas.length <= MAX_FILAS + 1
      ? ordenadas
      : [
          ...ordenadas.slice(0, MAX_FILAS),
          {
            nombre: `Otros (${resto.length})`,
            detalle: null,
            stock: resto.reduce((s, f) => s + f.stock, 0),
            faltante: resto.reduce((s, f) => s + f.faltante, 0),
          },
        ];
  return visibles.map((it) => {
    const total = it.stock + it.faltante;
    return { ...it, cubierto: total > 0 ? (it.stock / total) * 100 : 0 };
  });
}

export default function GraficoImportar({
  filas,
  codigo = "Codigo",
  descripcion = "Descripcion",
}) {
  const items = prepararFilas(filas, codigo, descripcion);
  return (
    <div className="gi">
      <p className="gi-leyenda">
        <span>Cada barra es el consumo previsto:</span>
        <span>
          <span className="gi-punto gi-punto-stock" />
          cubierto por stock
        </span>
        <span>
          <span className="gi-punto" />
          falta importar
        </span>
      </p>
      <ul className="gi-lista">
        {items.map((it) => (
          <li key={it.nombre} title={it.detalle ?? undefined}>
            <span className="gi-nombre">
              <b>{it.nombre}</b> {it.detalle}
            </span>
            <span className="gi-valores">
              <span className="gi-stock">stock {fmt_numero(it.stock)}</span>
              <b>{fmt_numero(Math.ceil(it.faltante))}</b>
            </span>
            <div className="gi-barra">
              <span
                className="gi-relleno"
                style={{ width: `${100 - it.cubierto}%` }}
              />
            </div>{" "}
          </li>
        ))}
      </ul>
    </div>
  );
}
