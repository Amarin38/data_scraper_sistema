import { useRef, useState } from "react";
import { abrirStream } from "../../api/client.js";
import Boton from "../controles/Boton.jsx";
import Campo from "../controles/Campo.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Formulario from "../controles/Formulario.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import Modal from "../controles/Modal.jsx";
import Pestanas from "../controles/Pestanas.jsx";

const FORMATOS = [
  {
    id: "xlsx",
    etiqueta: "Excel",
    ext: ".xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  },
  { id: "csv", etiqueta: "CSV", ext: ".csv", mime: "text/csv" },
  { id: "json", etiqueta: "JSON", ext: ".json", mime: "application/json" },
];

const limpiar = (s) => s.replace(/[\\/:*?"<>|]/g, "").trim();
const puedeElegirUbicacion =
  typeof window !== "undefined" && "showSaveFilePicker" in window;
const mb = (n) => (n / 1048576).toFixed(0);

export default function BotonDescargar({ ruta, nombre, filtros, orden, cuerpo }) {
  const [abierto, setAbierto] = useState(false);
  const abortRef = useRef(null);
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [formato, setFormato] = useState("xlsx");
  const [estado, setEstado] = useState({ cargando: false, error: "" });
  const [progreso, setProgreso] = useState(null);

  const fmt = FORMATOS.find((f) => f.id === formato);

  const abrir = () => {
    const fecha = new Date().toLocaleDateString("en-CA");
    setNombreArchivo(`${nombre}_${fecha}`);
    setEstado({ cargando: false, error: "" });
    setProgreso(null);
    setAbierto(true);
  };
  const cerrar = () => setAbierto(false);
  const cancelar = () => {
    abortRef.current?.abort();
    cerrar();
  };

  const guardar = async () => {
    const base = limpiar(nombreArchivo) || nombre;
    const archivo = `${base}${fmt.ext}`;
    const params = {
      ...filtros,
      formato,
      nombre: base,
      ...(orden ? { orden: orden.campo, direccion: orden.dir } : {}),
    };
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setEstado({ cargando: true, error: "" });
    setProgreso({ bytes: 0, filas: 0, total: null, totalBytes: null });
    let writable = null;
    try {
      // el selector tiene que abrirse primero, mientras el clic sigue "fresco"
      const handle = puedeElegirUbicacion
        ? await window.showSaveFilePicker({
            suggestedName: archivo,
            types: [
              { description: fmt.etiqueta, accept: { [fmt.mime]: [fmt.ext] } },
            ],
          })
        : null;

      // si el servidor rechaza (ej. Excel con más de 1.000.000 filas), falla acá, antes de bajar nada
      const res = await abrirStream(ruta, params, ctrl.signal, cuerpo);
      const total = Number(res.headers.get("X-Filas-Estimadas")) || null;
      const totalBytes = Number(res.headers.get("Content-Length")) || null;
      writable = handle ? await handle.createWritable() : null;

      const partes = [];
      const reader = res.body.getReader();
      let bytes = 0;
      let filas = 0;
      let ultimo = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (writable) await writable.write(value);
        else partes.push(value);
        bytes += value.length;
        if (formato === "csv")
          for (let i = 0; i < value.length; i++) if (value[i] === 10) filas++;
        const ahora = performance.now();
        if (ahora - ultimo > 200) {
          ultimo = ahora;
          setProgreso({ bytes, filas, total, totalBytes });
        }
      }

      if (writable) {
        await writable.close();
        writable = null;
      } else {
        const url = URL.createObjectURL(new Blob(partes, { type: fmt.mime }));
        const a = document.createElement("a");
        a.href = url;
        a.download = archivo;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
      setEstado({ cargando: false, error: "" });
      cerrar();
    } catch (e) {
      if (writable) await writable.abort().catch(() => {});
      const cancelo = e.name === "AbortError";
      setEstado({
        cargando: false,
        error: cancelo ? "" : e.message || "No se pudo exportar.",
      });
    } finally {
      abortRef.current = null;
      setProgreso(null);
    }
  };

  const pct = progreso?.totalBytes
    ? Math.min(100, Math.round((progreso.bytes * 100) / progreso.totalBytes))
    : progreso?.total && progreso.filas
      ? Math.min(99, Math.round((progreso.filas * 100) / progreso.total))
      : null;

  return (
    <>
      <Boton
        chico
        clase="btn-descargar"
        icono={<Icono nombre="descargar" />}
        onClick={abrir}
        disabled={!filtros}
        title="Descargar tabla (Excel, CSV o JSON)"
        aria-label="Descargar tabla"
      >
        Descargar
      </Boton>

      {abierto && (
        <Modal
          titulo="Descargar tabla"
          subtitulo={`Se exportan todas las filas que coinciden con los filtros actuales${orden ? ", en el orden que estás viendo" : ""}.`}
          onCerrar={cancelar}
          bloqueado={estado.cargando}
        >
          <Formulario className="modal-form" onEnviar={guardar}>
            <CampoTexto
              titulo="Nombre del archivo"
              valor={nombreArchivo}
              onCambio={setNombreArchivo}
              disabled={estado.cargando}
              pie={fmt.ext}
              requerido
            />

            <Campo titulo="Formato" elemento="div">
              <Pestanas
                opciones={FORMATOS.map((f) => [
                  f.id,
                  <>
                    {f.etiqueta} <small>{f.ext}</small>
                  </>,
                ])}
                valor={formato}
                onCambio={(id) => !estado.cargando && setFormato(id)}
                etiqueta="Formato"
              />
            </Campo>

            {progreso ? (
              <div className="modal-progreso">
                <progress max={100} value={pct ?? undefined} />
                <span>
                  {progreso.bytes === 0
                    ? "Preparando el archivo en el servidor…"
                    : `${mb(progreso.bytes)} MB${formato === "csv" ? ` · ${progreso.filas.toLocaleString("es-AR")} filas` : ""}${pct !== null ? ` (~${pct} %)` : ""}`}
                </span>
              </div>
            ) : (
              <p className="modal-ubicacion">
                {puedeElegirUbicacion
                  ? "Al guardar vas a poder elegir la carpeta."
                  : "Este navegador guarda el archivo en Descargas. Con archivos muy grandes, usá Chrome o Edge."}
              </p>
            )}
            {estado.error && <Mensaje tipo="error">{estado.error}</Mensaje>}

            <div className="modal-acciones">
              <Boton onClick={cancelar}>Cancelar</Boton>
              <Boton
                type="submit"
                variante="principal"
                icono={<Icono nombre="descargar" />}
                disabled={estado.cargando}
              >
                {estado.cargando
                  ? "Descargando…"
                  : puedeElegirUbicacion
                    ? "Elegir carpeta y guardar"
                    : "Descargar"}
              </Boton>
            </div>
          </Formulario>
        </Modal>
      )}
    </>
  );
}
