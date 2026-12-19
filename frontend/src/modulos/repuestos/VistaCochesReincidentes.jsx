import Datos from "../../components/controles/Datos.jsx";
import Mensaje from "../../components/controles/Mensaje.jsx";

const coma = (n, dec = 1) => Number(n).toFixed(dec).replace(".", ",");

export default function VistaCochesReincidentes({ datos }) {
  const promedio = datos.Promedio != null ? Number(datos.Promedio) : null;

  // una fila por coche, en el orden que manda el backend (más reincidente primero)
  const filas = (datos.Coches ?? []).map((c) => ({
    dominio: c.Dominio,
    fallas: Number(c.Fallas),
    anios: Number(c.Anios),
    porAnio: Number(c.PorAnio),
  }));
  const maximo = Math.max(0, ...filas.map((f) => f.porAnio));

  const primero = filas[0];
  const kpis = [
    {
      titulo: "Promedio de la flota",
      valor: promedio != null ? coma(promedio) : "—",
      detalle: "cambios por año de servicio",
    },
    {
      titulo: "Más reincidente",
      valor: primero?.dominio ?? "—",
      detalle: primero
        ? `${coma(primero.porAnio)} cambios por año`
        : "sin coches con datos suficientes",
    },
  ];

  return (
    <>
      <Datos items={kpis} clase="kpis-reincidentes" />
      <div className="grafico-card reincidentes-card">
        {filas.length ? (
          <>
            <p className="reincidentes-titulo">Cambios por año de servicio</p>
            <ol className="reincidentes">
              {filas.map((f, i) => (
                <li
                  key={f.dominio}
                  className="reincidente"
                  title={
                    promedio
                      ? `×${coma(f.porAnio / promedio)} el promedio de la flota`
                      : undefined
                  }
                >
                  <span className="reincidente-pos">{i + 1}</span>
                  <span className="reincidente-nombre">{f.dominio}</span>
                  <span className="reincidente-barra">
                    <i
                      style={{
                        "--w": `${(f.porAnio / maximo) * 100}%`,
                        "--i": i,
                      }}
                    />
                  </span>
                  <span className="reincidente-valor">
                    <span>
                      <b>{coma(f.porAnio)}</b> por año
                    </span>
                    <small>
                      {f.fallas} cambios en {coma(f.anios)} años
                    </small>
                  </span>
                </li>
              ))}
            </ol>
            <p className="reincidentes-nota">
              Coches con al menos 3 cambios y 1 año de servicio
            </p>
          </>
        ) : (
          <Mensaje clase="vacio-grafico">
            Ningún coche tiene datos suficientes para compararlo (mínimo 3
            cambios y 1 año de servicio)
          </Mensaje>
        )}
      </div>
    </>
  );
}
