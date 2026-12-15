import { useState } from "react";
import { patch, post } from "../../api/client.js";
import { admin_usuarios_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import { fecha } from "./formato.js";
import Tarjeta from "./Tarjeta.jsx";
import TablaSimple from "./TablaSimple.jsx";

const ROLES = ["Owner", "Admin", "User"];
const VACIO = { usuario: "", password: "", tipo: "User" };

export default function PanelUsuarios() {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_usuarios_ep);
  const [form, setForm] = useState(VACIO);
  const [aviso, setAviso] = useState(null);
  const [claveDe, setClaveDe] = useState(null); // id del usuario al que se le cambia la clave
  const [claveNueva, setClaveNueva] = useState("");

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

  async function crear(e) {
    e.preventDefault();
    if (
      await ejecutar(
        post(admin_usuarios_ep, form),
        `Usuario ${form.usuario} creado`,
      )
    ) {
      setForm(VACIO);
    }
  }

  const editar = (id, cuerpo, mensaje) =>
    ejecutar(patch(`${admin_usuarios_ep}/${id}`, cuerpo), mensaje);

  async function cambiarClave(e, id) {
    e.preventDefault();
    if (
      await editar(
        id,
        { password: claveNueva },
        "Clave cambiada y sesiones cerradas",
      )
    ) {
      setClaveDe(null);
      setClaveNueva("");
    }
  }

  return (
    <Tarjeta
      titulo="Usuarios"
      estado={aviso}
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() => (
        <div className="admin-herr-col">
          <form className="admin-form" onSubmit={crear}>
            <input
              value={form.usuario}
              onChange={(e) => setForm({ ...form, usuario: e.target.value })}
              placeholder="usuario"
              minLength={3}
              maxLength={50}
              pattern="[A-Za-z0-9_.\-]+"
              autoComplete="off"
              required
            />
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="clave (mín. 8)"
              minLength={8}
              autoComplete="new-password"
              required
            />
            <select
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button type="submit">Crear usuario</button>
          </form>

          <TablaSimple
            clave={(u) => u.id}
            filas={datos}
            columnas={[
              { titulo: "Usuario", render: (u) => u.usuario },
              {
                titulo: "Rol",
                render: (u) => (
                  <select
                    value={u.tipo}
                    onChange={(e) =>
                      editar(
                        u.id,
                        { tipo: e.target.value },
                        `Rol de ${u.usuario} cambiado`,
                      )
                    }
                  >
                    {ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                ),
              },
              {
                titulo: "Estado",
                render: (u) =>
                  u.activo ? (
                    <span className="badge ok">Activo</span>
                  ) : (
                    <span className="badge neutro">Inactivo</span>
                  ),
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
                    <form
                      className="admin-inline"
                      onSubmit={(e) => cambiarClave(e, u.id)}
                    >
                      <input
                        type="password"
                        value={claveNueva}
                        onChange={(e) => setClaveNueva(e.target.value)}
                        placeholder="nueva clave"
                        minLength={8}
                        autoComplete="new-password"
                        required
                      />
                      <button type="submit">Guardar</button>
                      <button type="button" onClick={() => setClaveDe(null)}>
                        Cancelar
                      </button>
                    </form>
                  ) : (
                    <span className="admin-inline">
                      <button
                        type="button"
                        onClick={() =>
                          editar(
                            u.id,
                            { activo: !u.activo },
                            `${u.usuario} ${u.activo ? "desactivado" : "activado"}`,
                          )
                        }
                      >
                        {u.activo ? "Desactivar" : "Activar"}
                      </button>
                      <button type="button" onClick={() => setClaveDe(u.id)}>
                        Clave
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          editar(
                            u.id,
                            { cerrar_sesiones: true },
                            `Sesiones de ${u.usuario} cerradas`,
                          )
                        }
                      >
                        Cerrar sesiones
                      </button>
                    </span>
                  ),
              },
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
