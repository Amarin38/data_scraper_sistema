import {
  admin_calidad_ep,
  admin_cargas_ep,
  admin_salud_ep,
  admin_servidor_ep,
} from "../../constants.js";
import { useAdminDatos } from "../../hooks/useAdminDatos.js";
import Datos from "../controles/Datos.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import BloqueCalidad from "./estado/BloqueCalidad.jsx";
import BloqueCargas from "./estado/BloqueCargas.jsx";
import BloqueConexiones from "./estado/BloqueConexiones.jsx";
import BloqueEspacio from "./estado/BloqueEspacio.jsx";
import BloqueServidor from "./estado/BloqueServidor.jsx";
import { resumir } from "./estado/resumen.js";

// en test no hay datos del servidor: el bloque no se dibuja y Cargas ocupa su lugar
const conServidor = (f) => !!f.servidor.datos?.disponible;

// bloques del detalle. "alto" ocupa las dos filas de la grilla; "si" decide si se muestra.
const BLOQUES = [
  { id: "calidad", Bloque: BloqueCalidad },
  { id: "cargas", Bloque: BloqueCargas, alto: (f) => !conServidor(f) },
  { id: "espacio", Bloque: BloqueEspacio, alto: () => true },
  { id: "conexiones", Bloque: BloqueConexiones },
  { id: "servidor", Bloque: BloqueServidor, si: conServidor },
];

/** ¿Está todo bien? Arriba el resumen; abajo, el detalle de cada cosa. */
export default function PanelEstado({ onVer }) {
  const salud = useAdminDatos(admin_salud_ep);
  const cargas = useAdminDatos(admin_cargas_ep);
  const calidad = useAdminDatos(admin_calidad_ep);
  const servidor = useAdminDatos(admin_servidor_ep);
  const fuentes = { salud, cargas, calidad, servidor };
  const todas = Object.values(fuentes);

  return (
    <Tarjeta
      marco
      titulo="Estado del sistema"
      cargando={todas.some((f) => f.cargando)}
      onActualizar={() => {
        for (const f of todas) f.recargar();
      }}
    >
      <div className="admin-herr-col">
        <Datos resumen items={resumir(fuentes)} />
        <div className="admin-bloques">
          {BLOQUES.filter(({ si }) => !si || si(fuentes)).map(({ id, Bloque, alto }) => {
            const esAlto = !!alto?.(fuentes);
            return (
              <div key={id} className={`admin-bloque${esAlto ? " alto" : ""}`}>
                <Bloque fuentes={fuentes} alto={esAlto} onVer={onVer} />
              </div>
            );
          })}
        </div>
      </div>
    </Tarjeta>
  );
}
