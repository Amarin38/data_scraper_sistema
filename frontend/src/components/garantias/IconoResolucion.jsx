/** Ícono del resultado de un repuesto. Toma el color del texto (currentColor). */
const TRAZOS = {
  ok: <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />,
  cortesia: (
    <>
      <rect x="2.5" y="6.5" width="11" height="7" rx="1" />
      <path d="M2 6.5h12M8 6.5v7M8 6.5C7 3.5 4 3.5 4.5 5.5S8 6.5 8 6.5Zm0 0c1-3 4-3 3.5-1S8 6.5 8 6.5Z" />
    </>
  ),
  rechazo: <path d="M4.5 4.5l7 7M11.5 4.5l-7 7" />,
  anulada: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M4.2 11.8 11.8 4.2" />
    </>
  ),
  pend: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 5v3.2l2.2 1.4" />
    </>
  ),
  neutro: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M5.5 8h5" />
    </>
  ),
};

export default function IconoResolucion({ icono, clase = "" }) {
  return (
    <svg
      className={`gar-icono-svg ${clase}`.trim()}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {TRAZOS[icono] ?? TRAZOS.pend}
    </svg>
  );
}
