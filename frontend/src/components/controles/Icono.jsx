const TRAZOS = {
  mas: <path d="M12 5v14M5 12h14" />,
  editar: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  borrar: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  ojo: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  ojoNo: (
    <path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" />
  ),
  actualizar: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  buscar: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </>
  ),
  subir: <path d="M12 16V4M7 9l5-5 5 5M4 20h16" />,
  descargar: <path d="M12 4v12M7 11l5 5 5-5M4 20h16" />,
  guardar: <path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" />,
  cargar: <path d="M4 12h12M11 7l5 5-5 5M20 4v16" />,
  enviar: <path d="M4 12l16-8-6 16-3-7z" />,
  imagen: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="8.5" cy="9.5" r="1.5" />
      <path d="M21 16l-5-5-8 9" />
    </>
  ),
  izquierda: <path d="M15 5l-7 7 7 7" />,
  derecha: <path d="M9 5l7 7-7 7" />,
};

/** Íconos de trazo para botones y campos (grilla de 24, mismo grosor). */
export default function Icono({ nombre }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {TRAZOS[nombre]}
    </svg>
  );
}
