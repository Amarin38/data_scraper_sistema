import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Spinner from "../loading/Spinner.jsx";
import { get, urlApi } from "../../api/client.js";
import { repuesto_imagenes_ep } from "../../constants.js";

const urlImagen = (id, orden) =>
  urlApi(`${repuesto_imagenes_ep(id)}/${orden}`, {});

const Flecha = ({ lado }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={lado === "ant" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);

function Visor({ idRepuesto, codigo, descripcion, onCerrar }) {
  const dlg = useRef(null);
  const [lista, setLista] = useState(null); // null = cargando
  const [error, setError] = useState(null);
  const [i, setI] = useState(0);
  const [estado, setEstado] = useState({}); // por orden: "ok" | "error"

  useEffect(() => {
    const d = dlg.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => {
    let cancelado = false;
    get(repuesto_imagenes_ep(idRepuesto))
      .then((l) => !cancelado && setLista(l))
      .catch((e) => !cancelado && setError(e.message));
    return () => {
      cancelado = true;
    };
  }, [idRepuesto]);

  const n = lista?.length ?? 0;
  const mover = (d) => setI((x) => (x + d + n) % n);

  const teclas = (e) => {
    e.stopPropagation(); // el portal burbuja hasta la fila: que no la seleccione
    if (n < 2) return;
    if (e.key === "ArrowLeft") mover(-1);
    else if (e.key === "ArrowRight") mover(1);
  };

  // clic en el fondo oscuro cierra; el clic no debe llegar a la fila de la tabla (portal burbujea en React)
  const clic = (e) => {
    e.stopPropagation();
    if (e.target === dlg.current) dlg.current.close();
  };

  let cuerpo;
  if (error) {
    cuerpo = <p className="visor-msg modal-error">{error}</p>;
  } else if (!lista) {
    cuerpo = (
      <div className="visor-msg">
        <Spinner />
      </div>
    );
  } else if (n === 0) {
    cuerpo = <p className="visor-msg">Este repuesto no tiene imágenes</p>;
  } else {
    const { orden } = lista[i];
    const st = estado[orden];
    const marcar = (v) => setEstado((s) => ({ ...s, [orden]: v }));
    cuerpo = (
      <>
        {st !== "error" && (
          <img
            key={orden}
            className={st === "ok" ? "listo" : ""}
            src={urlImagen(idRepuesto, orden)}
            alt={`${codigo}, imagen ${i + 1} de ${n}`}
            onLoad={() => marcar("ok")}
            onError={() => marcar("error")}
          />
        )}
        {st === undefined && (
          <div className="visor-msg">
            <Spinner />
          </div>
        )}
        {st === "error" && (
          <p className="visor-msg modal-error">No se pudo cargar la imagen</p>
        )}
        {n > 1 &&
          ["ant", "sig"].map((lado) => (
            <button
              key={lado}
              type="button"
              className={`visor-nav ${lado}`}
              aria-label={
                lado === "ant" ? "Imagen anterior" : "Imagen siguiente"
              }
              onClick={() => mover(lado === "ant" ? -1 : 1)}
            >
              <Flecha lado={lado} />
            </button>
          ))}
      </>
    );
  }

  return (
    <dialog
      ref={dlg}
      className="modal modal-imagenes"
      onClose={onCerrar}
      onClick={clic}
      onKeyDown={teclas}
    >
      <div className="modal-caja">
        <div className="visor-cab">
          <h3>{codigo}</h3>
          {descripcion && <p className="modal-sub">{descripcion}</p>}
        </div>
        <div className="visor">{cuerpo}</div>
        <div className="visor-pie">
          <span className="visor-contador">
            {n > 1 ? `${i + 1} / ${n}` : ""}
          </span>
          <div className="modal-acciones">
            <button
              type="button"
              className="primario"
              onClick={() => dlg.current.close()}
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}

// Sin children: botón con ícono (tabla de Repuestos).
// Con children: el contenido (ej. la pastilla del código) pasa a ser el botón.
export default function BotonImagenes({
  idRepuesto,
  codigo,
  descripcion,
  children,
}) {
  const [abierto, setAbierto] = useState(false);

  return (
    <>
      <button
        type="button"
        className={children ? "codigo-imagen" : "btn-imagen"}
        aria-label={`Ver imágenes de ${codigo}`}
        title="Ver imágenes"
        onClick={(e) => {
          e.stopPropagation(); // no selecciona la fila ni abre el panel lateral
          setAbierto(true);
        }}
        onKeyDown={(e) => e.stopPropagation()} // Enter/Espacio no deben llegar a la fila
      >
        {children ?? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <circle cx="8.5" cy="9.5" r="1.5" />
            <path d="M21 16l-5-5-8 9" />
          </svg>
        )}
      </button>
      {abierto &&
        createPortal(
          <Visor
            idRepuesto={idRepuesto}
            codigo={codigo}
            descripcion={descripcion}
            onCerrar={() => setAbierto(false)}
          />,
          document.body,
        )}
    </>
  );
}

export function CodigoImagen({ idRepuesto, codigo, descripcion }) {
  return (
    <BotonImagenes
      idRepuesto={idRepuesto}
      codigo={codigo}
      descripcion={descripcion}
    >
      <b className="codigo-pastilla">{codigo}</b>
    </BotonImagenes>
  );
}
