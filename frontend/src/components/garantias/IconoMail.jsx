/**
 * Estado del mail al pañol: carta ámbar (sin enviar), carta con tilde verde (enviado)
 * o carta con cruz roja (falló). titulo: tooltip y texto para lectores de pantalla.
 */
const MARCA = {
  ok: <path d="M13.4 12.6l1.4 1.4 2.6-2.8" />,
  error: <path d="M13.9 11.1l2.8 2.8M16.7 11.1l-2.8 2.8" />,
};

export default function IconoMail({ estado = "pend", titulo, clase = "" }) {
  return (
    <svg
      className={`gar-mail-icono gar-mail-${estado} ${clase}`.trim()}
      viewBox="0 0 20 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={titulo}
    >
      {titulo && <title>{titulo}</title>}
      <rect x="1.5" y="2.5" width="14" height="10" rx="1.6" />
      <path d="M2.2 3.4l6.3 4.9 6.3-4.9" />
      {MARCA[estado] && (
        <>
          <circle className="gar-mail-chapa" cx="15.3" cy="12.5" r="4" />
          {MARCA[estado]}
        </>
      )}
    </svg>
  );
}
