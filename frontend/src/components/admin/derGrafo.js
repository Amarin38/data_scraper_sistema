import dagre from "@dagrejs/dagre";
import { tam } from "./formato.js";

export const ANCHO = 260;
export const ALTO_CAB = 46;
export const ALTO_FILA = 24;

const SEP = 32; // espacio vertical entre tablas
const MARGEN = 32; // del marco del área a sus tablas
const ALTO_TITULO = 64; // franja del nombre del área
const SEP_AREA = 56; // espacio entre áreas
const BORDE_PASILLO = 28; // del borde de la tabla al primer tronco
const SEP_TRONCO = 14; // entre troncos del mismo pasillo
const PROPORCION = 1.65; // ancho / alto del lienzo
const HIJAS_ESPEJO = 5; // desde acá, la tabla central reparte sus hijas a los dos lados

// área de cada tabla por nombre; la que no coincide va con la primera tabla que referencia
const AREAS = [
  ["Garantías", /^(garantia|codigo_resolucion|proveedor|reclamo_)/],
  ["Usuarios", /^(usuario|aviso|consulta_|rol_|repuesto_fijado)/],
  ["Parque móvil", /^(parque_movil|chasis|motor|carroceria|aseguradora|interno)/],
  ["Repuestos y stock", /^(repuesto|ficha_stock|existencia|indice_|duracion_|prevision|estadistica_)/],
  ["Cabeceras y líneas", /^(cabecera|linea)/],
  ["Sistema", /^(carga_log|flyway|numerador)/],
];
const OTRAS = "Otras";

const compacto = new Intl.NumberFormat("es-AR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function familia(tipo) {
  if (/^(smallint|integer|bigint|numeric|decimal|real|double)/.test(tipo)) return "num";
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

const suma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);

// tablas del API → { nombre, columnas, alto, … } con lo que se muestra de cada una
function leerTablas(tablas, rels, soloClaves) {
  const refs = new Map(rels.map((r) => [`${r.tabla}.${r.columna}`, r.ref_tabla]));
  const entra = new Set(rels.map((r) => `${r.ref_tabla}.${r.ref_columna}`));
  return new Map(
    tablas.map((t) => {
      const columnas = t.columnas
        .map((c) => ({
          nombre: c.nombre,
          tipo: c.tipo,
          corto: corto(c.tipo),
          fam: familia(c.tipo),
          pk: c.pk,
          ref: refs.get(`${t.nombre}.${c.nombre}`),
        }))
        .filter((c) => !soloClaves || c.pk || c.ref || entra.has(`${t.nombre}.${c.nombre}`));
      const usadaPor = new Set(
        rels.filter((r) => r.ref_tabla === t.nombre).map((r) => r.tabla),
      ).size;
      return [
        t.nombre,
        {
          nombre: t.nombre,
          columnas,
          alto: ALTO_CAB + columnas.length * ALTO_FILA + 2,
          total: t.columnas.length,
          meta: `≈ ${compacto.format(t.filas_estimadas)} filas · ${tam(t.bytes)}`,
          usadaPor,
          maestra: usadaPor > 0 && !rels.some((r) => r.tabla === t.nombre),
          clavePk: t.columnas.filter((c) => c.pk).length,
        },
      ];
    }),
  );
}

function agruparPorArea(tablas, rels) {
  const deNombre = (n) => AREAS.find(([, re]) => re.test(n))?.[0];
  const areas = new Map();
  for (const n of tablas.keys()) {
    const ref = rels.find((r) => r.tabla === n)?.ref_tabla;
    const area = deNombre(n) ?? (ref && deNombre(ref)) ?? OTRAS;
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push(n);
  }
  return areas;
}

// dagre decide la columna (las referenciadas a la izquierda) y la altura de cada tabla
function enColumnas(ids, rels, tablas) {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: SEP, ranksep: 100 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const id of ids) g.setNode(id, { width: ANCHO, height: tablas.get(id).alto });
  for (const r of rels) {
    if (g.hasNode(r.tabla) && g.hasNode(r.ref_tabla)) g.setEdge(r.ref_tabla, r.tabla);
  }
  dagre.layout(g);
  const xs = [...new Set(ids.map((id) => Math.round(g.node(id).x)))].sort((a, b) => a - b);
  return new Map(
    ids.map((id) => {
      const { x, y } = g.node(id);
      return [id, { col: xs.indexOf(Math.round(x)), y: y - tablas.get(id).alto / 2 }];
    }),
  );
}

