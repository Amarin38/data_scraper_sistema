import { useEffect, useMemo, useState } from "react";
import { getCacheado } from "../../api/client.js";
import { codigos_resolucion_ep } from "../../constants.js";

/** Catálogo de códigos de resolución, pedido una sola vez. porId: Map IDCodigo → código. */
export function useCodigos() {
  const [lista, setLista] = useState([]);
  useEffect(() => {
    let vivo = true;
    getCacheado(codigos_resolucion_ep)
      .then((c) => {
        if (vivo) setLista(c);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  const porId = useMemo(
    () => new Map(lista.map((c) => [c.IDCodigo, c])),
    [lista],
  );
  return { lista, porId };
}
