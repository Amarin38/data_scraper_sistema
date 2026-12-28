import { useRef, useState } from "react";
import { subir } from "../../api/client.js";
import { admin_imagenes_ep } from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Boton from "../controles/Boton.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Formulario from "../controles/Formulario.jsx";
import Icono from "../controles/Icono.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import { numero } from "./formato.js";

export default function PanelImagenes() {
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState("");
  const params = { limite: 60, q: busca };
  const { datos, error, cargando, recargar } = useAdminDatos(
    `${admin_imagenes_ep}/faltantes`,
    params,
  );
  const [aviso, setAviso] = useState(null);
  const [subiendo, setSubiendo] = useState(null);
  const entrada = useRef(null);
  const objetivo = useRef(null); // repuesto al que se le sube la imagen

  function elegir(repuesto) {
    objetivo.current = repuesto;
    entrada.current?.click();
  }

  async function alElegir(e) {
    const archivo = e.target.files[0];
    e.target.value = "";
    const repuesto = objetivo.current;
    if (!archivo || !repuesto) return;
    setSubiendo(repuesto.id);
    try {
      const r = await subir(`${admin_imagenes_ep}/${repuesto.id}`, archivo);
      setAviso(`Imagen ${r.orden} de ${repuesto.codigo} subida`);
      recargar();
    } catch (err) {
      setAviso(err.message);
    } finally {
      setSubiendo(null);
    }
  }

  return (
    <Tarjeta
      marco
      titulo="Imágenes de repuestos"
      estado={
        aviso ??
        (datos
          ? `${numero(datos.con_imagen)} de ${numero(datos.total)} repuestos con imagen`
          : "")
      }
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
    >
      {() => (
        <div className="admin-herr-col">
          <Formulario className="admin-form" onEnviar={() => setBusca(q.trim())}>
            <CampoTexto
              titulo="Buscar"
              tipo="search"
              valor={q}
              onCambio={setQ}
              placeholder="Código o descripción"
            />
            <Boton type="submit" icono={<Icono nombre="buscar" />}>
              Buscar
            </Boton>
            <span className="admin-nota">
              Ordenados por consumo de los últimos 12 meses · se convierten a
              WebP de 1600 px
            </span>
          </Formulario>
          {/* selector de archivos del sistema: oculto, lo abre "Subir imagen" */}
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            hidden
            onChange={alElegir}
          />
          <TablaSimple
            clave={(f) => f.id}
            vacio="No hay repuestos sin imagen"
            filas={datos.faltantes}
            columnas={[
              { titulo: "Código", render: (f) => f.codigo },
              {
                titulo: "Descripción",
                clase: "crece",
                render: (f) => f.descripcion ?? "—",
              },
              {
                titulo: "Consumo 12 m",
                render: (f) => numero(f.consumo_12m),
                clase: "num",
              },
              {
                titulo: "",
                clase: "acciones",
                render: (f) => (
                  <Boton
                    chico
                    icono={<Icono nombre="subir" />}
                    onClick={() => elegir(f)}
                    disabled={subiendo !== null}
                  >
                    {subiendo === f.id ? "Subiendo…" : "Subir imagen"}
                  </Boton>
                ),
              },
            ]}
          />
        </div>
      )}
    </Tarjeta>
  );
}
