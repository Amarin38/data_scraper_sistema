import "@xyflow/react/dist/style.css";
import dagre from "@dagrejs/dagre";
import {
  Background,
  BaseEdge,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useNodesState,
} from "@xyflow/react";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { get } from "../../api/client.js";
import { admin_esquema_ep, fmt_numero } from "../../constants.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";
import { tam } from "./formato.js";

const ANCHO = 260;
const ALTO_CAB = 46;
const ALTO_FILA = 24;
const SEPARACION = 56; // entre columnas: por ahí bajan las flechas
const SEP_V = 80; // entre filas: por ahí corren las flechas horizontales
const POR_FILA = 5; // tablas por fila
const SEP_BLOQUE = 220; // espacio entre grupos de tablas conectadas

// familia del tipo → color (variables --tipo-* en variables.css)
const TIPOS = [
  ["num", "número"],
  ["txt", "texto"],
  ["fecha", "fecha"],
  ["bool", "sí/no"],
  ["enum", "enum"],
  ["json", "json"],
];

function familia(tipo) {
  if (/^(smallint|integer|bigint|numeric|decimal|real|double)/.test(tipo))
    return "num";
  if (/^(character|text|varchar|uuid)/.test(tipo)) return "txt";
  if (/^(date|time|interval)/.test(tipo)) return "fecha";
  if (tipo === "boolean") return "bool";
  if (/^jsonb?$/.test(tipo)) return "json";
  return "enum"; // tipos propios de la base
}

const corto = (tipo) =>
  tipo
    .replace("character varying", "varchar")
    .replace("timestamp with time zone", "timestamptz")
    .replace("timestamp without time zone", "timestamp")
    .replace("double precision", "double");

