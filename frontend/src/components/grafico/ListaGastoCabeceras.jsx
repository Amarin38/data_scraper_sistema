import { fmt_dinero, fmt_monto_corto } from "../../constants.js";

// filas por cabecera: nombre | barra | monto (mismo formato que "Por cabecera" de Duración)
export default function ListaGastoCabeceras({ datos }) {
  const filas = datos.map((d) => ({
    deposito: d.Deposito,
    gasto: Number(d.Gasto),
  }));
  const max = Math.max(...filas.map((f) => f.gasto), 1);
  const total = filas.reduce((s, f) => s + f.gasto, 0);

  return (
    <ul className="gasto-cab-lista">
      {filas.map((f, i) => (
        <li
          key={f.deposito}
          className="gasto-cab"
          style={{ "--w": `${(f.gasto / max) * 100}%`, "--i": i }}
          title={`${f.deposito}: ${fmt_dinero.format(f.gasto)} · ${Math.round((f.gasto / total) * 100)} % del total`}
        >
          <span className="gasto-cab-nombre">{f.deposito}</span>
          <span className="gasto-cab-barra">
            <i />
          </span>
          <span className="gasto-cab-valor">{fmt_monto_corto(f.gasto)}</span>
        </li>
      ))}
    </ul>
  );
}
