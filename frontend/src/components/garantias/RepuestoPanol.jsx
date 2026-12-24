import Badge from "../controles/Badge.jsx";
import Plegable from "../controles/Plegable.jsx";
import { codigoRepuesto, periodoColocado, iconoDe, veredicto } from "./formato.js";
import IconoResolucion from "./IconoResolucion.jsx";
import PildoraItem from "./PildoraItem.jsx";
import TextoLargo from "./TextoLargo.jsx";
import { useCodigos } from "./useCodigos.js";

/** Vista del pañol: lo que mandó (secundario) y la respuesta (protagonista). */
export default function RepuestoPanol({ item, abierto = false }) {
  const { porId } = useCodigos();
  const r = item.Resolucion;
  const c = porId.get(r.IDCodigo);
  const v = veredicto(c);
  const datos = [
    ["Cantidad", item.Cantidad],
    ["Interno", item.Interno],
    ["Línea", item.Linea],
    ["Colocado", periodoColocado(item)],
  ].filter(
    ([, valor]) => valor !== null && valor !== undefined && valor !== "",
  );

  return (
    <section className="gar-seccion">
      <Plegable
        abierto={abierto}
        cabecera={
          <>
            <PildoraItem item={item} />
            <span className="gar-codigo">{codigoRepuesto(item.Repuesto)}</span>
            <span className="gar-desc">{item.Repuesto.Descripcion}</span>
            <Badge
              tono={`gar-${c?.Tono ?? "gris"}`}
              icono={<IconoResolucion icono={iconoDe(c)} />}
            >
              {v.titulo}
            </Badge>
          </>
        }
      >
      <div className="gar-panol">
      <div className="gar-panol-repuesto">
        <p className="gar-panol-linea">
          {datos.map(([titulo, valor], k) => (
            <span key={titulo}>
              {k > 0 && " · "}
              {titulo} <b>{valor}</b>
            </span>
          ))}
        </p>
        <TextoLargo titulo="Falla informada" texto={item.Detalle} />
      </div>

      <div className={`gar-veredicto gar-${c?.Tono ?? "gris"}`}>
        <IconoResolucion icono={iconoDe(c)} clase="gar-veredicto-icono" />
        <div className="gar-veredicto-texto">
          <strong>{v.titulo}</strong>
          {v.detalle && <span>{v.detalle}</span>}
          {r.Motivo && <TextoLargo titulo="Motivo" texto={r.Motivo} />}
        </div>
      </div>
      </div>
      </Plegable>
    </section>
  );
}