const TablaNodo = memo(function TablaNodo({ data }) {
  return (
    <div className="der-tabla" style={{ width: ANCHO, height: data.alto }}>
      {/* anclas invisibles: React Flow las necesita; las flechas llevan su propia ruta */}
      <Handle
        type="target"
        position={Position.Top}
        className="der-ancla"
        isConnectable={false}
      />
      <Handle
        type="source"
        position={Position.Bottom}
        className="der-ancla"
        isConnectable={false}
      />
      <div
        className={`der-cab${data.maestra ? " maestra" : ""}`}
        style={{ height: ALTO_CAB }}
        title={`Usa ${data.sal} tabla(s) · la usan ${data.ent}`}
      >
        <div className="der-cab-txt">
          <span className="der-titulo">{data.nombre}</span>
          <span className="der-meta">{data.meta}</span>
        </div>
        <span className="der-cant" title="Columnas">
          {data.total} col.
        </span>
      </div>
      <ul className="der-cols">
        {data.columnas.map((c) => (
          <li
            key={c.nombre}
            className={`der-col${c.pk ? " pk" : ""}${c.saliente ? " fk" : ""}`}
            style={{ height: ALTO_FILA }}
          >
            <span className="der-pk">
              {c.pk ? "PK" : c.saliente ? "FK" : ""}
            </span>
            <span className="der-nom" title={c.nombre}>
              {c.nombre}
            </span>
            <span className={`der-tipo t-${c.fam}`} title={c.tipo}>
              {c.corto}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
});

// flecha con recorrido ya calculado (rectas y esquinas redondeadas)
const Arista = memo(function Arista({ data, markerEnd }) {
  return <BaseEdge path={data.ruta} markerEnd={markerEnd} />;
});

const nodeTypes = { tabla: TablaNodo };
const edgeTypes = { ortogonal: Arista };

// polilínea → path SVG con las esquinas redondeadas
function redondeada(puntos, radio = 8) {
  const p = puntos.filter(
    (q, i) => i === 0 || q[0] !== puntos[i - 1][0] || q[1] !== puntos[i - 1][1],
  );
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [x0, y0] = p[i - 1];
    const [x1, y1] = p[i];
    const [x2, y2] = p[i + 1];
    const l1 = Math.hypot(x1 - x0, y1 - y0);
    const l2 = Math.hypot(x2 - x1, y2 - y1);
    const r = Math.min(radio, l1 / 2, l2 / 2);
    d += ` L${x1 + ((x0 - x1) / l1) * r} ${y1 + ((y0 - y1) / l1) * r}`;
    d += ` Q${x1} ${y1} ${x1 + ((x2 - x1) / l2) * r} ${y1 + ((y2 - y1) / l2) * r}`;
  }
  const u = p[p.length - 1];
  return `${d} L${u[0]} ${u[1]}`;
}

// de las tablas y relaciones del API a nodos y aristas ya ubicados
// de las tablas y relaciones del API a nodos y aristas ya ubicados
function armarGrafo(datos, soloClaves) {
  const tablas = datos.tablas.filter((t) => t.tipo === "tabla");
  const nombres = new Set(tablas.map((t) => t.nombre));
  const rels = datos.relaciones.filter(
    (r) =>
      r.tabla !== r.ref_tabla &&
      nombres.has(r.tabla) &&
      nombres.has(r.ref_tabla),
  );
  const sale = new Set(rels.map((r) => `${r.tabla}.${r.columna}`));
  const entra = new Set(rels.map((r) => `${r.ref_tabla}.${r.ref_columna}`));

  const usa = {};
  const usada = {};

  for (const r of rels) {
    usa[r.tabla] = (usa[r.tabla] ?? 0) + 1;
    usada[r.ref_tabla] = (usada[r.ref_tabla] ?? 0) + 1;
  }

  const nodos = tablas.map((t) => {
    const columnas = t.columnas
      .filter((c) => {
        const k = `${t.nombre}.${c.nombre}`;
        return !soloClaves || c.pk || sale.has(k) || entra.has(k);
      })
      .map((c) => ({
        nombre: c.nombre,
        tipo: c.tipo,
        corto: corto(c.tipo),
        fam: familia(c.tipo),
        pk: c.pk,
        saliente: sale.has(`${t.nombre}.${c.nombre}`),
      }));
    const alto = ALTO_CAB + columnas.length * ALTO_FILA + 2;
    const sal = usa[t.nombre] ?? 0;
    const ent = usada[t.nombre] ?? 0;
    return {
      id: t.nombre,
      type: "tabla",
      position: { x: 0, y: 0 },
      draggable: false,
      data: {
        nombre: t.nombre,
        columnas,
        alto,
        total: t.columnas.length,
        meta: `≈ ${fmt_numero(t.filas_estimadas)} filas · ${tam(t.bytes)}`,
        sal,
        ent,
        maestra: ent > 0 && sal === 0, // la usan otras y no usa ninguna
      },
      alto,
    };
  });

  // dagre decide los niveles (padres arriba) y el orden dentro de cada nivel
  const conectadas = new Set(rels.flatMap((r) => [r.tabla, r.ref_tabla]));
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: SEPARACION, ranksep: SEP_V });
  g.setDefaultEdgeLabel(() => ({}));
  for (const n of nodos) {
    if (conectadas.has(n.id)) g.setNode(n.id, { width: ANCHO, height: n.alto });
  }
  for (const r of rels) g.setEdge(r.ref_tabla, r.tabla);
  dagre.layout(g);

  // grupos de tablas conectadas entre sí (componentes del grafo)
  const padre = new Map([...conectadas].map((id) => [id, id]));
  const raiz = (id) => {
    while (padre.get(id) !== id) {
      padre.set(id, padre.get(padre.get(id)));
      id = padre.get(id);
    }
    return id;
  };
  for (const r of rels) padre.set(raiz(r.tabla), raiz(r.ref_tabla));
  const grupos = new Map();
  for (const n of nodos) {
    if (!conectadas.has(n.id)) continue;
    const k = raiz(n.id);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(n);
  }
  const bloques = [...grupos.values()].sort((a, b) => b.length - a.length);

  // cada grupo es un bloque propio con grilla fija; los bloques van uno al lado del otro
  const paso = ANCHO + SEPARACION;
  const geo = new Map(); // id → { x, y, alto, fila }
  const filas = []; // por fila: { arriba, abajo }
  let ox = 0;

  const colocar = (niveles, cols) => {
    let y = 0;
    let anchoCols = 0;
    for (const nivel of niveles) {
      for (let i = 0; i < nivel.length; i += cols) {
        const fila = nivel.slice(i, i + cols);
        let altoFila = 0;
        fila.forEach((n, c) => {
          const x = ox + c * paso;
          n.position = { x, y };
          geo.set(n.id, { x, y, alto: n.alto, fila: filas.length });
          altoFila = Math.max(altoFila, n.alto);
        });
        filas.push({ arriba: y, abajo: y + altoFila });
        y += altoFila + SEP_V;
        anchoCols = Math.max(anchoCols, fila.length);
      }
    }
    ox += anchoCols * paso - SEPARACION + SEP_BLOQUE;
  };

  for (const miembros of bloques) {
    const porNivel = new Map();
    for (const n of miembros) {
      const p = g.node(n.id);
      const k = Math.round(p.y);
      if (!porNivel.has(k)) porNivel.set(k, []);
      porNivel.get(k).push({ n, x: p.x });
    }
    const niveles = [...porNivel.keys()]
      .sort((a, b) => a - b)
      .map((k) =>
        porNivel
          .get(k)
          .sort((a, b) => a.x - b.x)
          .map((e) => e.n),
      );
    const cols = Math.min(
      POR_FILA,
      Math.max(2, Math.ceil(Math.sqrt(miembros.length)) + 1),
    );
    colocar(niveles, cols);
  }

  // las que no tienen uniones: un último bloque de dos columnas
  const sueltas = nodos.filter((n) => !conectadas.has(n.id));
  if (sueltas.length) colocar([sueltas], 2);

  // lado de cada flecha: sale/llega por arriba o por abajo según la fila del otro extremo
  const info = rels.map((r) => {
    const s = geo.get(r.tabla);
    const t = geo.get(r.ref_tabla);
    return {
      s,
      t,
      sLado: t.fila > s.fila ? "abajo" : "arriba",
      tLado: t.fila < s.fila ? "abajo" : "arriba",
    };
  });

  // las flechas que comparten un borde se reparten a lo largo de él, ordenadas por destino
  const lados = new Map();
  const anotar = (id, lado, clave, x0, otroX) => {
    const k = `${id}|${lado}`;
    if (!lados.has(k)) lados.set(k, []);
    lados.get(k).push({ clave, x0, otroX });
  };
  rels.forEach((r, i) => {
    const { s, t, sLado, tLado } = info[i];
    anotar(r.tabla, sLado, `${i}s`, s.x, t.x);
    anotar(r.ref_tabla, tLado, `${i}t`, t.x, s.x);
  });
  const puntos = new Map();
  for (const lista of lados.values()) {
    lista.sort((a, b) => a.otroX - b.otroX);
    lista.forEach((e, k) =>
      puntos.set(e.clave, e.x0 + (ANCHO * (k + 1)) / (lista.length + 1)),
    );
  }

  // pasillo horizontal junto a una fila (en el espacio entre filas)
  const canal = (fila, lado) =>
    lado === "arriba"
      ? filas[fila].arriba - SEP_V / 2
      : filas[fila].abajo + SEP_V / 2;

  const aristas = rels.map((r, i) => {
    const { s, t, sLado, tLado } = info[i];
    const sx = puntos.get(`${i}s`);
    const tx = puntos.get(`${i}t`);
    const j = (i % 5) - 2; // pequeño desvío para que no se superpongan del todo
    const sy = sLado === "arriba" ? s.y : s.y + s.alto;
    const ty = tLado === "arriba" ? t.y : t.y + t.alto;
    const ys = canal(s.fila, sLado) + j * 4;
    const yt = canal(t.fila, tLado) + j * 4;

    const ruta = [
      [sx, sy],
      [sx, ys],
    ];
    if (ys !== yt) {
      // baja por el pasillo vertical (entre columnas) más cercano a la tabla destino
      const izq = t.x - SEPARACION / 2;
      const der = t.x + ANCHO + SEPARACION / 2;
      const lx = (Math.abs(sx - izq) <= Math.abs(sx - der) ? izq : der) + j * 5;
      ruta.push([lx, ys], [lx, yt]);
    }
    ruta.push([tx, yt], [tx, ty]);

    return {
      id: `${r.tabla}.${r.columna}->${r.ref_tabla}.${r.ref_columna}`,
      source: r.tabla,
      target: r.ref_tabla,
      type: "ortogonal",
      data: { ruta: redondeada(ruta) },
      deducida: !r.real,
    };
  });

  return { nodos, aristas };
}

function Lienzo({ grafo, oscuro }) {
  const [nodos, , onNodesChange] = useNodesState(grafo.nodos);
  const [sel, setSel] = useState(null);

  // las uniones de la tabla elegida se resaltan
  const aristas = useMemo(
    () =>
      grafo.aristas.map((a) => {
        const activa = sel && (a.source === sel || a.target === sel);
        return {
          ...a,
          zIndex: activa ? 10 : 0,
          className:
            `${a.deducida ? "der-deducida" : ""}${activa ? " der-activa" : ""}`.trim(),
          markerEnd: {
            type: MarkerType.ArrowClosed,
            width: 14,
            height: 14,
            color: activa ? "var(--acento)" : "var(--texto-tenue)",
          },
        };
      }),
    [grafo, sel],
  );

  return (
    <ReactFlow
      nodes={nodos}
      edges={aristas}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_, n) => setSel(n.id)}
      onPaneClick={() => setSel(null)}
      colorMode={oscuro ? "dark" : "light"}
      fitView
      minZoom={0.05}
      maxZoom={1.5}
      onlyRenderVisibleElements
      nodesDraggable={false}
      nodesConnectable={false}
      edgesFocusable={false}
    >
      <Background gap={24} />
      <Controls showInteractive={false} position="bottom-left" />
      <MiniMap
        pannable
        zoomable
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
  const [version, setVersion] = useState(0); // cambiarla vuelve a acomodar las cajas

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      setDatos(await get(admin_esquema_ep));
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
        if (!vivo) return;
        setDatos(d);
        setVersion((v) => v + 1);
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
    () => (datos ? armarGrafo(datos, soloClaves) : null),
    [datos, soloClaves],
  );

  return (
    <section className="admin-panel admin-der" hidden={oculto}>
      <header className="admin-panel-cab">
        <span>Diagrama entidad-relación</span>
        <span className="admin-estado">
          <span className="der-leyenda">FK</span>
          <span className="der-leyenda deducida">deducida</span>
          {TIPOS.map(([k, nombre]) => (
            <span key={k} className={`der-leyenda-tipo t-${k}`}>
              {nombre}
            </span>
          ))}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={soloClaves}
          className={`admin-opcion${soloClaves ? " activa" : ""}`}
          onClick={() => setSoloClaves((s) => !s)}
        >
          Solo claves
        </button>
        <button
          type="button"
          onClick={() => setVersion((v) => v + 1)}
          disabled={!grafo}
        >
          Reacomodar
        </button>
        <button type="button" onClick={cargar} disabled={cargando}>
          {cargando ? "Cargando…" : "Recargar"}
        </button>
      </header>
      <div className="admin-panel-cuerpo">
        {error ? (
          <p className="admin-error">{error}</p>
        ) : !grafo ? (
          <p className="admin-vacio">Cargando…</p>
        ) : (
          <Lienzo
            key={`${soloClaves}-${version}`}
            grafo={grafo}
            oscuro={oscuro}
          />
        )}
      </div>
    </section>
  );
}
