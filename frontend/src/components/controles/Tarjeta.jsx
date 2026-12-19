import Boton from "./Boton.jsx";
import Icono from "./Icono.jsx";
import Mensaje from "./Mensaje.jsx";

/**
 * Tarjeta con título, estado (texto a la derecha), acciones y "Actualizar".
 * marco: contenedor grande de una pestaña (agrupa tarjetas adentro o una herramienta entera).
 * `children` puede ser una función: solo se evalúa cuando `listo` (mientras tanto, el spinner).
 * Sin onActualizar no hay botón; sin `listo` se asume que ya hay datos.
 */
export default function Tarjeta({
  titulo,
  estado,
  acciones,
  onActualizar,
  textoActualizar = "Actualizar",
  cargando = false,
  error,
  listo = true,
  marco = false,
  clase = "",
  children,
}) {
  let cuerpo;
  if (error) cuerpo = <Mensaje tipo="error">{error}</Mensaje>;
  else if (!listo) cuerpo = <Mensaje tipo="cargando" />;
  else cuerpo = typeof children === "function" ? children() : children;

  return (
    <section
      className={`${marco ? "admin-panel admin-herr" : "admin-tarjeta"} ${clase}`.trim()}
    >
      <header className={marco ? "admin-panel-cab" : "tarjeta-cab-gen"}>
        <span className="tarjeta-titulo-gen">{titulo}</span>
        <span className="admin-estado">{estado}</span>
        {(acciones || onActualizar) && (
          <span className="admin-acciones">
            {acciones}
            {onActualizar && (
              <Boton
                chico
                icono={<Icono nombre="actualizar" />}
                onClick={onActualizar}
                disabled={cargando}
              >
                {textoActualizar}
              </Boton>
            )}
          </span>
        )}
      </header>
      <div className={marco ? "admin-panel-cuerpo admin-herr-cuerpo" : "admin-tarjeta-cuerpo"}>
        {cuerpo}
      </div>
    </section>
  );
}
