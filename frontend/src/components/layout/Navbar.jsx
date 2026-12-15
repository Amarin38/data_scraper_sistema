import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.jsx";
import { esOwner } from "../../auth/esOwner.js";
import {
  admin_ep,
  ficha_stock_ep,
  inicio_ep,
  parque_movil_ep,
  repuestos_ep,
} from "../../constants.js";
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
  admin: (
    <>
      <ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" />
      <path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13" />
      <path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8" />
    </>
  ),
};

// corto: etiqueta de la barra inferior del celular
const items = [
  { to: inicio_ep, label: "Inicio", corto: "Inicio", icono: "inicio" },
  {
    to: repuestos_ep,
    label: "Repuestos",
    corto: "Repuestos",
    icono: "repuestos",
  },
  { to: ficha_stock_ep, label: "Ficha Stock", corto: "Stock", icono: "ficha" },
  {
    to: parque_movil_ep,
    label: "Parque Movil",
    corto: "Parque",
    icono: "parque",
  },
];

const norm = (s) => `/${String(s).replace(/^\/+/, "")}`;

export default function Navbar() {
  const [plegada, setPlegada] = useState(leerPlegada); // barra lateral (escritorio)
  const { pathname } = useLocation();
  const { usuario } = useAuth();
  const tabs = esOwner(usuario)
    ? [
        ...items,
        { to: admin_ep, label: "Admin", corto: "Admin", icono: "admin" },
      ]
    : items;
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
      {/* marca: lleva a Inicio (replegada o en el celular queda solo el logo) */}
      <Link
        to={inicio_ep}
        className="nav-marca"
        aria-label="Ir a Inicio"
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
            title={plegada ? item.label : undefined}
            className={({ isActive }) => (isActive ? "tab activa" : "tab")}
          >
            <svg className="tab-icono" {...trazo}>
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
          <svg {...trazo}>
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16M15.5 10l-2 2 2 2" />
          </svg>
          <span className="nav-plegar-texto">Replegar</span>
        </button>
      </div>
    </nav>
  );
}
