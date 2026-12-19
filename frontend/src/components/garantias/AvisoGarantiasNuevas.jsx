import { useEffect } from "react";
import { escucharEvento } from "../../api/eventos.js";
import { AVISO_GARANTIA_NUEVA } from "../../constants.js";
import { useAvisar } from "../avisos/AvisosContext.jsx";

const ESPERA = 1500; // junta las cargas seguidas en un solo aviso por cabecera

/** Sin interfaz propia: escucha el SSE y lanza "Pompeya cargó 2 garantías". */
export default function AvisoGarantiasNuevas() {
  const avisar = useAvisar();

  useEffect(() => {
    let lote = new Map(); // cabecera → cantidad
    let temporizador = null;

    function soltar() {
      for (const [cabecera, n] of lote) {
        avisar(
          `${cabecera} cargó ${n === 1 ? "1 garantía" : `${n} garantías`}`,
        );
      }
      lote = new Map();
      temporizador = null;
    }

    const dejar = escucharEvento(AVISO_GARANTIA_NUEVA, ({ Cabecera }) => {
      const cabecera = Cabecera ?? "Un pañol";
      lote.set(cabecera, (lote.get(cabecera) ?? 0) + 1);
      temporizador ??= setTimeout(soltar, ESPERA);
    });

    return () => {
      dejar();
      clearTimeout(temporizador);
    };
  }, [avisar]);

  return null;
}
