import { useCallback, useSyncExternalStore } from "react";

// true mientras la media query se cumple; se actualiza sola al redimensionar la ventana
export function useMediaQuery(consulta) {
  const suscribir = useCallback(
    (avisar) => {
      const mq = window.matchMedia(consulta);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    [consulta],
  );
  return useSyncExternalStore(
    suscribir,
    () => window.matchMedia(consulta).matches,
  );
}
