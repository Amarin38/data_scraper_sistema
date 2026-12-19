import { createContext, useContext, useEffect, useState } from "react";
import { get, post, put, limpiarCache } from "../api/client.js";
import { TEMA_DEFECTO, temaDe } from "../temas.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);

  // al abrir la app: ¿hay sesión?
  useEffect(() => {
    get("/auth/yo")
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setCargando(false));
  }, []);

  // cualquier 401 de datos cierra la sesión en el front
  useEffect(() => {
    const salir = () => {
      limpiarCache();
      setUsuario(null);
    };
    window.addEventListener("sesion-expirada", salir);
    return () => window.removeEventListener("sesion-expirada", salir);
  }, []);

  // tema y color: los del usuario; sin sesión, día y azul (la pantalla de login siempre es la base).
  // Los temas de editor (catppuccin…) fuerzan el modo noche. index.html repite esto antes de React (sin parpadeo).
  useEffect(() => {
    if (cargando) return; // todavía no se sabe quién es: se deja el último
    const color = temaDe(usuario?.acento);
    const tema = usuario?.modo_noche || (usuario && color.oscuro) ? "oscuro" : "claro";
    const raiz = document.documentElement;
    raiz.dataset.tema = tema;
    if (usuario && color.id !== TEMA_DEFECTO) raiz.dataset.acento = color.id;
    else delete raiz.dataset.acento;
    try {
      localStorage.setItem("tema", tema);
      localStorage.setItem("acento", usuario ? color.id : TEMA_DEFECTO);
    } catch {
      /* sin almacenamiento: no pasa nada */
    }
  }, [usuario, cargando]);

  async function login(user, password) {
    setUsuario(await post("/auth/login", { user, password }));
  }

  async function logout() {
    await post("/auth/logout").catch(() => {});
    limpiarCache();
    setUsuario(null);
  }

  // preferencias: se aplican al instante y se guardan en el usuario; si falla, vuelven al valor anterior
  async function cambiarPreferencia(campo, valor) {
    const anterior = usuario?.[campo];
    setUsuario((u) => (u ? { ...u, [campo]: valor } : u));
    try {
      await put("/auth/preferencias", { [campo]: valor });
    } catch {
      setUsuario((u) => (u ? { ...u, [campo]: anterior } : u));
    }
  }
  const cambiarModoNoche = (valor) => cambiarPreferencia("modo_noche", valor);
  const cambiarAcento = (valor) => cambiarPreferencia("acento", valor);

  return (
    <AuthContext.Provider
      value={{ usuario, cargando, login, logout, cambiarModoNoche, cambiarAcento }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
