import { useState } from "react";
import Boton from "../controles/Boton.jsx";
import CampoClave from "../controles/CampoClave.jsx";
import CampoNumero from "../controles/CampoNumero.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Casilla from "../controles/Casilla.jsx";
import Desplegable from "../controles/Desplegable.jsx";
import Formulario from "../controles/Formulario.jsx";
import Modal from "../controles/Modal.jsx";
import { MASCARAS } from "../controles/validacion.js";

// campos: [{ campo, etiqueta, tipo: "texto" | "numero" | "si_no" | "opciones" | "clave",
//            requerido, largo (caracteres o dígitos), min, max (valor), formato, validar(v, valores),
//            ancho, tipoInput, inputMode, mascara, defecto, opciones: [[valor, texto]], numerico }]
const aTexto = (v) => (v == null ? "" : String(v));

function normalizar(c, v) {
  if (c.tipo === "si_no") return !!v;
  const t = String(v ?? "").trim();
  if (t === "") return null; // vacío = sin dato en la base
  return c.tipo === "numero" || c.numerico ? Number(t) : t;
}

function valorInicial(c, inicial) {
  if (c.tipo === "si_no") return inicial ? !!inicial[c.campo] : !!c.defecto;
  const texto = aTexto(inicial ? inicial[c.campo] : c.defecto);
  // lo guardado se muestra ya con la máscara (ej. teléfonos viejos sin formato)
  const darForma = typeof c.mascara === "function" ? c.mascara : MASCARAS[c.mascara];
  return texto && darForma ? darForma(texto) : texto;
}

/** Alta y edición de un registro en un modal. Valida antes de enviar; al editar manda solo lo que cambió. */
export default function EditorMaestro({ titulo, campos, inicial, onGuardar, onCancelar }) {
  const nuevo = !inicial;
  const [valores, setValores] = useState(() =>
    Object.fromEntries(campos.map((c) => [c.campo, valorInicial(c, inicial)])),
  );
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo, valor) => setValores((v) => ({ ...v, [campo]: valor }));

  async function enviar() {
    const cuerpo = {};
    for (const c of campos) {
      const valor = normalizar(c, valores[c.campo]);
      if (nuevo || valor !== normalizar(c, inicial[c.campo])) cuerpo[c.campo] = valor;
    }
    if (!nuevo && Object.keys(cuerpo).length === 0) {
      onCancelar();
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await onGuardar(cuerpo);
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function control(c) {
    const comun = {
      titulo: `${c.etiqueta}${c.requerido ? " *" : ""}`,
      clase: c.ancho ? "ancho" : undefined,
      valor: valores[c.campo],
      onCambio: (v) => cambiar(c.campo, v),
      requerido: c.requerido,
      validar: c.validar ? (v) => c.validar(v, valores) : undefined,
    };

    if (c.tipo === "si_no")
      return (
        <Casilla
          key={c.campo}
          etiqueta={c.etiqueta}
          marcado={valores[c.campo]}
          onCambio={comun.onCambio}
        />
      );
    if (c.tipo === "opciones")
      return (
        <Desplegable
          key={c.campo}
          {...comun}
          opciones={c.opciones}
          vacio={c.requerido ? "Elegir…" : "—"}
        />
      );
    if (c.tipo === "numero")
      return (
        <CampoNumero
          key={c.campo}
          {...comun}
          maxDigitos={c.largo ?? 9}
          min={c.min}
          max={c.max}
        />
      );
    if (c.tipo === "clave")
      return <CampoClave key={c.campo} {...comun} maxLargo={c.largo} />;
    return (
      <CampoTexto
        key={c.campo}
        {...comun}
        tipo={c.tipoInput ?? "text"}
        maxLargo={c.largo}
        formato={c.formato}
        mascara={c.mascara}
        inputMode={c.inputMode}
      />
    );
  }

  return (
    <Modal titulo={titulo} onCerrar={onCancelar} clase="modal-ancho">
      <Formulario onEnviar={enviar}>
        <div className="maestros-grilla">{campos.map(control)}</div>
        {error && <p className="modal-error">{error}</p>}
        <div className="maestros-botones">
          <Boton onClick={onCancelar}>Cancelar</Boton>
          <Boton type="submit" variante="principal" disabled={guardando}>
            {nuevo ? "Crear" : "Guardar"}
          </Boton>
        </div>
      </Formulario>
    </Modal>
  );
}
