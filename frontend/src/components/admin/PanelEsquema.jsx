import { memo, useEffect, useMemo, useState } from "react";
import { get } from "../../api/client.js";
import { admin_esquema_ep } from "../../constants.js";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import { numero, tam } from "./formato.js";

// los nombres con mayúsculas o símbolos van entre comillas, como exige PostgreSQL
const ident = (n) =>
  /^[a-z_][a-z0-9_]*$/.test(n) ? n : `"${n.replaceAll('"', '""')}"`;

// tablas técnicas: no son del negocio
const SISTEMA = new Set([
  "flyway_schema_history",
  "consulta_sql_log",
  "consulta_guardada",
  "carga_log",
]);
const GRUPOS = [
  ["tabla", "Mis tablas"],
  ["vista", "Vistas"],
  ["sistema", "Sistema"],
];
const grupoDe = (t) =>
  t.tipo !== "tabla" ? "vista" : SISTEMA.has(t.nombre) ? "sistema" : "tabla";

export default memo(function PanelEsquema({ onInsertar, onConsultar }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const [busqueda, setBusqueda] = useState("");
  const [abiertas, setAbiertas] = useState(() => new Set());

  useEffect(() => {
    let cancelado = false;
    get(admin_esquema_ep)
      .then((d) => {
        if (!cancelado) setDatos(d);
      })
      .catch((e) => {
        if (!cancelado) setError(e.message);
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, [version]);

  function recargar() {
    setCargando(true);
    setError(null);
    setVersion((v) => v + 1);
  }

  // uniones de cada tabla: las que salen de ella y las que llegan a ella
  const { salientes, entrantes } = useMemo(() => {
    const salientes = {};
    const entrantes = {};
    for (const r of datos?.relaciones ?? []) {
      (salientes[r.tabla] ??= []).push(r);
      (entrantes[r.ref_tabla] ??= []).push(r);
    }
    return { salientes, entrantes };
  }, [datos]);

  const q = busqueda.trim().toLowerCase();
  const visibles = useMemo(
    () =>
      (datos?.tablas ?? []).filter(
        (t) =>
          !q ||
          t.nombre.toLowerCase().includes(q) ||
          t.columnas.some((c) => c.nombre.toLowerCase().includes(q)),
      ),
    [datos, q],
  );

  function alternar(nombre, abierta) {
    setAbiertas((prev) => {
      const sig = new Set(prev);
      if (abierta) sig.add(nombre);
      else sig.delete(nombre);
      return sig;
    });
  }

  function irA(nombre) {
    setBusqueda("");
    alternar(nombre, true);
    requestAnimationFrame(() =>
      document
        .getElementById(`esq-${nombre}`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }

  function renderTabla(t) {
    const abierta = q ? true : abiertas.has(t.nombre);
    const coincideTabla = t.nombre.toLowerCase().includes(q);
    const cols =
      q && !coincideTabla
        ? t.columnas.filter((c) => c.nombre.toLowerCase().includes(q))
        : t.columnas;
    const salen = salientes[t.nombre] ?? [];
    const entran = entrantes[t.nombre] ?? [];

    return (
      <li key={t.nombre} id={`esq-${t.nombre}`} className="esq-tabla">
        <details
          open={abierta}
          onToggle={(e) => {
            if (!q) alternar(t.nombre, e.currentTarget.open);
          }}
        >
          <summary>
            <span className="esq-nombre">{t.nombre}</span>
            {t.tipo !== "tabla" && <Badge>vista</Badge>}
            <span className="esq-filas" title="Filas estimadas">
              {t.tipo === "tabla" ? numero(t.filas_estimadas) : ""}
            </span>
            <Boton
              chico
              clase="esq-ver"
              onClick={(e) => {
                e.preventDefault();
                onConsultar(`SELECT * FROM ${ident(t.nombre)} LIMIT 100`);
              }}
            >
              Ver
            </Boton>
          </summary>

          <ul className="esq-columnas">
            {cols.map((c) => {
              const fk = salen.find((r) => r.columna === c.nombre);
              return (
                <li key={c.nombre} className="esq-col">
                  <Boton
                    variante="enlace"
                    clase="esq-ident"
                    title="Insertar en la consulta"
                    onClick={() => onInsertar(ident(c.nombre))}
                  >
                    {c.nombre}
                  </Boton>
                  {c.pk && <Badge>PK</Badge>}
                  <span className="esq-tipo">
                    {c.tipo}
                    {c.acepta_nulos ? "" : " · no nulo"}
                  </span>
                  {fk && (
                    <Boton
                      variante="enlace"
                      clase={`esq-rel${fk.real ? "" : " deducida"}`}
                      title={
                        fk.real
                          ? "Clave foránea"
                          : "Unión deducida por el nombre de la columna: no hay clave foránea en la base"
                      }
                      onClick={() => irA(fk.ref_tabla)}
                    >
                      → {fk.ref_tabla}.{fk.ref_columna}
                    </Boton>
                  )}
                </li>
              );
            })}
          </ul>

          {entran.length > 0 && (
            <div className="esq-usada">
              <span className="esq-tipo">Usada por</span>
              {entran.map((r) => (
                <Boton
                  key={`${r.tabla}.${r.columna}`}
                  variante="enlace"
                  clase={`esq-rel${r.real ? "" : " deducida"}`}
                  onClick={() => irA(r.tabla)}
                >
                  {r.tabla}.{r.columna}
                </Boton>
              ))}
            </div>
          )}

          {t.tipo === "tabla" && (
            <div className="esq-tam">{tam(t.bytes)} en disco</div>
          )}
        </details>
      </li>
    );
  }

  return (
    <div className="admin-panel-cuerpo esq-cuerpo">
      <div className="esq-herramientas">
        <CampoTexto
          clase="esq-buscar"
          tipo="search"
          valor={busqueda}
          onCambio={setBusqueda}
          placeholder="Buscar tabla o columna…"
          aria-label="Buscar tabla o columna"
        />
        <Boton
          chico
          icono={<Icono nombre="actualizar" />}
          onClick={recargar}
          disabled={cargando}
          aria-label="Actualizar esquema"
          title="Actualizar"
        />
      </div>

      {error ? (
        <Mensaje tipo="error">{error}</Mensaje>
      ) : !datos ? (
        <Mensaje tipo="cargando" />
      ) : (
        <ul className="esq-lista">
          {GRUPOS.map(([clave, titulo]) => {
            const items = visibles.filter((t) => grupoDe(t) === clave);
            if (!items.length) return null;
            return (
              <li key={clave} className="esq-grupo">
                <h3 className="esq-grupo-tit">
                  {titulo} <span>{items.length}</span>
                </h3>
                <ul className="esq-sublista">{items.map(renderTabla)}</ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});
