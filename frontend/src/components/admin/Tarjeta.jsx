// Tarjeta de las pestañas combinadas: mismo aspecto que las de Salud.
// `children` es una función: solo se evalúa cuando ya hay datos.
export default function Tarjeta({
  titulo,
  estado,
  error,
  listo,
  cargando,
  onActualizar,
  children,
}) {
  return (
    <section className="admin-tarjeta">
      <h3>
        <span>{titulo}</span>
        <span className="admin-estado">{estado}</span>
        <button type="button" onClick={onActualizar} disabled={cargando}>
          {cargando ? "Cargando…" : "Actualizar"}
        </button>
      </h3>
      <div className="admin-tarjeta-cuerpo">
        {error ? (
          <p className="admin-error">{error}</p>
        ) : !listo ? (
          <p className="admin-vacio">Cargando…</p>
        ) : (
          children()
        )}
      </div>
    </section>
  );
}
