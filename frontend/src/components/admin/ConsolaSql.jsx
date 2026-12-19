import { sql as lenguajeSql, PostgreSQL } from "@codemirror/lang-sql";
import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import CodeMirror from "@uiw/react-codemirror";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { descargar, post } from "../../api/client.js";
import { admin_sql_csv_ep, admin_sql_ep, fmt_numero } from "../../constants.js";
import { useTemaOscuro } from "../../hooks/useTemaOscuro.js";
import Tabla from "../tabla/Tabla.jsx";
import Boton from "../controles/Boton.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import Divisor from "./Divisor.jsx";
import Lateral from "./Lateral.jsx";
import PlanEjecucion from "./PlanEjecucion.jsx";

// el diagrama (React Flow + dagre) solo se descarga al abrir la pestaña DER
const PanelDer = lazy(() => import("./PanelDer.jsx"));

const CLAVE = "admin-paneles";
const POR_DEFECTO = { esquema: 0.28, editor: 0.35 };

function leerPaneles() {
  try {
    return { ...POR_DEFECTO, ...JSON.parse(localStorage.getItem(CLAVE)) };
  } catch {
    return POR_DEFECTO;
  }
}

// colores del editor desde las variables de la página: sigue solo el modo claro/noche
const temaEditor = (oscuro) =>
  EditorView.theme(
    {
      "&": {
        height: "100%",
        backgroundColor: "var(--sup)",
        color: "var(--texto-fuerte)",
        fontSize: "var(--fs-campo)",
      },
      "&.cm-focused": { outline: "none" },
      ".cm-gutters": {
        backgroundColor: "var(--sup2)",
        color: "var(--texto-tenue)",
        border: "none",
      },
      ".cm-activeLine, .cm-activeLineGutter": {
        backgroundColor: "var(--hover-fila)",
      },
      ".cm-cursor": { borderLeftColor: "var(--texto-fuerte)" },
    },
    { dark: oscuro },
  );

const celda = (v) =>
  v === null ? (
    <span className="admin-null">NULL</span>
  ) : typeof v === "boolean" ? (
    String(v)
  ) : (
    v
  );

// columnas por posición (c0, c1…): dos columnas con el mismo nombre no se pisan
function armarResultado(d, extra) {
  const columnas = d.columnas.map((titulo, i) => ({
    campo: `c${i}`,
    titulo,
    render: (f) => celda(f[`c${i}`]),
  }));
  const filas = d.filas.map((fila, n) => {
    const obj = { _i: n };
    fila.forEach((v, i) => {
      obj[`c${i}`] = v;
    });
    return obj;
  });
  return {
    ...d,
    ...extra,
    columnas,
    filas,
    filtros: {},
    texto: extra.plan ? d.filas.map((f) => f[0]).join("\n") : null,
  };
}

const marca = () => new Date().toISOString().slice(0, 16).replace(/\D/g, "");

