import { useEffect, useState } from "react";
import { post } from "../../../api/client.js";
import { admin_copia_ep } from "../../../constants.js";
import { useAdminDatos } from "../../../hooks/useAdminDatos.js";
import Boton from "../../controles/Boton.jsx";
import CampoTexto from "../../controles/CampoTexto.jsx";
import Formulario from "../../controles/Formulario.jsx";
import Modal from "../../controles/Modal.jsx";
import { fecha } from "../formato.js";

const BASE_TEST = "estadisticas_dota_test";

function situacion(d) {
  if (d.estado === "corriendo") return `En curso desde ${fecha(d.inicio)}: ${d.mensaje}`;
  if (d.pendiente) return "Pedido enviado, esperando al servidor…";
  if (d.estado === "ok") return `Última copia: ${fecha(d.fin)} · ${d.mensaje}`;
  if (d.estado === "error") return `La última copia falló ${fecha(d.fin)}: ${d.mensaje}`;
  return null;
}

/** Botón "Copiar a test" con su confirmación. Solo existe en producción: en test no se dibuja. */
export default function CopiaTest() {
  const { datos, recargar } = useAdminDatos(admin_copia_ep);
  const [abierto, setAbierto] = useState(false);
  const [confirmar, setConfirmar] = useState("");
  const [error, setError] = useState(null);

  // único "polling" del Admin: solo mientras la copia está en marcha
  const enMarcha = !!datos && (datos.pendiente || datos.estado === "corriendo");
  useEffect(() => {
    if (!enMarcha) return undefined;
    const id = setInterval(recargar, 10_000);
    return () => clearInterval(id);
  }, [enMarcha, recargar]);

  if (!datos?.disponible) return null;

  async function pedir() {
    setError(null);
    try {
      await post(admin_copia_ep, { confirmar });
      setConfirmar("");
      setAbierto(false);
      recargar();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <>
      <Boton chico title={situacion(datos)} onClick={() => setAbierto(true)}>
        {enMarcha ? "Copiando a test…" : "Copiar a test"}
      </Boton>
      {abierto && (
        <Modal
          titulo="Copiar producción a test"
          subtitulo={situacion(datos)}
          clase="modal-ancho"
          onCerrar={() => setAbierto(false)}
        >
          <Formulario className="modal-form" onEnviar={pedir}>
            <div className="admin-peligro">
              Reemplaza <strong>toda</strong> la base {BASE_TEST}: esquema completo y datos desde
              2025-01-01 en las tablas de movimientos. Se pierde lo que haya en test, y sus
              usuarios pasan a ser los de producción. No corre durante una carga de datos.
            </div>
            <CampoTexto
              titulo={`Escribí ${BASE_TEST} para confirmar`}
              valor={confirmar}
              onCambio={setConfirmar}
              autoComplete="off"
              validar={(v) => (v === BASE_TEST ? null : `Escribí ${BASE_TEST}`)}
              requerido
            />
            {error && <p className="modal-error">{error}</p>}
            <div className="maestros-botones">
              <Boton onClick={() => setAbierto(false)}>Cancelar</Boton>
              <Boton
                type="submit"
                variante="peligro"
                disabled={confirmar !== BASE_TEST || enMarcha}
              >
                Copiar ahora
              </Boton>
            </div>
          </Formulario>
        </Modal>
      )}
    </>
  );
}
