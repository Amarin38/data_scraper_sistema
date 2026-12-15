// Marco común de las herramientas: título, estado, acciones y "Actualizar".
// `children` es una función: solo se evalúa cuando ya hay datos.
export default function PanelAdmin({
  titulo,
  estado,
  acciones,
  error,
  listo,
  cargando,
  onActualizar,
  children,
}) {
  return (
    <section className="admin-panel admin-herr">
      <header className="admin-panel-cab">
        <span>{titulo}</span>
        <span className="admin-estado">{estado}</span>
        <div className="admin-acciones">
          {acciones}
          <button type="button" onClick={onActualizar} disabled={cargando}>
            {cargando ? "Cargando…" : "Actualizar"}
          </button>
        </div>
      </header>
      <div className="admin-panel-cuerpo admin-herr-cuerpo">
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
