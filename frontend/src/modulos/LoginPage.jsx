import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import Boton from "../components/controles/Boton.jsx";
import CampoClave from "../components/controles/CampoClave.jsx";
import CampoTexto from "../components/controles/CampoTexto.jsx";
import Formulario from "../components/controles/Formulario.jsx";
import Mensaje from "../components/controles/Mensaje.jsx";
import { inicio_ep } from "../constants.js";

export default function LoginPage() {
  const { usuario, login } = useAuth();
  const location = useLocation();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [mayusculas, setMayusculas] = useState(false);

  if (usuario)
    return <Navigate to={location.state?.desde ?? inicio_ep} replace />;

  async function enviar() {
    setError(null);
    setEnviando(true);
    try {
      await login(user, password); // al setear usuario, el Navigate de arriba redirige
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  }

  // aviso de Bloq Mayús: el error más común al escribir la contraseña
  const revisarMayusculas = (e) => setMayusculas(e.getModifierState?.("CapsLock") ?? false);

  return (
    <div className="login">
      <Formulario className="login-caja" onEnviar={enviar}>
        <header className="login-cab">
          <img className="login-logo" src="/favicon.svg" alt="" />
          <div>
            <h1>Estadísticas Dota</h1>
            <p>Ingresá con tu usuario</p>
          </div>
        </header>
        <CampoTexto
          titulo="Usuario"
          valor={user}
          onCambio={(v) => {
            setUser(v);
            setError(null);
          }}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          requerido
        />
        <CampoClave
          titulo="Contraseña"
          valor={password}
          onCambio={(v) => {
            setPassword(v);
            setError(null);
          }}
          onKeyUp={revisarMayusculas}
          onKeyDown={revisarMayusculas}
          onBlur={() => setMayusculas(false)}
          pie={mayusculas ? "Bloq Mayús está activado" : null}
          autoComplete="current-password"
          requerido
        />
        {error && <Mensaje tipo="error">{error}</Mensaje>}
        <Boton type="submit" variante="principal" disabled={enviando} clase="login-enviar">
          {enviando ? "Ingresando…" : "Ingresar"}
        </Boton>
      </Formulario>
    </div>
  );
}
