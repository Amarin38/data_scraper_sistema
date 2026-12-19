import Mensaje from "../../components/controles/Mensaje.jsx";
// duración por cabecera: de cada 100 repuestos, cuántos duran más que la mediana de todas

const MARGEN = 5; // puntos alrededor del 50 %

function tono(c) {
  const valor = Math.round(c.Supera * 100); // el mismo número que se muestra
  if (valor >= 50 + MARGEN) return "mas";
  if (valor <= 50 - MARGEN) return "menos";
  return "igual";
}

export default function ListaCabeceras({ datos, referencia }) {
  const filas = datos.Cabeceras;
  if (!filas.length) {
    return (
      <Mensaje clase="vacio-grafico">
        Sin cabeceras con suficientes cambios para comparar
      </Mensaje>
    );
  }

  return (
    <div className="cabeceras-dur">
      <p className="cabeceras-dur-titulo">
        De cada 100 repuestos, cuántos duran más de <b>{referencia}</b>
      </p>

      <ul className="cabeceras-dur-lista">
        {filas.map((c, i) => {
          const p = Math.round(c.Supera * 100);
          return (
            <li
              key={c.Cabecera}
              className={`cabecera-dur ${tono(c)}`}
              style={{ "--w": `${c.Supera * 100}%`, "--i": i }}
              title={`${c.Cabecera}: ${p} de cada 100 duran más de ${referencia} (probablemente entre ${Math.round(c.Inf * 100)} y ${Math.round(c.Sup * 100)}) · ${c.Cambios} cambios`}
            >
              <span className="cabecera-dur-nombre">{c.Cabecera}</span>
              <span className="cabecera-dur-barra">
                <i />
              </span>
              <span className="cabecera-dur-valor">{p}</span>
            </li>
          );
        })}
      </ul>

      <div className="cabeceras-dur-leyenda">
        <span className="mas">
          <i /> Duran más que el resto
        </span>
        <span className="igual">
          <i /> Parecido al resto
        </span>
        <span className="menos">
          <i /> Duran menos
        </span>
      </div>
      <p className="cabeceras-dur-nota">
        La línea punteada marca el 50 %: la mediana de todas las cabeceras.
      </p>
    </div>
  );
}
