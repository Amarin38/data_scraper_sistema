import { useState } from "react";
import Boton from "../controles/Boton.jsx";
import CampoClave from "../controles/CampoClave.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Casilla from "../controles/Casilla.jsx";
import Desplegable from "../controles/Desplegable.jsx";
import Formulario from "../controles/Formulario.jsx";
import Modal from "../controles/Modal.jsx";

const NUEVO = { usuario: "", tipo: "User", cabecera: "", activo: true };
const USUARIO_VALIDO = /^[A-Za-z0-9_.-]+$/;
const pares = (valores) => valores.map((v) => [v, v]);

/**
 * Alta (sin `usuario`) y edición de un usuario en un modal.
 * onGuardar(cuerpo): en la edición trae solo lo que cambió. Si falla, el error queda en el modal.
 */
export default function EditorUsuario({ usuario, opciones, onGuardar, onCerrarSesiones, onCancelar }) {
  const inicial = usuario ? { ...usuario, cabecera: usuario.cabecera ?? "" } : NUEVO;
  const [form, setForm] = useState({ ...inicial, password: "" });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (campo) => (v) => setForm((f) => ({ ...f, [campo]: v }));
  const llevaCabecera = form.tipo === opciones.rol_con_cabecera;

  async function hacer(accion) {
    setGuardando(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      setError(e.message);
      setGuardando(false);
    }
  }

  function enviar() {
    const cabecera = llevaCabecera ? form.cabecera : null;
    const { tipo, activo, password } = form;
    if (!usuario)
      return hacer(() => onGuardar({ usuario: form.usuario, password, tipo, cabecera }));

    const cambios = {};
    if (tipo !== inicial.tipo) cambios.tipo = tipo;
    if (llevaCabecera && (cambios.tipo || cabecera !== inicial.cabecera)) cambios.cabecera = cabecera;
    if (activo !== inicial.activo) cambios.activo = activo;
    if (password) cambios.password = password;
    return Object.keys(cambios).length ? hacer(() => onGuardar(cambios)) : onCancelar();
  }

  return (
    <Modal
      titulo={usuario ? usuario.usuario : "Nuevo usuario"}
      subtitulo={usuario?.yo ? "Es tu usuario: no podés cambiarte el rol ni desactivarte" : null}
      onCerrar={onCancelar}
      clase="modal-ancho"
    >
      <Formulario onEnviar={enviar}>
        <div className="maestros-grilla">
          {!usuario && (
            <CampoTexto
              titulo="Usuario *"
              clase="ancho"
              valor={form.usuario}
              onCambio={poner("usuario")}
              requerido
              minLargo={3}
              maxLargo={50}
              validar={(v) =>
                USUARIO_VALIDO.test(v) ? null : "Solo letras, números, punto, guion y _"
              }
              autoComplete="off"
            />
          )}
          <Desplegable
            titulo="Rol"
            valor={form.tipo}
            onCambio={poner("tipo")}
            opciones={pares(opciones.roles)}
            disabled={usuario?.yo}
          />
          {llevaCabecera && (
            <Desplegable
              titulo="Cabecera *"
              valor={form.cabecera}
              onCambio={poner("cabecera")}
              opciones={pares(opciones.cabeceras)}
              vacio="Elegir…"
              requerido
            />
          )}
          <CampoClave
            titulo={usuario ? "Clave nueva" : "Clave *"}
            valor={form.password}
            onCambio={poner("password")}
            requerido={!usuario}
            minLargo={8}
            placeholder={usuario ? "Vacía: no se cambia" : undefined}
            autoComplete="new-password"
          />
          {usuario && (
            <Casilla
              etiqueta="Activo (puede entrar)"
              marcado={form.activo}
              onCambio={poner("activo")}
              disabled={usuario.yo}
            />
          )}
        </div>
        {error && <p className="modal-error">{error}</p>}
        <div className="maestros-botones">
          {usuario && (
            <Boton
              clase="a-la-izquierda"
              disabled={guardando}
              title="Tiene que volver a entrar en todos sus dispositivos"
              onClick={() => hacer(onCerrarSesiones)}
            >
              Cerrar sesiones
            </Boton>
          )}
          <Boton onClick={onCancelar}>Cancelar</Boton>
          <Boton type="submit" variante="principal" disabled={guardando}>
            {usuario ? "Guardar" : "Crear"}
          </Boton>
        </div>
      </Formulario>
    </Modal>
  );
}