export default function ConsolaSql({ vista, onVista, ref }) {
  const oscuro = useTemaOscuro();
  const [derVisto, setDerVisto] = useState(false); // el DER se monta la primera vez y queda
  const [sql, setSql] = useState("SELECT * FROM repuesto LIMIT 100");
  const [escritura, setEscritura] = useState(false);
  const [res, setRes] = useState(null);
  const [error, setError] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [paneles, setPaneles] = useState(leerPaneles);
  const cuerpoRef = useRef(null);
  const sqlRef = useRef(null);
  const vistaEditor = useRef(null);
  const texto = useRef(sql); // el texto actual sin re-renderizar el esquema en cada tecla
  const ocupado = useRef(false);

  if (vista === "der" && !derVisto) setDerVisto(true);

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(paneles));
    } catch {
      /* sin almacenamiento: los tamaños no se recuerdan */
    }
  }, [paneles]);

  const poner = useCallback((valor) => {
    texto.current = valor;
    setSql(valor);
  }, []);

  const correr = useCallback(async (consulta, esc, plan) => {
    if (!consulta.trim() || ocupado.current) return;
    ocupado.current = true;
    setCargando(true);
    setError(null);
    setAviso(null);
    try {
      const d = await post(admin_sql_ep, { sql: consulta, escritura: esc });
      setRes(armarResultado(d, { sql: consulta, escritura: esc, plan }));
    } catch (e) {
      setRes(null);
      setError(e.message);
    } finally {
      ocupado.current = false;
      setCargando(false);
    }
  }, []);

  const ejecutar = useCallback(
    (c) => correr(typeof c === "string" ? c : texto.current, escritura, false),
    [correr, escritura],
  );

  // Plan: ANALYZE solo en lecturas. Siempre en solo lectura, así que nunca ejecuta cambios.
  const explicar = useCallback(() => {
    const base = texto.current.trim().replace(/;+\s*$/, "");
    if (!base) return;
    const lectura = /^\(?\s*(select|with|values|table)\b/i.test(base);
    const consulta = /^explain\b/i.test(base)
      ? base
      : `EXPLAIN ${lectura ? "(ANALYZE, BUFFERS) " : ""}${base}`;
    correr(consulta, false, true);
  }, [correr]);

  const exportar = useCallback(async () => {
    if (!res) return;
    setAviso(null);
    try {
      await descargar(
        admin_sql_csv_ep,
        { sql: res.sql },
        `consulta-${marca()}.csv`,
      );
    } catch (e) {
      setAviso(e.message);
    }
  }, [res]);

  // el atajo del editor se crea una sola vez y llama siempre a la última versión
  const ejecutarRef = useRef(ejecutar);
  useEffect(() => {
    ejecutarRef.current = ejecutar;
  }, [ejecutar]);

  const extensiones = useMemo(
    () => [
      lenguajeSql({ dialect: PostgreSQL }),
      temaEditor(oscuro),
      Prec.highest(
        // eslint-disable-next-line react-hooks/refs -- el ref se lee al pulsar la tecla, no en el render
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              ejecutarRef.current();
              return true;
            },
          },
        ]),
      ),
    ],
    [oscuro],
  );

  // pone la consulta en el editor y la ejecuta (esquema "Ver", Calidad "Ver")
  const consultar = useCallback(
    (consulta) => {
      onVista("sql");
      poner(consulta);
      ejecutarRef.current(consulta);
    },
    [onVista, poner],
  );

  // pone la consulta en el editor sin ejecutarla (historial y guardadas)
  const cargar = useCallback(
    (consulta) => {
      onVista("sql");
      poner(consulta);
    },
    [onVista, poner],
  );

  useImperativeHandle(ref, () => ({ consultar }), [consultar]);

  const insertar = useCallback((t) => {
    const v = vistaEditor.current;
    if (!v) return;
    v.dispatch(v.state.replaceSelection(t));
    v.focus();
  }, []);

  const obtenerSql = useCallback(() => texto.current, []);

  // pagina en memoria las filas que ya devolvió la consola (Tabla pide `page` y `limit`)
  const datosTabla = useMemo(
    () =>
      async ({ page, limit }) => ({
        items: res.filas.slice(page * limit, (page + 1) * limit),
        total: res.filas.length,
      }),
    [res],
  );

  const hayTabla = !!res && !res.plan && res.columnas.length > 0;
  const resumen = !res
    ? ""
    : res.plan
      ? "Plan de ejecución"
      : hayTabla
        ? `${fmt_numero(res.filas.length, { corto: false })} ${res.filas.length === 1 ? "fila" : "filas"}`
        : res.afectadas != null
          ? `${fmt_numero(res.afectadas, { corto: false })} ${res.afectadas === 1 ? "fila afectada" : "filas afectadas"}`
          : "Listo";
  const cambiar = (clave) => (v) => setPaneles((p) => ({ ...p, [clave]: v }));

  return (
    <div
      ref={cuerpoRef}
      className="contenido admin-cuerpo"
      hidden={vista !== "sql" && vista !== "der"}
      style={{
        "--col-izq": `${(1 - paneles.esquema) * 1000}fr`,
        "--col-esq": `${paneles.esquema * 1000}fr`,
      }}
    >
      <div className="admin-izq">
        {/* el editor y los resultados quedan montados (ocultos) mientras se ve el DER */}
        <div
          ref={sqlRef}
          className="admin-sql"
          hidden={vista !== "sql"}
          style={{
            "--fila-ed": `${paneles.editor * 1000}fr`,
            "--fila-res": `${(1 - paneles.editor) * 1000}fr`,
          }}
        >
          <section className="admin-panel">
            <header className="admin-panel-cab">
              <span>Consulta</span>
              <span className="admin-estado">
                {cargando ? (
                  "Ejecutando…"
                ) : aviso ? (
                  <span className="admin-aviso">{aviso}</span>
                ) : res ? (
                  `${resumen} · ${res.ms} ms${res.truncado ? " · primeras 1.000" : ""}`
                ) : (
                  ""
                )}
              </span>
              <div className="admin-acciones">
                <Boton
                  chico
                  variante="peligro"
                  activo={escritura}
                  title="Con la escritura activada, los cambios se confirman al ejecutar"
                  onClick={() => setEscritura((e) => !e)}
                >
                  {escritura ? "Escritura activada" : "Solo lectura"}
                </Boton>
                <Boton
                  chico
                  onClick={explicar}
                  disabled={cargando || !sql.trim()}
                  title="EXPLAIN: cómo ejecuta Postgres la consulta"
                >
                  Plan
                </Boton>
                {hayTabla && !res.escritura && (
                  <Boton
                    chico
                    icono={<Icono nombre="descargar" />}
                    onClick={exportar}
                    title="Descarga el resultado completo (hasta 500.000 filas)"
                  >
                    CSV
                  </Boton>
                )}
                <Boton
                  chico
                  variante="principal"
                  onClick={() => ejecutar()}
                  disabled={cargando || !sql.trim()}
                >
                  {cargando ? "Ejecutando…" : "Ejecutar"}
                </Boton>
                <kbd className="admin-atajo">Ctrl+Enter</kbd>
              </div>
            </header>
            <div className="admin-panel-cuerpo">
              <CodeMirror
                value={sql}
                height="100%"
                theme={oscuro ? "dark" : "light"}
                extensions={extensiones}
                onChange={poner}
                onCreateEditor={(view) => {
                  vistaEditor.current = view;
                }}
                placeholder="Escribí una consulta SQL…"
                basicSetup={{ foldGutter: false }}
              />
            </div>
          </section>

          <Divisor
            eje="y"
            contenedor={sqlRef}
            valor={paneles.editor}
            min={0.12}
            max={0.75}
            onCambio={cambiar("editor")}
          />

          {/* resultado sin barra de título: solo la tabla */}
          <section className="admin-panel admin-resultado">
            <div className="admin-panel-cuerpo">
              {error ? (
                <Mensaje tipo="error">{error}</Mensaje>
              ) : res?.plan ? (
                <PlanEjecucion texto={res.texto} />
              ) : hayTabla ? (
                <Tabla
                  datosTabla={datosTabla}
                  columnas={res.columnas}
                  filtros={res.filtros}
                  ordenCol="_"
                  pkFila="_i"
                  paginacion="offset"
                />
              ) : (
                <Mensaje>
                  {res
                    ? "Consulta ejecutada, sin filas para mostrar."
                    : "Escribí una consulta y ejecutala con Ctrl+Enter."}
                </Mensaje>
              )}
            </div>
          </section>
        </div>

        {/* el DER se carga una vez y queda congelado (oculto) hasta que se pida Recargar */}
        {derVisto && (
          <Suspense
            fallback={<Mensaje tipo="cargando" />}
          >
            <PanelDer oculto={vista !== "der"} />
          </Suspense>
        )}
      </div>

      <Divisor
        eje="x"
        invertir
        contenedor={cuerpoRef}
        valor={paneles.esquema}
        min={0.15}
        max={0.5}
        onCambio={cambiar("esquema")}
      />

      <aside className="admin-panel admin-esquema">
        <Lateral
          obtenerSql={obtenerSql}
          onInsertar={insertar}
          onConsultar={consultar}
          onCargar={cargar}
        />
      </aside>
    </div>
  );
}
