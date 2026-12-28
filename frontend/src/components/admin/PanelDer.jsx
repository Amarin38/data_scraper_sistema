import "@xyflow/react/dist/style.css";
import { Fragment, memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  Background,
  BaseEdge,
  Controls,
  Handle,
  MiniMap,
  Panel,
  Position,
  ReactFlow,
  useViewportStore,
} from "@xyflow/react";
import { get } from "../../api/client.js";
import { admin_esquema_ep } from "../../constants.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";
import Boton from "../controles/Boton.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import { ALTO_CAB, ALTO_FILA, ANCHO, armarGrafo } from "./derGrafo.js";

// familia del tipo → color (variables --tipo-* en variables.css)
const TIPOS = [
  ["num", "número"],
  ["txt", "texto"],
  ["fecha", "fecha"],
  ["bool", "sí/no"],
  ["enum", "enum"],
  ["json", "json"],
];

// de lejos las columnas no se leen: cada tabla muestra solo su nombre, en grande
const esLejos = (s) => s.transform[2] < 0.5;

const TablaNodo = memo(function TablaNodo({ data }) {
  const lejos = useViewportStore(esLejos);
  return (
    <div
      className={`der-tabla${data.maestra ? " maestra" : ""}`}
      style={{ width: ANCHO, height: data.alto }}
    >
      {/* anclas invisibles: React Flow las necesita; las líneas llevan su propia ruta */}
      <Handle type="target" position={Position.Top} className="der-ancla" isConnectable={false} />
      <Handle type="source" position={Position.Bottom} className="der-ancla" isConnectable={false} />
      {lejos ? (
        <div className="der-lejos">
          <span>
            {data.nombre.split("_").map((parte, i) => (
              <Fragment key={i}>
                {i > 0 && (
                  <>
                    _<wbr />
                  </>
                )}
                {parte}
              </Fragment>
            ))}
          </span>
        </div>
      ) : (
        <>
          <div className="der-cab" style={{ height: ALTO_CAB }}>
            <div className="der-cab-txt">
              <span className="der-titulo" title={data.nombre}>
                {data.nombre}
              </span>
              <span className="der-meta">{data.meta}</span>
            </div>
            <div className="der-cant">
              <span>{data.total} col.</span>
              {data.usadaPor > 0 && (
                <span title={`${data.usadaPor} tabla(s) la referencian`}>← {data.usadaPor}</span>
              )}
            </div>
          </div>
          <ul className="der-cols">
            {data.columnas.map((c) => (
              <li
                key={c.nombre}
                className={`der-col${c.pk ? " pk" : ""}`}
                style={{ height: ALTO_FILA }}
              >
                <span className="der-pk">{c.pk ? "PK" : c.ref ? "FK" : ""}</span>
                <span className="der-nom" title={c.nombre}>
                  {c.nombre}
                </span>
                {c.ir ? (
                  <span className="der-ir" data-ir={c.ir} title={`${c.tipo} · ir a ${c.ir}`}>
                    → {c.ir}
                  </span>
                ) : (
                  <span className={`der-tipo t-${c.fam}`} title={c.tipo}>
                    {c.corto}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
});

const AreaNodo = memo(function AreaNodo({ data }) {
  const lejos = useViewportStore(esLejos);
  return (
    <div className={`der-area${lejos ? " lejos" : ""}`}>
      <span className="der-area-tit">{data.titulo}</span>
      <span className="der-area-cant">{data.cantidad}</span>
    </div>
  );
});

const Union = memo(function Union({ data }) {
  return <BaseEdge path={data.ruta} interactionWidth={0} />;
});

const nodeTypes = { tabla: TablaNodo, area: AreaNodo };
const edgeTypes = { union: Union };
// abajo queda lugar para la ayuda y los controles
const ajuste = {
  padding: { top: "14px", right: "14px", bottom: "54px", left: "14px" },
  maxZoom: 1,
};
const colorMini = (n) =>
  n.type === "area" ? "var(--borde)" : n.data.maestra ? "var(--acento)" : "var(--texto-tenue)";

function Lienzo({ grafo, oscuro, foco, onFoco }) {
  const [flujo, setFlujo] = useState(null);
  const [sel, setSel] = useState(foco);

  // con una tabla elegida se encienden sus uniones y sus vecinas; el resto se atenúa
  const { nodos, aristas } = useMemo(() => {
    const vecinas = new Set([sel]);
    for (const a of grafo.aristas) {
      if (a.source === sel) vecinas.add(a.target);
      if (a.target === sel) vecinas.add(a.source);
    }
    return {
      nodos: grafo.nodos.map((n) =>
        n.type === "area"
          ? n
          : {
              ...n,
              className: !sel
                ? ""
                : n.id === sel
                  ? "der-elegida"
                  : vecinas.has(n.id)
                    ? ""
                    : "der-apagada",
            },
      ),
      aristas: grafo.aristas.map(({ deducida, externa, ...a }) => {
        const activa = sel !== null && (a.source === sel || a.target === sel);
        const clases = [
          deducida && "der-deducida",
          activa && "der-activa",
          sel && !activa && "der-apagada",
        ];
        return {
          ...a,
          hidden: externa && !activa,
          zIndex: activa ? 10 : 0,
          className: clases.filter(Boolean).join(" "),
        };
      }),
    };
  }, [grafo, sel]);

  const irA = (id) => {
    const n = grafo.nodos.find((x) => x.id === id);
    if (!n) {
      onFoco(id); // no está en esta vista: se enfoca
      return;
    }
    setSel(id);
    flujo?.setCenter(n.position.x + n.width / 2, n.position.y + n.height / 2, {
      zoom: Math.max(flujo.getZoom(), 0.8),
      duration: 400,
    });
  };

  return (
    <ReactFlow
      nodes={nodos}
      edges={aristas}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onInit={setFlujo}
      onNodeClick={(e, n) => {
        const destino = e.target.closest("[data-ir]")?.dataset.ir;
        if (destino) irA(destino);
        else setSel(n.id);
      }}
      onNodeDoubleClick={(_, n) => onFoco(n.id)}
      onPaneClick={() => setSel(null)}
      forceColorMode={oscuro ? "dark" : "light"}
      fitView
      fitViewOptions={ajuste}
      minZoom={0.05}
      maxZoom={1.5}
      zoomOnDoubleClick={false}
      onlyRenderVisibleElements
      nodesDraggable={false}
      nodesConnectable={false}
      edgesFocusable={false}
    >
      <Background gap={24} />
      <Panel position="bottom-center" className="der-ayuda">
        {foco ? (
          <Boton chico icono={<Icono nombre="izquierda" />} onClick={() => onFoco(null)}>
            Ver todo
          </Boton>
        ) : sel ? (
          <Boton chico icono={<Icono nombre="buscar" />} onClick={() => onFoco(sel)}>
            Ver solo {sel}
          </Boton>
        ) : (
          <span>Clic: ver sus relaciones · Doble clic: ver solo esa tabla</span>
        )}
      </Panel>
      <Controls showInteractive={false} fitViewOptions={ajuste} position="bottom-left" />
      <MiniMap
        pannable
        zoomable
        nodeColor={colorMini}
        position="bottom-right"
        style={{ width: 120, height: 80 }}
      />
    </ReactFlow>
  );
}

export default function PanelDer({ oculto }) {
  const oscuro = useTemaOscuro();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true); // la primera carga arranca al montar
  const [soloClaves, setSoloClaves] = useState(false);
  const [foco, setFoco] = useState(null); // tabla que se ve sola con sus relaciones
  const [version, setVersion] = useState(0);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setDatos(await get(admin_esquema_ep));
      setFoco(null);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  // una sola carga al montar; después solo con el botón Recargar
  useEffect(() => {
    let vivo = true;
    get(admin_esquema_ep)
      .then((d) => {
        if (vivo) setDatos(d);
      })
      .catch((e) => {
        if (vivo) setError(e.message);
      })
      .finally(() => {
        if (vivo) setCargando(false);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const grafo = useMemo(
    () => (datos ? armarGrafo(datos, soloClaves, foco) : null),
    [datos, soloClaves, foco],
  );

  return (
    <section className="admin-panel admin-der" hidden={oculto}>
      <header className="admin-panel-cab">
        <span>Diagrama entidad-relación</span>
        <span className="admin-estado">
          <span className="der-leyenda" title="La barra es «uno»; la pata de gallo, «varios»">
            <svg width="44" height="14" viewBox="0 0 44 14" aria-hidden="true">
              <path d="M0 7H44M7 1v12M44 1L33 7l11 6" />
            </svg>
            uno a varios
          </span>
          <span className="der-leyenda" title="Sin FK en la base: se deduce por el nombre">
            <svg width="28" height="14" viewBox="0 0 28 14" aria-hidden="true">
              <path d="M0 7H28" strokeDasharray="6 4" />
            </svg>
            deducida
          </span>
          {TIPOS.map(([k, nombre]) => (
            <span key={k} className={`der-leyenda-tipo t-${k}`}>
              {nombre}
            </span>
          ))}
        </span>
        <Boton activo={soloClaves} onClick={() => setSoloClaves((s) => !s)}>
          Solo claves
        </Boton>
        <Boton icono={<Icono nombre="actualizar" />} onClick={cargar} disabled={cargando}>
          {cargando ? "Cargando…" : "Recargar"}
        </Boton>
      </header>
      <div className="admin-panel-cuerpo">
        {error ? (
          <Mensaje tipo="error">{error}</Mensaje>
        ) : !grafo ? (
          <Mensaje tipo="cargando" />
        ) : (
          <Lienzo
            key={`${soloClaves}-${foco}-${version}`}
            grafo={grafo}
            oscuro={oscuro}
            foco={foco}
            onFoco={setFoco}
          />
        )}
      </div>
    </section>
  );
}
