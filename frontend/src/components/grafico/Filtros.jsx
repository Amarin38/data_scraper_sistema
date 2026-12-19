import { useEffect, useMemo, useState } from "react";
import CampoDecimal from "../controles/CampoDecimal.jsx";
import CampoFecha from "../controles/CampoFecha.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Casilla from "../controles/Casilla.jsx";
import Desplegable from "../controles/Desplegable.jsx";

function errorNumero(f, valores) {
  if (f.tipo !== "numero") return null;
  const v = valores[f.campo];
  if (v === "") return null; // vacío: se repone al salir del campo
  const n = Number(v);
  if (n < 0) return "No negativo";
  if (f.max != null && n > f.max) return `Hasta ${f.max}`;
  if (f.menorOIgualQue) {
    const otro = valores[f.menorOIgualQue];
    if (otro !== "" && n > Number(otro)) return "Mayor que máx.";
  }
  if (f.mayorOIgualQue) {
    const otro = valores[f.mayorOIgualQue];
    if (otro !== "" && n < Number(otro)) return "Menor que mín.";
  }
  return null;
}

export default function Filtros({ config = [], onCambio }) {
  const [valores, setValores] = useState(() =>
    Object.fromEntries(
      config.map((f) => [
        f.campo,
        f.porDefecto ? f.porDefecto() : f.tipo === "check" ? false : "",
      ]),
    ),
  );

  const [opciones, setOpciones] = useState({});
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    config
      .filter((f) => f.tipo === "select")
      .forEach((f) =>
        f
          .opciones()
          .then((o) => setOpciones((p) => ({ ...p, [f.campo]: o })))
          .catch(console.error),
      );
  }, [config]);

  const limpio = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(valores).map(([k, v]) => [k, v === false ? "" : v]),
      ),
    [valores],
  );

  const hayError = config.some((f) => errorNumero(f, valores));

  useEffect(() => {
    if (!hayError) onCambio(limpio);
  }, [limpio, hayError, onCambio]);

  const poner = (campo, valor) => setValores((v) => ({ ...v, [campo]: valor }));

  // cantidad de filtros que difieren de su valor por defecto
  const activos = config.filter((f) => {
    const def = f.porDefecto ? f.porDefecto() : f.tipo === "check" ? false : "";
    return String(valores[f.campo] ?? "") !== String(def ?? "");
  }).length;

  // agrupa por `grupo` y, dentro de cada grupo, apila los "check" consecutivos
  const grupos = useMemo(() => {
    const out = [];
    for (const f of config) {
      const clave = f.grupo ?? "";
      let g = out.find((x) => x.clave === clave);
      if (!g) out.push((g = { clave, items: [] }));
      const ult = g.items[g.items.length - 1];
      if (f.tipo !== "check") g.items.push(f);
      else if (ult?.tipo === "checks") ult.lista.push(f);
      else g.items.push({ tipo: "checks", campo: f.campo, lista: [f] });
    }
    return out;
  }, [config]);

  return (
    <div className={`filtros${abierto ? " abierto" : ""}`}>
      {/* botón para desplegar los filtros: solo se ve en el celular */}
      <button
        type="button"
        className="filtros-toggle"
        onClick={() => setAbierto((a) => !a)}
        aria-expanded={abierto}
      >
        <span>Filtros{activos > 0 && ` (${activos})`}</span>
        <i className="flecha" aria-hidden="true" />
      </button>

      {grupos.map((g) => (
        <div
          key={g.clave}
          className={`filtros-grupo${g.clave ? " filtros-grupo-der" : ""}`}
        >
          {g.items.map((f) => {
            if (f.tipo === "opciones")
              return (
                <Desplegable
                  key={f.campo}
                  titulo={f.etiqueta}
                  valor={valores[f.campo]}
                  onCambio={(v) => poner(f.campo, v)}
                  opciones={f.lista}
                />
              );
            if (f.tipo === "select")
              return (
                <Desplegable
                  key={f.campo}
                  titulo={f.etiqueta}
                  valor={valores[f.campo]}
                  onCambio={(v) => poner(f.campo, v)}
                  opciones={(opciones[f.campo] ?? []).map((o) => [o, o])}
                  vacio={f.placeholder ?? "Todos"}
                />
              );
            if (f.tipo === "fecha")
              return (
                <CampoFecha
                  key={f.campo}
                  titulo={f.etiqueta}
                  valor={valores[f.campo]}
                  min={(f.mayorOIgualQue && valores[f.mayorOIgualQue]) || f.desde}
                  max={(f.menorOIgualQue && valores[f.menorOIgualQue]) || undefined}
                  alinear="derecha"
                  onCommit={(v) => poner(f.campo, v)}
                />
              );
            if (f.tipo === "checks")
              return (
                <div key={f.campo} className="checks-filtro">
                  {f.lista.map((c) => (
                    <Casilla
                      key={c.campo}
                      etiqueta={c.etiqueta}
                      marcado={valores[c.campo]}
                      onCambio={(v) => poner(c.campo, v)}
                    />
                  ))}
                </div>
              );
            if (f.tipo === "numero")
              return (
                <CampoDecimal
                  key={f.campo}
                  titulo={f.etiqueta}
                  clase="filtro-num"
                  valor={valores[f.campo]}
                  onCambio={(v) => poner(f.campo, v)}
                  max={f.max}
                  paso={0.5}
                  error={errorNumero(f, valores)}
                  onBlur={() => {
                    if (valores[f.campo] === "" && f.porDefecto)
                      poner(f.campo, f.porDefecto());
                  }}
                />
              );
            return (
              <CampoTexto
                key={f.campo}
                titulo={f.etiqueta}
                clase={f.clase}
                valor={valores[f.campo]}
                onCambio={(v) => poner(f.campo, v)}
                placeholder={f.placeholder}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
