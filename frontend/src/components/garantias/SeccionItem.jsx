import BadgeResultado from "./BadgeResultado.jsx";
import Bloque from "./Bloque.jsx";
import Datos from "../controles/Datos.jsx";
import Plegable from "../controles/Plegable.jsx";
import { codigoRepuesto, estadoMailItem, periodoColocado } from "./formato.js";
import IconoMail from "./IconoMail.jsx";
import LineaTiempo from "./LineaTiempo.jsx";
import PildoraItem from "./PildoraItem.jsx";
import TextoLargo from "./TextoLargo.jsx";

/**
 * Un repuesto.
 * completo (revisor): pañol | recorrido  /  resolución | información.
 * pañol: lo que mandó (con la fecha de colocación) | resolución (resultado y motivo).
 * abierto: cómo arranca (se repliega tocando la cabecera).
 */
export default function SeccionItem({ item, completo = true, abierto = false, children }) {
  const mail = estadoMailItem(item.Resolucion);
  return (
    <section className="gar-seccion">
      <Plegable
        abierto={abierto}
        cabecera={
          <>
            <PildoraItem item={item} />
            <span className="gar-codigo">{codigoRepuesto(item.Repuesto)}</span>
            <span className="gar-desc">{item.Repuesto.Descripcion}</span>
            <BadgeResultado idCodigo={item.Resolucion.IDCodigo} />
            {completo && <IconoMail estado={mail.estado} titulo={mail.titulo} />}
          </>
        }
      >
      <div className={`gar-item-cuerpo${completo ? "" : " gar-item-simple"}`}>
        <Bloque titulo="Cargado por el pañol" clase="gar-area-panol">
          <div className="gar-bloque-cuerpo">
            <Datos
              chico
              items={[
                ["Cantidad", item.Cantidad],
                ["Interno", item.Interno],
                ["Línea", item.Linea],
                // sin recorrido, la fecha de colocación va acá
                !completo && ["Colocado", periodoColocado(item)],
              ].filter(Boolean)}
            />
            <TextoLargo titulo="Falla" texto={item.Detalle} ficha />
          </div>
        </Bloque>
        {completo && (
          <Bloque titulo="Recorrido" clase="gar-area-recorrido">
            <LineaTiempo item={item} />
          </Bloque>
        )}
        {children}
      </div>
      </Plegable>
    </section>
  );
}
