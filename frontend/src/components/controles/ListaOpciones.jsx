import Casilla from "./Casilla.jsx";

/** Lista de resultados. Con `onAlternar` lleva casillas (varios); si no, se elige uno. */
export default function ListaOpciones({
  items,
  texto,
  clave,
  seleccion,
  onAlternar,
  onElegir,
  vacio,
}) {
  return (
    <ul>
      {items.map((item) => {
        const k = clave(item);
        const marcado = Boolean(seleccion?.has(k));
        return (
          <li key={k}>
            {onAlternar ? (
              <Casilla
                etiqueta={<span title={texto(item)}>{texto(item)}</span>}
                marcado={marcado}
                onCambio={() => onAlternar(item, marcado)}
              />
            ) : (
              <button
                type="button"
                className="lista-opcion"
                title={texto(item)}
                onClick={() => onElegir(item)}
              >
                <span>{texto(item)}</span>
              </button>
            )}
          </li>
        );
      })}
      {!items.length && <li className="lista-vacio">{vacio}</li>}
    </ul>
  );
}
