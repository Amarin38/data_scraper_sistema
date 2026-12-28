import { useCallback, useEffect, useRef, useState } from "react";
import Boton from "./Boton.jsx";
import CampoTexto from "./CampoTexto.jsx";
import ListaOpciones from "./ListaOpciones.jsx";
import Popover from "./Popover.jsx";

const TOPE = 1000; // el mismo de la API
const NADA = [];

/**
 * Único buscador con lista de la app.
 * `buscar(texto, signal)` → promesa con la lista (estable, definida fuera del componente).
 * Uno solo: `onElegir(item)`. Varios: `seleccion` (Set de claves) + `onAlternar(item, marcado)`.
 * `boton={{ texto, icono, titulo }}`: se abre desde un botón; sin `boton`, desde el campo.
 * `inicial`: lo que se lista antes de escribir. `aviso`: nota al pie de la lista.
 */
export default function Buscador({
  buscar,
  texto,
  clave = texto,
  onElegir,
  seleccion,
  onAlternar,
  inicial = NADA,
  boton,
  placeholder = "Código o descripción",
  etiqueta,
  aviso,
  minimo = 2,
  disabled = false,
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState({ q: "", items: NADA, fallo: false });
  const ancla = useRef(null);
  const consulta = q.trim();
  const buscando = consulta.length >= minimo;
  const alDia = res.q === consulta;
  const items = buscando ? res.items : inicial;

  useEffect(() => {
    if (!abierto || consulta.length < minimo) return;
    const ctl = new AbortController();
    let vivo = true;
    const t = setTimeout(() => {
      buscar(consulta, ctl.signal)
        .then((lista) => vivo && setRes({ q: consulta, items: lista, fallo: false }))
        .catch(() => vivo && setRes({ q: consulta, items: NADA, fallo: true }));
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
      ctl.abort();
    };
  }, [abierto, consulta, minimo, buscar]);

  const cerrar = useCallback(() => {
    setAbierto(false);
    setQ("");
  }, []);

  function elegir(item) {
    onElegir(item);
    cerrar();
  }

  function teclas(e) {
    const opciones = [
      ...document.querySelectorAll(".lista-pop li input, .lista-pop li button"),
    ];
    const i = opciones.indexOf(e.target);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setAbierto(true);
      const paso = e.key === "ArrowDown" ? 1 : -1;
      opciones[Math.max(0, Math.min(i + paso, opciones.length - 1))]?.focus();
    } else if (e.key === "Enter" && i < 0 && e.target.tagName === "INPUT") {
      e.preventDefault(); // no envía el formulario
      if (!abierto || !buscando || !alDia || !items.length) return;
      if (onAlternar) onAlternar(items[0], Boolean(seleccion?.has(clave(items[0]))));
      else elegir(items[0]);
    } else if (e.key === "Tab" && !boton) {
      cerrar();
    }
  }

  const vacio = !buscando
    ? "Escribí para buscar"
    : !alDia
      ? "Buscando…"
      : res.fallo
        ? "No se pudo buscar"
        : "Sin resultados";

  const campo = {
    placeholder: q ? "" : placeholder,
    "aria-label": etiqueta ?? placeholder,
    autoComplete: "off",
    disabled,
    onKeyDown: teclas,
  };

  return (
    <>
      {boton ? (
        <Boton
          ref={ancla}
          chico
          activo={abierto}
          icono={boton.icono}
          onClick={abierto ? cerrar : () => setAbierto(true)}
          aria-expanded={abierto}
          aria-label={boton.titulo}
          title={boton.titulo}
        >
          {boton.texto}
        </Boton>
      ) : (
        <input
          ref={ancla}
          className="control"
          type="search"
          value={q}
          onClick={() => setAbierto(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setAbierto(true);
          }}
          {...campo}
        />
      )}
      {abierto && (
        <Popover
          ancla={ancla}
          alinear={boton ? "fin" : "inicio"}
          onCerrar={cerrar}
          onTecla={teclas}
        >
          {boton && (
            <CampoTexto
              tipo="search"
              autoFocus
              valor={q}
              onCambio={setQ}
              {...campo}
              onKeyDown={undefined}
            />
          )}
          <ListaOpciones
            items={items}
            texto={texto}
            clave={clave}
            seleccion={seleccion}
            onAlternar={onAlternar}
            onElegir={elegir}
            vacio={vacio}
          />
          {buscando && items.length >= TOPE && (
            <p className="lista-aviso">Primeros {TOPE}: escribí más para acotar</p>
          )}
          {aviso && <p className="lista-aviso">{aviso}</p>}
        </Popover>
      )}
    </>
  );
}
