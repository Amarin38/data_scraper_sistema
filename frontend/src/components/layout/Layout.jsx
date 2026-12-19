import { useEffect, Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext.jsx";
import { puedeVer } from "../../auth/secciones.js";
import AvisoGarantiasNuevas from "../garantias/AvisoGarantiasNuevas.jsx";
import Navbar from "./Navbar";

export default function Layout() {
  const { pathname } = useLocation();
  const { usuario } = useAuth();

  useEffect(() => {
    const seccion = pathname.split("/")[1];
    const nombre = seccion ? seccion.replace(/[-_]/g, " ") : "";
    document.title = nombre
      ? `${nombre[0].toUpperCase()}${nombre.slice(1)} · Estadísticas Dota`
      : "Estadísticas Dota";
  }, [pathname]);

  return (
    <div className="layout">
      <Navbar />
      {/* en cualquier página del sitio: avisa a los revisores cuando un pañol carga */}
      {puedeVer(usuario, "garantias_revision") && <AvisoGarantiasNuevas />}
      <main>
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