// grupos de tablas conectadas entre sí
function componentes(ids, rels) {
  const pendientes = new Set(ids);
  const grupos = [];
  for (const id of ids) {
    if (!pendientes.delete(id)) continue;
    const grupo = [id];
    for (const actual of grupo) {
      for (const r of rels) {
        const otra =
          r.tabla === actual ? r.ref_tabla : r.ref_tabla === actual ? r.tabla : null;
        if (otra && pendientes.delete(otra)) grupo.push(otra);
      }
    }
    grupos.push(grupo);
  }
  return grupos;
}

// una tabla muy referenciada va al centro, con sus hijas repartidas a izquierda y derecha
function ubicar(ids, rels, tablas) {
  const hijas = (id) =>
    new Set(rels.filter((r) => r.ref_tabla === id).map((r) => r.tabla)).size;
  const centro = ids
    .filter((id) => !rels.some((r) => r.tabla === id) && hijas(id) >= HIJAS_ESPEJO)
    .sort((a, b) => hijas(b) - hijas(a))[0];
  if (!centro) return enColumnas(ids, rels, tablas);

  const altoDe = (grupo) => suma(grupo, (id) => tablas.get(id).alto + SEP);
  const lados = [[], []];
  const grupos = componentes(ids.filter((id) => id !== centro), rels);
  for (const grupo of grupos.sort((a, b) => altoDe(b) - altoDe(a))) {
    lados[altoDe(lados[0]) <= altoDe(lados[1]) ? 0 : 1].push(...grupo);
  }
  const pos = new Map([[centro, { col: 0, y: 0 }]]);
  lados.forEach((lado, i) => {
    const parte = enColumnas([centro, ...lado], rels, tablas);
    const base = parte.get(centro);
    for (const id of lado) {
      const { col, y } = parte.get(id);
      pos.set(id, { col: (col - base.col) * (i ? -1 : 1), y: y - base.y });
    }
  });
  return pos;
}

function permutaciones(lista) {
  if (lista.length < 2) return [lista];
  return lista.flatMap((x, i) =>
    permutaciones([...lista.slice(0, i), ...lista.slice(i + 1)]).map((p) => [x, ...p]),
  );
}

// orden de los troncos de un pasillo que produce menos cruces
function ordenarTroncos(troncos) {
  if (troncos.length < 2 || troncos.length > 6) return troncos;
  const costo = (orden) => {
    let total = 0;
    orden.forEach((t, i) => {
      const ys = t.tramos.map((h) => h.y);
      const min = Math.min(...ys);
      const max = Math.max(...ys);
      orden.forEach((u, j) => {
        if (i === j) return;
        for (const h of u.tramos) {
          const pasa = h.izq ? i < j : i > j;
          if (pasa && h.y >= min && h.y <= max) total += 1;
          // dos tramos a la misma altura que se pisarían
          if (pasa && t.tramos.some((k) => k.izq !== h.izq && Math.abs(k.y - h.y) < 5)) {
            total += 10;
          }
        }
      });
    });
    return total;
  };
  let mejor = troncos;
  let menor = costo(troncos);
  for (const p of permutaciones(troncos)) {
    const c = costo(p);
    if (c < menor) [mejor, menor] = [p, c];
  }
  return mejor;
}

const altoColumna = (tabla, columna) => {
  const i = tabla.columnas.findIndex((c) => c.nombre === columna);
  return i < 0 ? ALTO_CAB / 2 : 1 + ALTO_CAB + (i + 0.5) * ALTO_FILA;
};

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

// extremos: barra = uno, pata de gallo = varios (dir: hacia dónde sale la línea)
const barra = (x, y, dir) => ` M${x + dir * 8} ${y - 6} v12`;
const pata = (x, y, dir) => ` M${x} ${y - 6} L${x + dir * 11} ${y} L${x} ${y + 6}`;

