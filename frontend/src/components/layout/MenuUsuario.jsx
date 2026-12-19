import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext.jsx";
import { TEMAS, temaDe } from "../../temas.js";
import SelectorColor from "../controles/SelectorColor.jsx";

const punto = (t) => ({ ...t, color: `var(--tema-punto-${t.id})` });
const COLORES = TEMAS.filter((t) => !t.oscuro).map(punto);
const EDITORES = TEMAS.filter((t) => t.oscuro).map(punto);

const icono = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

export default function MenuUsuario() {
  const { usuario, logout, cambiarModoNoche, cambiarAcento } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef(null);

  // se cierra con un toque afuera o con Escape
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e) => !raiz.current?.contains(e.target) && setAbierto(false);
    const tecla = (e) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("pointerdown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const user = usuario?.user;
  const tipo = usuario?.tipo;
  const color = temaDe(usuario?.acento);
  const noche = !!usuario?.modo_noche || !!color.oscuro; // los temas de editor son siempre de noche

  return (
    <div className={`navbar-usuario ${tipo}`} ref={raiz}>
      <button
        type="button"
        className="usuario-disparador"
        aria-label={`Menú de ${user}`}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
      >
        <span className="usuario-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="9.4" r="4.1" />
            <path d="M3.2 25c0-5 4-8.1 8.8-8.1s8.8 3.1 8.8 8.1z" />
          </svg>
        </span>
        <span className="usuario-datos">
          <span className="usuario-nombre">{user}</span>
          <span className="usuario-rol">{tipo}</span>
        </span>
        <i className="flecha usuario-flecha" aria-hidden="true" />
      </button>

      {abierto && (
        <div className="usuario-menu" role="menu">
          <button
            type="button"
            className="usuario-menu-item"
            role="menuitemcheckbox"
            aria-checked={noche}
            disabled={color.oscuro}
            title={color.oscuro ? `${color.nombre} es siempre de noche` : undefined}
            onClick={() => cambiarModoNoche(!noche)}
          >
            <svg {...icono}>
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            </svg>
            <span className="usuario-menu-texto">Modo noche</span>
            <span className="interruptor" aria-hidden="true" />
          </button>

          <div className="usuario-menu-sep" />

          <div className="usuario-menu-colores">
            <span className="usuario-menu-titulo">Color · {color.nombre}</span>
            <SelectorColor
              opciones={COLORES}
              valor={color.id}
              onCambio={cambiarAcento}
              etiqueta="Color de la página"
            />
            <span className="usuario-menu-titulo">Temas de editor</span>
            <SelectorColor
              opciones={EDITORES}
              valor={color.id}
              onCambio={cambiarAcento}
              etiqueta="Temas de editor"
            />
          </div>

          <div className="usuario-menu-sep" />

          <button
            type="button"
            className="usuario-menu-item salir"
            role="menuitem"
            onClick={logout}
          >
            <svg {...icono}>
              <path d="M14 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <path d="M10 17l5-5-5-5" />
              <path d="M15 12H3" />
            </svg>
            <span className="usuario-menu-texto">Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  );
}
