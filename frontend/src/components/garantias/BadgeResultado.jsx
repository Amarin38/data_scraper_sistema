import Badge from "../controles/Badge.jsx";
import { iconoDe, textoCodigo } from "./formato.js";
import IconoResolucion from "./IconoResolucion.jsx";
import { useCodigos } from "./useCodigos.js";

/** Badge del código de resolución de un repuesto: ícono + "GR-1 · Reconocida". */
export default function BadgeResultado({ idCodigo }) {
  const { porId } = useCodigos();
  const c = porId.get(idCodigo);
  return (
    <Badge tono={`gar-${c?.Tono ?? "gris"}`} icono={<IconoResolucion icono={iconoDe(c)} />}>
      {textoCodigo(c)}
    </Badge>
  );
}
