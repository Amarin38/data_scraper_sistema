// Tabla liviana para listas cortas (la `Tabla` de la página es para datos largos y paginados).
// columnas: [{ titulo, render: (fila) => nodo, clase? }]
export default function TablaSimple({
  columnas,
  filas,
  clave,
  vacio = "Sin datos",
}) {
  if (!filas.length) return <p className="admin-vacio">{vacio}</p>;
  return (
    <div className="admin-tab-marco">
      <table className="admin-tab">
        <thead>
          <tr>
            {columnas.map((c) => (
              <th key={c.titulo} className={c.clase}>
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={clave ? clave(f) : i}>
              {columnas.map((c) => (
                <td key={c.titulo} className={c.clase}>
                  {c.render(f)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
