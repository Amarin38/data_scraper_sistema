import { useState } from "react";
import { borrar, post } from "../../api/client.js";
import { admin_consultas_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";

export default function PanelGuardadas({ obtenerSql, onCargar }) {
  const { datos, error, recargar } = useAdminDatos(admin_consultas_ep);
  const [nombre, setNombre] = useState("");
  const [fallo, setFallo] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    setFallo(null);
    try {
      await post(admin_consultas_ep, { nombre, sql: obtenerSql() });
      setNombre("");
      recargar();
    } catch (err) {
      setFallo(err.message);
    }
  }

  async function quitar(id) {
    setFallo(null);
    try {
      await borrar(`${admin_consultas_ep}/${id}`);
      recargar();
    } catch (err) {
      setFallo(err.message);
    }
  }

  return (
    <div className="lat-panel">
      <form className="lat-barra" onSubmit={guardar}>
        <input
          className="admin-buscar"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Nombre para guardar la consulta actual"
          maxLength={100}
          required
        />
        <button type="submit" disabled={!nombre.trim()}>
          Guardar
        </button>
      </form>
      {error || fallo ? (
        <p className="admin-error">{error ?? fallo}</p>
      ) : !datos ? (
        <p className="admin-vacio">Cargando…</p>
      ) : datos.length === 0 ? (
        <p className="admin-vacio">No hay consultas guardadas</p>
      ) : (
        <ul className="lat-lista">
          {datos.map((c) => (
            <li key={c.id} className="lat-item">
              <strong className="esq-nombre">{c.nombre}</strong>
              <pre className="lat-sql">{c.sql}</pre>
              <div className="lat-acciones">
                <button type="button" onClick={() => onCargar(c.sql)}>
                  Cargar
                </button>
                <button type="button" onClick={() => quitar(c.id)}>
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
