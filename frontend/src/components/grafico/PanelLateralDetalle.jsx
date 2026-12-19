import { useEffect, useRef, useState } from "react";
import { fechaHoy } from "../../constants.js";
import { useFlechasPestanas } from "../../hooks/useFlechasPestanas.js";
import Boton from "../controles/Boton.jsx";
import EstadoCarga from "../controles/EstadoCarga.jsx";
import Icono from "../controles/Icono.jsx";
import Pestanas from "../controles/Pestanas.jsx";

export default function PanelLateralDetalle({
  vistas,
  repuesto,
  subtitulo,
  onCerrar,
}) {
  const pestanas = Object.keys(vistas);
  const [vista, setVista] = useState(pestanas[0]);
  const { marco, flechas, mover } = useFlechasPestanas();
  // clave: qué pedido respondió este resultado. vista/datos: lo último que se mostró,
  // que se conserva (atenuado) mientras carga el siguiente. `cargando` y `error` se derivan de la clave.
  const [resultado, setResultado] = useState({
    clave: null,
    vista: null,
    datos: null,
    error: null,
  });

  // fechas por pestaña; se reinician al cambiar de repuesto.
  // Cada vista puede declarar sus fechas iniciales con `fechas0`; si no, vale el
  // comportamiento de siempre (sin "desde" y "hasta" = hoy).
  const id = repuesto.IDRepuesto;
  const inicial = (v) =>
    vistas[v].fechas0?.() ?? { desde: "", hasta: fechaHoy() };
  const [f, setF] = useState({ id, porVista: {} });
  const porVista = f.id === id ? f.porVista : {};
  const fechas = porVista[vista] ?? inicial(vista);
  const onFechas = ({ desde, hasta }) =>
    setF({ id, porVista: { ...porVista, [vista]: { desde, hasta } } });

  // animación al cambiar de repuesto (sin remontar el componente)
  const cuerpo = useRef(null);
  const previo = useRef(id);
  useEffect(() => {
    if (previo.current === id) return; // al abrir no: ya sube todo el panel
    previo.current = id;
    const el = cuerpo.current;
    if (!el) return;
    el.scrollTop = 0;
    el.classList.remove("cambio");
    void el.offsetWidth; // fuerza un reflow para reiniciar la animación
    el.classList.add("cambio");
  }, [id]);

  const clave = `${id}|${vista}|${fechas.desde}|${fechas.hasta}`;
  useEffect(() => {
    let cancelado = false;
    vistas[vista]
      .get(id, { desde: fechas.desde, hasta: fechas.hasta })
      .then((d) => {
        if (!cancelado) setResultado({ clave, vista, datos: d, error: null });
      })
      .catch((e) => {
        if (!cancelado)
          setResultado((r) => ({ ...r, clave, error: e.message }));
      });
    return () => {
      cancelado = true;
    };
  }, [clave, id, vista, vistas, fechas.desde, fechas.hasta]);

  const cargando = resultado.clave !== clave;
  const error = cargando ? null : resultado.error;
  const cargado = resultado.vista === vista;
  const datos = cargado ? resultado.datos : null;
  const hayDatos = Array.isArray(datos) ? datos.length > 0 : datos != null;
  const { Vista } = vistas[vista];

  return (
    <div className="panel-detalle">
      <div className="panel-tabs-marco" ref={marco}>
        <nav className="panel-tabs">
          <Pestanas
            chico
            opciones={pestanas.map((p) => [p, p])}
            valor={vista}
            onCambio={setVista}
            etiqueta="Vistas del repuesto"
          />
          <Boton
            chico
            variante="sutil"
            clase="panel-cerrar"
            icono={<Icono nombre="cerrar" />}
            aria-label="Cerrar"
            title="Cerrar"
            onClick={onCerrar}
          />
        </nav>
        {flechas.izq && (
          <button
            className="panel-flecha izq"
            onClick={() => mover(-1)}
            aria-label="Pestañas anteriores"
          />
        )}
        {flechas.der && (
          <button
            className="panel-flecha der"
            onClick={() => mover(1)}
            aria-label="Más pestañas"
          />
        )}
      </div>
      <div
        className="panel-cuerpo"
        ref={cuerpo}
        style={{ opacity: cargando ? 0.5 : 1 }}
      >
        <h3>{repuesto.Descripcion}</h3>
        <p>{subtitulo}</p>
        <EstadoCarga
          cargando={cargando}
          error={error}
          vacio={cargado && !hayDatos}
          mensajeVacio="Sin datos para este repuesto."
        >
          {hayDatos && (
            <Vista
              datos={datos}
              desde={fechas.desde}
              hasta={fechas.hasta}
              onFechas={onFechas}
            />
          )}
        </EstadoCarga>
      </div>
    </div>
  );
}
