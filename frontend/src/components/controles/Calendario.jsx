import { DayPicker } from "react-day-picker";
import { es } from "react-day-picker/locale";
import "react-day-picker/style.css";

/**
 * Calendario de CampoFecha, en su propio chunk: react-day-picker (~23 kB gzip + CSS)
 * se baja recién cuando se va a usar, no con cada página que tenga filtros.
 */
export default function Calendario(props) {
  return (
    <DayPicker mode="single" locale={es} captionLayout="dropdown" {...props} />
  );
}
