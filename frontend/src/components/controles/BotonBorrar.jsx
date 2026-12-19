import { useState } from "react";
import Boton from "./Boton.jsx";
import Icono from "./Icono.jsx";

/**
 * Borrar con confirmación en el mismo lugar: el primer clic pregunta y
 * "Sí, borrar" llama a onConfirmar() (puede ser async). "No" vuelve atrás.
 */
export default function BotonBorrar({
  onConfirmar,
  texto = "Borrar",
  pregunta = "¿Borrar?",
  chico = true,
}) {
  const [preguntando, setPreguntando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  if (!preguntando)
    return (
      <Boton
        chico={chico}
        variante="peligro"
        icono={<Icono nombre="borrar" />}
        onClick={() => setPreguntando(true)}
      >
        {texto}
      </Boton>
    );

  async function confirmar() {
    setBorrando(true);
    try {
      await onConfirmar();
    } finally {
      setBorrando(false);
      setPreguntando(false);
    }
  }

  return (
    <span className="confirmar">
      <span>{pregunta}</span>
      <Boton chico={chico} variante="peligro" disabled={borrando} onClick={confirmar}>
        Sí, borrar
      </Boton>
      <Boton chico={chico} onClick={() => setPreguntando(false)}>
        No
      </Boton>
    </span>
  );
}
