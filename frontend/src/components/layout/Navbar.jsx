import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.jsx";
import { esOwner } from "../../auth/esOwner.js";
import { SECCIONES, puedeVer, rutaInicial } from "../../auth/secciones.js";
import { admin_ep, inicio_ep } from "../../constants.js";
import { precargarPagina } from "../../modulos/paginas.js";
import DatosActualizados from "./DatosActualizados.jsx";
import MenuUsuario from "./MenuUsuario.jsx";

const CLAVE_PLEGADA = "nav-plegada";

const leerPlegada = () => {
  try {
    return localStorage.getItem(CLAVE_PLEGADA) === "1";
  } catch {
    return false;
  }
};

const guardarPlegada = (valor) => {
  try {
    localStorage.setItem(CLAVE_PLEGADA, valor ? "1" : "0");
  } catch {
    /* sin almacenamiento: el estado dura solo mientras la página esté abierta */
  }
};

// íconos de trazo fino, todos con la misma grilla de 24 y el mismo grosor
const trazo = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

const iconos = {
  inicio: (
    <>
      <rect x="3" y="3" width="7.5" height="9" rx="1.6" />
      <rect x="13.5" y="3" width="7.5" height="5" rx="1.6" />
      <rect x="13.5" y="11" width="7.5" height="10" rx="1.6" />
      <rect x="3" y="15" width="7.5" height="6" rx="1.6" />
    </>
  ),
  repuestos: (
    <>
      <path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z" />
      <circle cx="12" cy="12" r="3.4" />
    </>
  ),
  ficha: (
    <>
      <path d="M9 4.5H7.5a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V6.5a2 2 0 0 0-2-2H15" />
      <rect x="9" y="3" width="6" height="3.5" rx="1" />
      <path d="M9 11h6M9 15h4" />
    </>
  ),
  parque: (
    <>
      <rect x="4.5" y="3" width="15" height="15" rx="3" />
      <path d="M4.5 11.5h15M8 7h8M7.5 18v2.5M16.5 18v2.5M2.5 8v3M21.5 8v3" />
      <path d="M8 14.8h.01M16 14.8h.01" strokeWidth="2.6" />
    </>
  ),
  garantiaCarga: (
    <>
      <path d="M4 7.5 12 3.5l8 4v9l-8 4-8-4z" />
      <path d="M12 16.5v-6M9.3 13l2.7-2.7 2.7 2.7" />
    </>
  ),
  garantiaRevision: (
    <>
      <path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6z" />
      <path d="M8.8 12.2l2.2 2.2 4.2-4.4" />
    </>
  ),
  comparador: (
    <>
      <rect x="3.5" y="11" width="7" height="9" rx="1.5" />
      <rect x="13.5" y="4" width="7" height="16" rx="1.5" />
    </>
  ),
  maestros: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M3 7.5h3M3 12h3M3 16.5h3" />
      <circle cx="12" cy="10" r="2.4" />
      <path d="M8.5 16.5c.7-1.8 2-2.6 3.5-2.6s2.8.8 3.5 2.6" />
    </>
  ),
  admin: (
    <>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13" />
      <path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8" />
    </>
  ),
};

const TAB_ADMIN = {
  to: admin_ep,
  label: "Admin",
  corto: "Admin",
  icono: "admin",
};

const norm = (s) => `/${String(s).replace(/^\/+/, "")}`;

export default function Navbar() {
  const [plegada, setPlegada] = useState(leerPlegada); // barra lateral (escritorio)
  const { pathname } = useLocation();
  const { usuario } = useAuth();

  // secciones habilitadas para el rol (Admin → Permisos); Admin, solo el Owner
  const visibles = SECCIONES.filter((s) => puedeVer(usuario, s.id));
  const tabs = esOwner(usuario) ? [...visibles, TAB_ADMIN] : visibles;

  const actual = tabs.find(
    (i) => pathname === norm(i.to) || pathname.startsWith(`${norm(i.to)}/`),
  );

  const alternarPlegada = () => {
    const valor = !plegada;
    setPlegada(valor);
    guardarPlegada(valor);
  };

  return (
    <nav className={`navbar${plegada ? " plegada" : ""}`}>
      {/* marca: lleva a la primera sección del usuario (replegada o en el celular queda solo el logo) */}
      <Link
        to={rutaInicial(usuario) ?? inicio_ep}
        className="nav-marca"
        aria-label="Ir al inicio"
        title={plegada ? "Estadísticas Dota" : undefined}
      >
        <img className="nav-logo" src="/favicon.svg" alt="" />
        <span>Estadísticas Dota</span>
      </Link>

      {/* sección actual: solo celular */}
      <span className="nav-actual">{actual?.label ?? "Estadísticas Dota"}</span>

      {/* escritorio: lista de la barra lateral; celular: barra inferior */}
      <div className="nav-tabs">
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            aria-label={item.label}
            onPointerEnter={() => precargarPagina(item.to)}
            onFocus={() => precargarPagina(item.to)}
            title={plegada ? item.label : undefined}
            className={({ isActive }) => (isActive ? "tab activa" : "tab")}
          >
            <svg className="tab-icono" aria-hidden="true" {...trazo}>
              {iconos[item.icono]}
            </svg>
            <span className="tab-texto">{item.label}</span>
            <span className="tab-corto">{item.corto}</span>
          </NavLink>
        ))}
      </div>

      {/* pie: fecha de datos, usuario y replegar (en el celular solo queda el usuario) */}
      <div className="nav-pie">
        <DatosActualizados />
        <MenuUsuario />
        <button
          type="button"
          className="nav-plegar"
          aria-label={plegada ? "Expandir menú" : "Replegar menú"}
          aria-expanded={!plegada}
          title={plegada ? "Expandir" : undefined}
          onClick={alternarPlegada}
        >
          <svg aria-hidden="true" {...trazo}>
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16M15.5 10l-2 2 2 2" />
          </svg>
          <span className="nav-plegar-texto">Replegar</span>
        </button>
      </div>
    </nav>
  );
}
