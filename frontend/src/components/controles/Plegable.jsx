import { useState } from "react";

/**
 * Bloque que se abre y se cierra tocando su cabecera (con la flecha de siempre).
 * cabecera: contenido de la fila (va dentro de un botón: solo texto, badges e íconos).
 * abierto: cómo arranca. El contenido se monta la primera vez que se abre y después solo se
 * oculta, así no se pierde lo que se estaba escribiendo adentro.
 */
export default function Plegable({ cabecera, abierto = false, clase = "", children }) {
  const [ver, setVer] = useState(abierto);
  const [montado, setMontado] = useState(abierto);

  function alternar() {
    setVer(!ver);
    setMontado(true);
  }

  return (
    <>
      <button
        type="button"
        className={`plegable-cab ${clase}`.trim()}
        aria-expanded={ver}
        onClick={alternar}
      >
        <span className={`flecha ${ver ? "asc" : "desc"}`} aria-hidden="true" />
        {cabecera}
      </button>
      {montado && <div hidden={!ver}>{children}</div>}
    </>
  );
}
