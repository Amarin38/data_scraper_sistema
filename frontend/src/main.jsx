import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import { AuthProvider } from "./auth/AuthContext.jsx";
import { AvisosProvider } from "./components/avisos/AvisosContext.jsx";
import { precargarPagina } from "./modulos/paginas.js";
import "./index.css";

// el código de la página pedida baja en paralelo con /auth/yo, sin esperar la sesión
// (rutas desconocidas, "/" y /login no precargan nada)
precargarPagina(location.pathname);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AvisosProvider>
          <App />
        </AvisosProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
