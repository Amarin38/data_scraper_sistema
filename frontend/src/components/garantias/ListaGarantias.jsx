import { useEffect, useState } from "react";
import { get } from "../../api/client.js";
import { escucharEvento } from "../../api/eventos.js";
import { AVISO_GARANTIA_NUEVA, garantias_ep } from "../../constants.js";
import Mensaje from "../controles/Mensaje.jsx";
import Paginacion from "../controles/Paginacion.jsx";
import Spinner from "../controles/Spinner.jsx";
import GarantiaDesplegable from "./GarantiaDesplegable.jsx";

const POR_PAGINA = 20;

/**
 * filtros: parámetros de GET /garantias (null = todavía no hay filtros listos).
 * editable (revisor): además escucha las cargas nuevas y vuelve a pedir la página.
 */
export default function ListaGarantias({ filtros, editable = false }) {
  const [pagina, setPagina] = useState(0);
  const [recarga, setRecarga] = useState(0);

  // al cambiar los filtros se vuelve a la primera página (durante el render, sin efecto)
  const [previos, setPrevios] = useState(filtros);
  if (previos !== filtros) {
    setPrevios(filtros);
    setPagina(0);
  }

  // revisor: cuando un pañol carga, la lista se actualiza sola (la nueva aparece con NUEVO)
  useEffect(() => {
    if (!editable) return;
    return escucharEvento(AVISO_GARANTIA_NUEVA, () => setRecarga((n) => n + 1));
  }, [editable]);

  // clave del pedido; la "visible" no incluye la recarga en vivo: esa no muestra spinner
  const visible = JSON.stringify([filtros, pagina]);
  const clave = JSON.stringify([filtros, pagina, recarga]);
  const [resultado, setResultado] = useState({
    visible: null,
    items: [],
    total: 0,
    error: null,
  });

  useEffect(() => {
    if (!filtros) return;
    let vivo = true;
    get(garantias_ep, { ...filtros, limit: POR_PAGINA, page: pagina })
      .then((d) => {
        if (vivo)
          setResultado({
            visible,
            items: d.items,
            total: d.total,
            error: null,
          });
      })
      .catch((e) => {
        if (vivo) setResultado((r) => ({ ...r, visible, error: e.message }));
      });
    return () => {
      vivo = false;
    };
  }, [clave, visible, filtros, pagina]);

  const cargando = resultado.visible !== visible;
  const porItem = !!(filtros?.item || filtros?.id_viejo); // buscó un repuesto puntual: viene abierta
  const totalPaginas = Math.max(1, Math.ceil(resultado.total / POR_PAGINA));

  return (
    <div className="contenido gar-marco">
      {cargando && <Spinner />}
      <div
        className={`gar-lista estado-contenido${cargando ? " cargando" : ""}`}
      >
        {resultado.error && <Mensaje tipo="error">{resultado.error}</Mensaje>}
        {!cargando && !resultado.error && resultado.items.length === 0 && (
          <Mensaje>No hay garantías para mostrar.</Mensaje>
        )}
        {resultado.items.map((g) => (
          <GarantiaDesplegable
            key={`${g.IDGarantia}-${porItem}`}
            garantia={g}
            editable={editable}
            abrir={porItem}
          />
        ))}
      </div>
      <Paginacion
        modo="offset"
        pagina={pagina}
        totalPaginas={totalPaginas}
        total={resultado.total}
        hayMas={pagina + 1 < totalPaginas}
        onAnterior={() => setPagina((p) => p - 1)}
        onSiguiente={() => setPagina((p) => p + 1)}
        onIr={setPagina}
      />
    </div>
  );
}
