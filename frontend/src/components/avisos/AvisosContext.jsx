import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";

const DURACION = 5000;
const AvisosContext = createContext(() => {});

/** Avisos flotantes arriba a la derecha: avisar(texto) los muestra 5 s. */
export function AvisosProvider({ children }) {
  const [avisos, setAvisos] = useState([]);
  const siguiente = useRef(0);

  const quitar = useCallback(
    (id) => setAvisos((lista) => lista.filter((a) => a.id !== id)),
    [],
  );

  const avisar = useCallback(
    (texto) => {
      siguiente.current += 1;
      const id = siguiente.current;
      setAvisos((lista) => [...lista, { id, texto }]);
      setTimeout(() => quitar(id), DURACION);
    },
    [quitar],
  );

  return (
    <AvisosContext.Provider value={avisar}>
      {children}
      <div className="avisos-flotantes" aria-live="polite">
        {avisos.map((a) => (
          <button
            key={a.id}
            type="button"
            className="aviso-flotante"
            title="Cerrar"
            onClick={() => quitar(a.id)}
          >
            {a.texto}
          </button>
        ))}
      </div>
    </AvisosContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAvisar = () => useContext(AvisosContext);
