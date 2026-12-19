import { useState } from "react";
import { borrar, post } from "../../api/client.js";
import { admin_consultas_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Boton from "../controles/Boton.jsx";
import BotonBorrar from "../controles/BotonBorrar.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Formulario from "../controles/Formulario.jsx";
import Icono from "../controles/Icono.jsx";
import Mensaje from "../controles/Mensaje.jsx";

export default function PanelGuardadas({ obtenerSql, onCargar }) {
  const { datos, error, recargar } = useAdminDatos(admin_consultas_ep);
  const [nombre, setNombre] = useState("");
  const [version, setVersion] = useState(0); // remonta el formulario al guardar (limpia errores)
  const [fallo, setFallo] = useState(null);

  async function guardar() {
    setFallo(null);
    try {
      await post(admin_consultas_ep, { nombre, sql: obtenerSql() });
      setNombre("");
      setVersion((v) => v + 1);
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

  let cuerpo;
  if (error || fallo) cuerpo = <Mensaje tipo="error">{error ?? fallo}</Mensaje>;
  else if (!datos) cuerpo = <Mensaje tipo="cargando" />;
  else if (datos.length === 0) cuerpo = <Mensaje>No hay consultas guardadas</Mensaje>;
  else
    cuerpo = (
      <ul className="lat-lista">
        {datos.map((c) => (
          <li key={c.id} className="lat-item">
            <strong className="esq-nombre">{c.nombre}</strong>
            <pre className="lat-sql">{c.sql}</pre>
            <div className="lat-acciones">
              <Boton chico icono={<Icono nombre="cargar" />} onClick={() => onCargar(c.sql)}>
                Cargar
              </Boton>
              <BotonBorrar onConfirmar={() => quitar(c.id)} />
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="lat-panel">
      <Formulario key={version} className="lat-barra" onEnviar={guardar}>
        <CampoTexto
          clase="lat-nombre"
          valor={nombre}
          onCambio={setNombre}
          placeholder="Nombre para guardar la consulta actual"
          aria-label="Nombre de la consulta"
          requerido
          maxLargo={100}
        />
        <Boton chico type="submit" icono={<Icono nombre="guardar" />} disabled={!nombre.trim()}>
          Guardar
        </Boton>
      </Formulario>
      {cuerpo}
    </div>
  );
}