// ubica las tablas de un área y traza sus uniones: { pos, rutas, ancho, alto }
function armarArea(ids, rels, tablas) {
  const internas = rels.filter((r) => ids.includes(r.tabla) && ids.includes(r.ref_tabla));
  const unidas = ids.filter((id) =>
    internas.some((r) => r.tabla === id || r.ref_tabla === id),
  );
  const sueltas = ids.filter((id) => !unidas.includes(id));
  const pos = new Map();
  const rutas = new Map();
  let ancho = 0;
  let alto = 0;

  if (unidas.length) {
    const celdas = ubicar(unidas, internas, tablas);
    const y0 = Math.min(...[...celdas.values()].map((c) => c.y));
    const yDe = (id, columna) =>
      Math.round(celdas.get(id).y - y0) + altoColumna(tablas.get(id), columna);
    const cols = [...celdas.values()].map((c) => c.col);
    const desde = Math.min(...cols);
    const hasta = Math.max(...cols);

    let x = 0;
    for (let col = desde; col <= hasta; col++) {
      for (const [id, c] of celdas) {
        if (c.col !== col) continue;
        const y = Math.round(c.y - y0);
        pos.set(id, { x, y });
        alto = Math.max(alto, y + tablas.get(id).alto);
      }
      x += ANCHO;
      ancho = x;
      if (col === hasta) break;

      // pasillo hasta la columna siguiente: un solo tronco por tabla referenciada
      const porDestino = new Map();
      for (const r of internas) {
        const cs = celdas.get(r.tabla).col;
        const ct = celdas.get(r.ref_tabla).col;
        if (Math.min(cs, ct) !== col || Math.abs(cs - ct) !== 1) continue;
        const clave = `${r.ref_tabla}.${r.ref_columna}`;
        const izq = ct < cs; // la referenciada está a la izquierda del pasillo
        const yt = yDe(r.ref_tabla, r.ref_columna);
        if (!porDestino.has(clave)) {
          porDestino.set(clave, { rels: [], tramos: [{ y: yt, izq }] });
        }
        const ys = yDe(r.tabla, r.columna);
        porDestino.get(clave).rels.push({ r, ys, yt, izq });
        porDestino.get(clave).tramos.push({ y: ys, izq: !izq });
      }
      const troncos = ordenarTroncos([...porDestino.values()]);
      const pasillo = 2 * BORDE_PASILLO + Math.max(0, troncos.length - 1) * SEP_TRONCO;
      troncos.forEach((t, i) => {
        const xm = x + BORDE_PASILLO + i * SEP_TRONCO;
        for (const { r, ys, yt, izq } of t.rels) {
          const xt = izq ? x : x + pasillo;
          const xs = izq ? x + pasillo : x;
          rutas.set(r, { xs, ys, xt, yt, xm, dir: izq ? -1 : 1 });
        }
      });
      x += pasillo;
    }
  }

  // sin uniones dentro del área: en filas, debajo
  const porFila = Math.max(2, Math.floor((ancho + SEP) / (ANCHO + SEP)));
  for (let i = 0; i < sueltas.length; i += porFila) {
    const fila = sueltas.slice(i, i + porFila);
    const y = alto ? alto + SEP : 0;
    fila.forEach((id, c) => pos.set(id, { x: c * (ANCHO + SEP), y }));
    alto = y + Math.max(...fila.map((id) => tablas.get(id).alto));
    ancho = Math.max(ancho, fila.length * (ANCHO + SEP) - SEP);
  }
  return { pos, rutas, ancho: ancho + 2 * MARGEN, alto: alto + ALTO_TITULO + MARGEN };
}

// reparte las áreas en el lienzo; prueba varios anchos y deja el que entra con más zoom
function repartir(areas) {
  const cajas = [...areas].sort((a, b) => b.alto - a.alto);
  const minimo = Math.max(...cajas.map((c) => c.ancho));
  const maximo = suma(cajas, (c) => c.ancho + SEP_AREA);
  let mejor = null;
  for (let i = 0; i <= 24; i++) {
    const limite = minimo + ((maximo - minimo) * i) / 24;
    const puestas = [];
    for (const c of cajas) {
      const lugares = [0, ...puestas.map((p) => p.x + p.c.ancho + SEP_AREA)]
        .filter((x) => x + c.ancho <= limite + 1)
        .map((x) => ({
          x,
          y: Math.max(
            0,
            ...puestas
              .filter((p) => x < p.x + p.c.ancho + SEP_AREA && p.x < x + c.ancho + SEP_AREA)
              .map((p) => p.y + p.c.alto + SEP_AREA),
          ),
        }))
        .sort((a, b) => a.y - b.y || a.x - b.x);
      puestas.push({ c, ...lugares[0] });
    }
    const w = Math.max(...puestas.map((p) => p.x + p.c.ancho));
    const h = Math.max(...puestas.map((p) => p.y + p.c.alto));
    const costo = Math.max(w / PROPORCION, h);
    if (!mejor || costo < mejor.costo) mejor = { costo, puestas };
  }
  return mejor.puestas;
}

