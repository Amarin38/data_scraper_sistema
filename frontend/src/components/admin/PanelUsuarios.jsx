import { useState } from "react";
import { patch, post } from "../../api/client.js";
import { admin_usuarios_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import BadgeActivo from "../controles/BadgeActivo.jsx";
import Boton from "../controles/Boton.jsx";
import CampoClave from "../controles/CampoClave.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Desplegable from "../controles/Desplegable.jsx";
import Formulario from "../controles/Formulario.jsx";
import Icono from "../controles/Icono.jsx";
import Modal from "../controles/Modal.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { fecha } from "./formato.js";

const VACIO = { usuario: "", password: "", tipo: "User", cabecera: "" };
const USUARIO_VALIDO = /^[A-Za-z0-9_.-]+$/;
const pares = (valores) => valores.map((v) => [v, v]);

/** Alta de usuario en un modal (igual que el alta de los Maestros). */
function NuevoUsuario({ roles, cabeceras, rolConCabecera, onCrear, onCancelar }) {
  const [form, setForm] = useState(VACIO);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (campo) => (v) => setForm((f) => ({ ...f, [campo]: v }));

  async function enviar() {
    setGuardando(true);
    setError(null);
    try {
      await onCrear({
        ...form,
        cabecera: form.tipo === rolConCabecera ? form.cabecera : null,
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal titulo="Nuevo usuario" onCerrar={onCancelar} clase="modal-ancho">
      <Formulario onEnviar={enviar}>
        <div className="maestros-grilla">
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
          <CampoClave
            titulo="Clave *"
            valor={form.password}
            onCambio={poner("password")}
            requerido
            minLargo={8}
          />
          <Desplegable
            titulo="Rol"
            valor={form.tipo}
            onCambio={poner("tipo")}
            opciones={roles}
          />
          {form.tipo === rolConCabecera && (
            <Desplegable
              titulo="Cabecera *"
              clase="ancho"
              valor={form.cabecera}
              onCambio={poner("cabecera")}
              opciones={cabeceras}
              vacio="Elegir…"
              requerido
            />
          )}
        </div>
        {error && <p className="modal-error">{error}</p>}
        <div className="maestros-botones">
          <Boton onClick={onCancelar}>Cancelar</Boton>
          <Boton type="submit" variante="principal" disabled={guardando}>
            Crear
          </Boton>
        </div>
      </Formulario>
    </Modal>
  );
}

export default function PanelUsuarios() {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_usuarios_ep);
  const { datos: opciones, error: errorOpciones } = useAdminDatos(
    `${admin_usuarios_ep}/opciones`,
  );
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [claveDe, setClaveDe] = useState(null); // id del usuario al que se le cambia la clave
  const [claveNueva, setClaveNueva] = useState("");
  // id de la fila que se está pasando a Pañol: falta elegir la cabecera antes de guardar
  const [pasandoAPanol, setPasandoAPanol] = useState(null);

  const roles = pares(opciones?.roles ?? []);
  const cabeceras = pares(opciones?.cabeceras ?? []);
  const rolConCabecera = opciones?.rol_con_cabecera;

  async function ejecutar(promesa, mensaje) {
    try {
      await promesa;
      setAviso(mensaje);
      recargar();
      return true;
    } catch (e) {
      setAviso(e.message);
      return false;
    }
  }

  // el error (usuario repetido, etc.) lo muestra el modal y lo deja abierto
  async function crear(cuerpo) {
    await post(admin_usuarios_ep, cuerpo);
    setAviso(`Usuario ${cuerpo.usuario} creado`);
    setCreando(false);
    recargar();
  }

  const editar = (id, cuerpo, mensaje) =>
    ejecutar(patch(`${admin_usuarios_ep}/${id}`, cuerpo), mensaje);

  function cambiarRol(u, tipo) {
    // pasar a Pañol: se guarda recién cuando se elige la cabecera
    if (tipo === rolConCabecera && u.tipo !== rolConCabecera) {
      setPasandoAPanol(u.id);
      return;
    }
    setPasandoAPanol(null);
    editar(u.id, { tipo }, `Rol de ${u.usuario} cambiado`);
  }

  function cambiarCabecera(u, cabecera) {
    if (!cabecera) return;
    const pasando = pasandoAPanol === u.id;
    setPasandoAPanol(null);
    editar(
      u.id,
      pasando ? { tipo: rolConCabecera, cabecera } : { cabecera },
      `${u.usuario}: cabecera ${cabecera}`,
    );
  }

  async function cambiarClave(id) {
    if (await editar(id, { password: claveNueva }, "Clave cambiada y sesiones cerradas")) {
      setClaveDe(null);
      setClaveNueva("");
    }
  }

  return (
    <Tarjeta
      titulo="Usuarios"
      estado={aviso}
      error={error ?? errorOpciones}
      listo={!!datos && !!opciones}
      cargando={cargando}
      onActualizar={recargar}
      acciones={
        <Boton
          chico
          variante="principal"
          icono={<Icono nombre="mas" />}
          disabled={!datos || !opciones}
          onClick={() => setCreando(true)}
        >
          Crear usuario
        </Boton>
      }
    >
      {() => (
        <div className="admin-herr-col">
          <TablaSimple
            clave={(u) => u.id}
            filas={datos}
            columnas={[
              { titulo: "Usuario", render: (u) => u.usuario },
              {
                titulo: "Rol",
                render: (u) => (
                  <Desplegable
                    valor={pasandoAPanol === u.id ? rolConCabecera : u.tipo}
                    onCambio={(v) => cambiarRol(u, v)}
                    opciones={roles}
                    aria-label={`Rol de ${u.usuario}`}
                  />
                ),
              },
              {
                titulo: "Cabecera",
                render: (u) =>
                  u.tipo === rolConCabecera || pasandoAPanol === u.id ? (
                    <Desplegable
                      valor={pasandoAPanol === u.id ? "" : (u.cabecera ?? "")}
                      onCambio={(v) => cambiarCabecera(u, v)}
                      opciones={cabeceras}
                      vacio="Elegir…"
                      aria-label={`Cabecera de ${u.usuario}`}
                    />
                  ) : (
                    (u.cabecera ?? "—")
                  ),
              },
              {
                titulo: "Estado",
                render: (u) => <BadgeActivo activo={u.activo} />,
              },
              {
                titulo: "Último login",
                clase: "crece",
                render: (u) => fecha(u.ultimo_login),
              },
              {
                titulo: "",
                clase: "acciones",
                render: (u) =>
                  claveDe === u.id ? (
                    <Formulario className="admin-inline" onEnviar={() => cambiarClave(u.id)}>
                      <CampoClave
                        valor={claveNueva}
                        onCambio={setClaveNueva}
                        placeholder="Nueva clave"
                        requerido
                        minLargo={8}
                      />
                      <Boton chico type="submit" variante="principal">
                        Guardar
                      </Boton>
                      <Boton chico onClick={() => setClaveDe(null)}>
                        Cancelar
                      </Boton>
                    </Formulario>
                  ) : (
                    <span className="admin-inline">
                      <Boton
                        chico
                        variante={u.activo ? "peligro" : "normal"}
                        onClick={() =>
                          editar(
                            u.id,
                            { activo: !u.activo },
                            `${u.usuario} ${u.activo ? "desactivado" : "activado"}`,
                          )
                        }
                      >
                        {u.activo ? "Desactivar" : "Activar"}
                      </Boton>
                      <Boton chico onClick={() => setClaveDe(u.id)}>
                        Clave
                      </Boton>
                      <Boton
                        chico
                        onClick={() =>
                          editar(
                            u.id,
                            { cerrar_sesiones: true },
                            `Sesiones de ${u.usuario} cerradas`,
                          )
                        }
                      >
                        Cerrar sesiones
                      </Boton>
                    </span>
                  ),
              },
            ]}
          />

          {creando && (
            <NuevoUsuario
              roles={roles}
              cabeceras={cabeceras}
              rolConCabecera={rolConCabecera}
              onCrear={crear}
              onCancelar={() => setCreando(false)}
            />
          )}
        </div>
      )}
    </Tarjeta>
  );
}
