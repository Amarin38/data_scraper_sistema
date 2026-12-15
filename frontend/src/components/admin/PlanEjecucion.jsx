// lo que suele explicar una consulta lenta: lectura completa, orden en disco, filas descartadas
const AVISO = /Seq Scan|Sort Method: external|Rows Removed by Filter: \d{5,}/;

export default function PlanEjecucion({ texto }) {
  return (
    <pre className="admin-plan">
      {texto.split("\n").map((linea, i) => (
        <span key={i} className={AVISO.test(linea) ? "plan-aviso" : undefined}>
          {linea || " "}
        </span>
      ))}
    </pre>
  );
}
