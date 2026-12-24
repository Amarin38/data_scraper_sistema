import { useEffect, useState } from "react";
import { get, urlApi } from "../../api/client.js";
import { repuesto_imagenes_ep } from "../../constants.js";
import Boton from "../controles/Boton.jsx";
import Icono from "../controles/Icono.jsx";
import Modal from "../controles/Modal.jsx";
import Spinner from "../controles/Spinner.jsx";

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
  const [lista, setLista] = useState(null); // null = cargando
  const [error, setError] = useState(null);
  const [i, setI] = useState(0);
  const [estado, setEstado] = useState({}); // por orden: "ok" | "error"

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

  // precarga la foto siguiente: al avanzar ya está bajada y aparece sin spinner
  useEffect(() => {
    if (n < 2) return;
    const img = new Image();
    img.decoding = "async";
    img.src = urlImagen(idRepuesto, lista[(i + 1) % n].orden);
  }, [i, n, lista, idRepuesto]);

  const teclas = (e) => {
    if (n < 2) return;
    if (e.key === "ArrowLeft") mover(-1);
    else if (e.key === "ArrowRight") mover(1);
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
            decoding="async"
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
    <Modal
      titulo={codigo}
      subtitulo={descripcion}
      clase="modal-imagenes"
      onCerrar={onCerrar}
      onTecla={teclas}
    >
      <div className="visor">{cuerpo}</div>
      <div className="visor-pie">
        <span className="visor-contador">{n > 1 ? `${i + 1} / ${n}` : ""}</span>
        <Boton variante="principal" onClick={onCerrar}>
          Cerrar
        </Boton>
      </div>
    </Modal>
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
  const disparar = {
    "aria-label": `Ver imágenes de ${codigo}`,
    title: "Ver imágenes",
    onClick: (e) => {
      e.stopPropagation(); // no selecciona la fila ni abre el panel lateral
      setAbierto(true);
    },
    onKeyDown: (e) => e.stopPropagation(), // Enter/Espacio no deben llegar a la fila
  };

  return (
    <>
      {children ? (
        <button type="button" className="codigo-imagen" {...disparar}>
          {children}
        </button>
      ) : (
        <Boton
          chico
          variante="sutil"
          clase="btn-imagen"
          icono={<Icono nombre="imagen" />}
          {...disparar}
        />
      )}
      {abierto &&
        <Visor
          idRepuesto={idRepuesto}
          codigo={codigo}
          descripcion={descripcion}
          onCerrar={() => setAbierto(false)}
        />}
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
