/**
 * Datos con título chico arriba y valor abajo (KPI).
 * items = [{ titulo, valor, detalle?, tono?, largo? }] o [[titulo, valor]]. Los vacíos se omiten.
 * largo: el valor es largo y achica la letra (por defecto, textos de más de 9 caracteres).
 * chico: fichas compactas (Salud, Carga, datos de una garantía); sin `chico`, tarjetas grandes.
 * resumen: fichas del mismo ancho con un punto de estado (tono "ok" | "aviso" | "mal") y su detalle.
 * tono (grandes): "ok" | "mal" | "aviso" | … pinta el valor.
 */
const normalizar = (i) =>
  Array.isArray(i) ? { titulo: i[0], valor: i[1] } : i;
const vacio = (v) => v === null || v === undefined || v === "";
const esLargo = (i) => i.largo ?? (typeof i.valor === "string" && i.valor.length > 9);

export default function Datos({ items, chico = false, resumen = false, clase = "" }) {
  const visibles = items.map(normalizar).filter((i) => !vacio(i.valor));
  if (!visibles.length) return null;

  if (resumen)
    return (
      <dl className={`datos-resumen ${clase}`.trim()}>
        {visibles.map((i) => (
          <div key={i.titulo} className={`dato-chico ${i.tono ?? ""}`.trim()}>
            <dt>{i.titulo}</dt>
            <dd>{i.valor}</dd>
            {i.detalle && (
              <span className="dato-detalle" title={i.detalle}>
                {i.detalle}
              </span>
            )}
          </div>
        ))}
      </dl>
    );

  if (chico)
    return (
      <dl className={`datos-chicos ${clase}`.trim()}>
        {visibles.map((i) => (
          <div key={i.titulo} className="dato-chico">
            <dt>{i.titulo}</dt>
            <dd>{i.valor}</dd>
          </div>
        ))}
      </dl>
    );

  return (
    <div className={`kpis ${clase}`.trim()}>
      {visibles.map((i) => (
        <div key={i.titulo} className={`kpi${i.tono ? ` ${i.tono}` : ""}`}>
          <span className="kpi-titulo">{i.titulo}</span>
          <span className={`kpi-valor${esLargo(i) ? " largo" : ""}`}>{i.valor}</span>
          {i.detalle && <span className="kpi-detalle">{i.detalle}</span>}
        </div>
      ))}
    </div>
  );
}
