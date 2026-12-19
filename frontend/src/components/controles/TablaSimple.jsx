import Mensaje from "./Mensaje.jsx";

/**
 * Tabla liviana para listas cortas o paginadas desde afuera
 * (la `Tabla` de tabla/ es para datos largos con orden, selección y exportación).
 * columnas: [{ titulo, render: (fila) => nodo, clase? }] · clase "crece" ocupa el ancho libre,
 * "num" alinea a la derecha, "acciones" a la derecha sin cortar.
 */
export default function TablaSimple({ columnas, filas, clave, vacio = "Sin datos" }) {
  if (!filas.length) return <Mensaje>{vacio}</Mensaje>;
  return (
    <div className="admin-tab-marco">
      <table className="admin-tab">
        <thead>
          <tr>
            {columnas.map((c, i) => (
              <th key={`${c.titulo}-${i}`} className={c.clase}>
                {c.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, n) => (
            <tr key={clave ? clave(f) : n}>
              {columnas.map((c, i) => (
                <td key={`${c.titulo}-${i}`} className={c.clase}>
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
