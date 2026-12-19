import { useEffect, useState } from "react";
import { post } from "../../api/client.js";
import { admin_copia_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Boton from "../controles/Boton.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Formulario from "../controles/Formulario.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { fecha } from "./formato.js";

const BASE_TEST = "estadisticas_dota_test";

export default function PanelCopia() {
  const { datos, error, cargando, recargar } = useAdminDatos(admin_copia_ep);
  const [confirmar, setConfirmar] = useState("");
  const [aviso, setAviso] = useState(null);

  // único "polling" de la página: solo mientras la copia está en marcha
  const enMarcha = !!datos && (datos.pendiente || datos.estado === "corriendo");
  useEffect(() => {
    if (!enMarcha) return undefined;
    const id = setInterval(recargar, 10_000);
    return () => clearInterval(id);
  }, [enMarcha, recargar]);

  async function pedir() {
    try {
      await post(admin_copia_ep, { confirmar });
      setConfirmar("");
      setAviso(null);
      recargar();
    } catch (err) {
      setAviso(err.message);
    }
  }

  return (
    <Tarjeta
      titulo="Copiar producción a test"
      estado={aviso}
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() =>
        !datos.disponible ? (
          <Mensaje>Solo disponible en producción.</Mensaje>
        ) : (
          <div className="admin-herr-col una">
            <div>
              <div className="admin-peligro">
                Reemplaza <strong>toda</strong> la base {BASE_TEST} por una copia
                de producción (esquema completo y datos desde 2025-01-01 en las
                tablas de movimientos). Se pierde lo que haya en test, y los
                usuarios de test pasan a ser los de producción. No corre durante
                una carga de datos.
              </div>

              <Formulario className="admin-form" onEnviar={pedir}>
                <CampoTexto
                  titulo="Confirmación"
                  valor={confirmar}
                  onCambio={setConfirmar}
                  placeholder={`Escribí ${BASE_TEST} para confirmar`}
                  size={34}
                  autoComplete="off"
                  validar={(v) => (v === BASE_TEST ? null : `Escribí ${BASE_TEST}`)}
                  requerido
                />
                <Boton
                  type="submit"
                  variante="peligro"
                  disabled={confirmar !== BASE_TEST || enMarcha}
                >
                  Copiar ahora
                </Boton>
              </Formulario>

              {(datos.pendiente || datos.estado) && (
                <p className="admin-nota">
                  {datos.pendiente && !datos.estado
                    ? "Pedido enviado, esperando al servidor…"
                    : null}
                  {datos.estado === "corriendo" &&
                    `En curso desde ${fecha(datos.inicio)}: ${datos.mensaje}`}
                  {datos.estado === "ok" &&
                    `Terminó ${fecha(datos.fin)} · ${datos.mensaje}`}
                  {datos.estado === "error" &&
                    `Falló ${fecha(datos.fin)}: ${datos.mensaje}`}
                </p>
              )}
            </div>
          </div>
        )
      }
    </Tarjeta>
  );
}