// esquema del API → nodos y aristas de React Flow; con foco, solo esa tabla y las unidas a ella
export function armarGrafo(datos, soloClaves, foco) {
  const base = datos.tablas.filter((t) => t.tipo === "tabla");
  const existe = new Set(base.map((t) => t.nombre));
  const rels = datos.relaciones.filter(
    (r) => r.tabla !== r.ref_tabla && existe.has(r.tabla) && existe.has(r.ref_tabla),
  );
  const tablas = leerTablas(base, rels, soloClaves);

  let visibles = rels;
  let grupos;
  if (foco) {
    visibles = rels.filter((r) => r.tabla === foco || r.ref_tabla === foco);
    const ids = new Set([foco, ...visibles.flatMap((r) => [r.tabla, r.ref_tabla])]);
    grupos = new Map([[`${foco} y sus relaciones`, [...ids]]]);
  } else {
    grupos = agruparPorArea(tablas, rels);
  }

  const areas = [...grupos].map(([titulo, ids]) => ({
    titulo,
    ...armarArea(ids, visibles, tablas),
  }));

  const nodos = [];
  const lugar = new Map(); // tabla → posición absoluta
  const rutas = new Map();
  for (const { c, x, y } of repartir(areas)) {
    nodos.push({
      id: `area:${c.titulo}`,
      type: "area",
      position: { x, y },
      width: c.ancho,
      height: c.alto,
      zIndex: -1,
      selectable: false,
      focusable: false,
      style: { pointerEvents: "none" },
      data: { titulo: c.titulo, cantidad: c.pos.size },
    });
    const dx = x + MARGEN;
    const dy = y + ALTO_TITULO;
    for (const [id, p] of c.pos) lugar.set(id, { x: p.x + dx, y: p.y + dy });
    for (const [r, t] of c.rutas) {
      rutas.set(r, {
        ...t,
        xs: t.xs + dx,
        xt: t.xt + dx,
        xm: t.xm + dx,
        ys: t.ys + dy,
        yt: t.yt + dy,
      });
    }
  }

  const aristas = visibles.map((r) => {
    const tabla = tablas.get(r.tabla);
    // la FK que es toda la PK admite una sola fila por registro: uno a uno
    const unoAUno =
      tabla.clavePk === 1 && tabla.columnas.some((c) => c.pk && c.nombre === r.columna);
    const extremo = unoAUno ? barra : pata;
    const t = rutas.get(r);
    let ruta;
    if (t) {
      ruta =
        redondeada([
          [t.xs, t.ys],
          [t.xm, t.ys],
          [t.xm, t.yt],
          [t.xt, t.yt],
        ]) +
        extremo(t.xs, t.ys, t.dir) +
        barra(t.xt, t.yt, -t.dir);
    } else {
      // une áreas distintas: curva que solo se ve al elegir una de las dos tablas
      const s = lugar.get(r.tabla);
      const d = lugar.get(r.ref_tabla);
      const ds = d.x >= s.x + ANCHO ? 1 : -1;
      const dd = s.x >= d.x + ANCHO ? 1 : -1;
      const xs = ds > 0 ? s.x + ANCHO : s.x;
      const xt = dd > 0 ? d.x + ANCHO : d.x;
      const ys = s.y + altoColumna(tabla, r.columna);
      const yt = d.y + altoColumna(tablas.get(r.ref_tabla), r.ref_columna);
      const k = Math.max(60, Math.abs(xt - xs) / 2.5);
      ruta =
        `M${xs} ${ys} C${xs + ds * k} ${ys} ${xt + dd * k} ${yt} ${xt} ${yt}` +
        extremo(xs, ys, ds) +
        barra(xt, yt, dd);
    }
    return {
      id: `${r.tabla}.${r.columna}->${r.ref_tabla}.${r.ref_columna}`,
      source: r.tabla,
      target: r.ref_tabla,
      type: "union",
      data: { ruta },
      deducida: !r.real,
      externa: !t,
    };
  });

  const dibujadas = new Set([...rutas.keys()].map((r) => `${r.tabla}.${r.columna}`));
  for (const [id, position] of lugar) {
    const t = tablas.get(id);
    nodos.push({
      id,
      type: "tabla",
      position,
      width: ANCHO,
      height: t.alto,
      data: {
        ...t,
        // la FK sin línea a la vista dice a qué tabla va
        columnas: t.columnas.map((c) => ({
          ...c,
          ir: c.ref && !dibujadas.has(`${id}.${c.nombre}`) ? c.ref : null,
        })),
      },
    });
  }
  return { nodos, aristas };
}
