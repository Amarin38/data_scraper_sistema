export default function Marco({ titulo, children }) {
  return (
    <section className="admin-panel admin-herr">
      <header className="admin-panel-cab">
        <span>{titulo}</span>
      </header>
      <div className="admin-panel-cuerpo admin-herr-cuerpo">{children}</div>
    </section>
  );
}
