import { useState } from "react";
import Boton from "../controles/Boton.jsx";

const LARGO = 300; // caracteres a partir de los cuales se recorta

/**
 * Falla / Notas: título arriba (como los datos), texto debajo.
 * recuadro: solo el texto en una caja. ficha: título y texto en la misma caja que
 * Cantidad, Interno y Línea (dato-chico).
 */
export default function TextoLargo({ titulo, texto, recuadro = false, ficha = false }) {
  const [abierto, setAbierto] = useState(false);
  if (!texto) return null;

  const largo = texto.length > LARGO || texto.split("\n").length > 3;
  const cuerpo = (
    <>
      <p className={`gar-texto-cuerpo${largo && !abierto ? " recortado" : ""}`}>
        {texto}
      </p>
      {largo && (
        <Boton variante="enlace" clase="gar-texto-mas" onClick={() => setAbierto((a) => !a)}>
          {abierto ? "Ver menos" : "Ver todo"}
        </Boton>
      )}
    </>
  );

  if (ficha)
    return (
      <dl className="dato-chico gar-texto gar-texto-ficha">
        <dt>{titulo}</dt>
        <dd>{cuerpo}</dd>
      </dl>
    );

  return (
    <div className="gar-texto">
      <span className="gar-texto-titulo">{titulo}</span>
      <div className={recuadro ? "gar-texto-caja" : undefined}>{cuerpo}</div>
    </div>
  );
}
