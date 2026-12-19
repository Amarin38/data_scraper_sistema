import { lazy } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";
import { esOwner } from "./auth/esOwner.js";
import { puedeVer, rutaInicial } from "./auth/secciones.js";
import Layout from "./components/layout/Layout.jsx";
import {
  admin_ep,
  ficha_stock_ep,
  inicio_ep,
  parque_movil_ep,
  repuestos_ep,
  cargar_garantia_ep,
  garantias_ep,
  maestros_ep,
  comparador_ep,
} from "./constants.js";
import LoginPage from "./modulos/LoginPage.jsx";

const InicioPage = lazy(() => import("./modulos/InicioPage.jsx"));
const RepuestosPage = lazy(
  () => import("./modulos/repuestos/RepuestosPage.jsx"),
);
const FichaStockPage = lazy(() => import("./modulos/FichaStockPage.jsx"));
const ParqueMovilPage = lazy(() => import("./modulos/ParqueMovilPage.jsx"));
const AdminPage = lazy(() => import("./modulos/admin/AdminPage.jsx"));
const CargarGarantiaPage = lazy(
  () => import("./modulos/garantias/CargarGarantiaPage.jsx"),
);
const GarantiasPage = lazy(
  () => import("./modulos/garantias/GarantiasPage.jsx"),
);
const MaestrosPage = lazy(() => import("./modulos/maestros/MaestrosPage.jsx"));
const ComparadorPage = lazy(
  () => import("./modulos/comparador/ComparadorPage.jsx"),
);

function Protegida() {
  const { usuario, cargando } = useAuth();
  const location = useLocation();

  if (cargando) return null;
  if (!usuario) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ desde: location.pathname + location.search }}
      />
    );
  }
  return <Outlet />;
}

function SinSecciones() {
  return (
    <p>
      Tu usuario no tiene secciones habilitadas. Pedile acceso al administrador.
    </p>
  );
}

/** Lleva a la primera sección habilitada del usuario. */
function AlInicio() {
  const { usuario } = useAuth();
  const destino = rutaInicial(usuario);
  return destino ? <Navigate to={destino} replace /> : <SinSecciones />;
}

/** Muestra la página solo si el rol tiene la sección; si no, lo manda a la suya. */
function ConSeccion({ id, children }) {
  const { usuario } = useAuth();
  return puedeVer(usuario, id) ? children : <AlInicio />;
}

function SoloOwner({ children }) {
  const { usuario } = useAuth();
  return esOwner(usuario) ? children : <AlInicio />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Protegida />}>
        <Route element={<Layout />}>
          <Route path="*" element={<AlInicio />} />
          <Route path="/" element={<AlInicio />} />
          <Route
            path={inicio_ep}
            element={
              <ConSeccion id="inicio">
                <InicioPage />
              </ConSeccion>
            }
          />
          <Route
            path={repuestos_ep}
            element={
              <ConSeccion id="repuestos">
                <RepuestosPage />
              </ConSeccion>
            }
          />
          <Route
            path={ficha_stock_ep}
            element={
              <ConSeccion id="ficha_stock">
                <FichaStockPage />
              </ConSeccion>
            }
          />
          <Route
            path={parque_movil_ep}
            element={
              <ConSeccion id="parque_movil">
                <ParqueMovilPage />
              </ConSeccion>
            }
          />
          <Route
            path={cargar_garantia_ep}
            element={
              <ConSeccion id="garantias_carga">
                <CargarGarantiaPage />
              </ConSeccion>
            }
          />
          <Route
            path={garantias_ep}
            element={
              <ConSeccion id="garantias_revision">
                <GarantiasPage />
              </ConSeccion>
            }
          />
          <Route
            path={maestros_ep}
            element={
              <ConSeccion id="maestros">
                <MaestrosPage />
              </ConSeccion>
            }
          />
          <Route
            path={comparador_ep}
            element={
              <ConSeccion id="comparador">
                <ComparadorPage />
              </ConSeccion>
            }
          />
          <Route
            path={admin_ep}
            element={
              <SoloOwner>
                <AdminPage />
              </SoloOwner>
            }
          />
        </Route>
      </Route>
    </Routes>
  );
}
