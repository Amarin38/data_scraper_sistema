import { lazy } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./auth/AuthContext.jsx";
import Layout from "./components/layout/Layout.jsx";
import LoginPage from "./modulos/LoginPage.jsx";

const InicioPage = lazy(() => import("./modulos/InicioPage.jsx"));
const RepuestosPage = lazy(
  () => import("./modulos/repuestos/RepuestosPage.jsx"),
);
const FichaStockPage = lazy(() => import("./modulos/FichaStockPage.jsx"));
const ParqueMovilPage = lazy(() => import("./modulos/ParqueMovilPage.jsx"));

const AdminPage = lazy(() => import("./modulos/admin/AdminPage.jsx"));

import {
  ficha_stock_ep,
  inicio_ep,
  parque_movil_ep,
  repuestos_ep,
  admin_ep,
} from "./constants.js";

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

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<Protegida />}>
        <Route element={<Layout />}>
          <Route path="*" element={<Navigate to={inicio_ep} replace />} />
          <Route path="/" element={<Navigate to={inicio_ep} replace />} />
          <Route path={inicio_ep} element={<InicioPage />} />
          <Route path={repuestos_ep} element={<RepuestosPage />} />
          <Route path={ficha_stock_ep} element={<FichaStockPage />} />
          <Route path={parque_movil_ep} element={<ParqueMovilPage />} />
          <Route path={admin_ep} element={<AdminPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
