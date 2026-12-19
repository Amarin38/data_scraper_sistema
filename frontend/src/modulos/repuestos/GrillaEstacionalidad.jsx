import Mensaje from "../../components/controles/Mensaje.jsx";
import { fmt_numero } from "../../constants.js";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];
const coma = (n) => Number(n).toFixed(1).replace(".", ",");
const mes = (i) => MESES[i].toLowerCase();

// ×1 (mes normal) cae en el tercer nivel (amarillo); ×3,6 o más, en el último (rojo oscuro)
const ESCALA = 3.6;
const nivel = (r) => Math.min(8, Math.max(0, Math.floor((r / ESCALA) * 9)));

const FUERTE = 1.2; // índice desde el cual un mes cuenta como fuerte
const FLOJO = 0.7; // índice hasta el cual un mes cuenta como flojo

const ETIQUETA = {
  marcada: "Estacionalidad marcada",
  leve: "Estacionalidad leve",
  sin_patron: "Sin patrón estacional",
};

// tramos de meses seguidos que cumplen la condición; el año es circular (diciembre sigue a enero)
function tramos(indices, cumple) {
  const si = indices.map((v) => v != null && cumple(v));
  const ini = si.findIndex((x) => !x);
  if (ini < 0 || !si.some(Boolean)) return [];
  const res = [];
  let desde = null;
  for (let k = 1; k <= 12; k++) {
    const i = (ini + k) % 12;
    if (si[i]) {
      if (desde === null) desde = i;
    } else if (desde !== null) {
      res.push([desde, (i + 11) % 12]);
      desde = null;
    }
  }
  return res;
}
const textoTramos = (ts) =>
  ts.map(([a, b]) => (a === b ? mes(a) : `${mes(a)} a ${mes(b)}`)).join(" y ");

function Celda({ r, children, titulo, extra = "" }) {
  if (r == null) return <span className="estacional-celda vacia" />;
  return (
    <span
      className={`estacional-celda${extra}`}
      data-n={nivel(r)}
      title={titulo}
    >
      {children}
    </span>
  );
}

function FilaAnio({ anio }) {
  return (
    <>
      <span className="estacional-anio">{anio.Anio}</span>
      {anio.Meses.map((v, i) => (
        <Celda
          key={MESES[i]}
          r={anio.Relativos[i] ?? (v == null ? null : 0)}
          titulo={
            v == null
              ? undefined
              : `${MESES[i]} ${anio.Anio}: ${fmt_numero(v, { dec: 1 })} unidades`
          }
        >
          {v == null ? "" : fmt_numero(v, { corto: false })}
        </Celda>
      ))}
    </>
  );
}

export default function GrillaEstacionalidad({ datos }) {
  const anios = datos.Anios ?? [];
  const indices = datos.Indices ?? [];
  const patron = datos.Patron;

  if (!anios.length) {
    return (
      <Mensaje clase="vacio-grafico">
        Este repuesto no tiene consumo registrado en Megabus
      </Mensaje>
    );
  }

  let pico = -1;
  indices.forEach((v, i) => {
    if (v != null && (pico < 0 || v > indices[pico])) pico = i;
  });
  const hayPatron = patron === "marcada" || patron === "leve";
  const hayIndices = indices.some((v) => v != null);

  // "pocos_datos" no se muestra acá: lo avisa VistaPrevisiones con el mismo aviso amarillo
  let detalle = null;
  if (hayPatron && pico >= 0) {
    const fuertes = tramos(indices, (v) => v >= FUERTE);
    const flojos = tramos(indices, (v) => v <= FLOJO);
    detalle = [
      fuertes.length && `Meses fuertes: ${textoTramos(fuertes)}.`,
      flojos.length && `Meses flojos: ${textoTramos(flojos)}.`,
      `Pico: ${mes(pico)} (×${coma(indices[pico])}).`,
    ]
      .filter(Boolean)
      .join(" ");
  } else if (patron === "sin_patron") {
    detalle = "Los meses fuertes no se repiten de un año a otro.";
  }

  return (
    <div className={`estacional${anios.length > 6 ? " compacta" : ""}`}>
      {detalle && (
        <p className={`estacional-resumen ${patron}`}>
          <b>{ETIQUETA[patron]}.</b> {detalle}
        </p>
      )}

      <div
        className="estacional-grilla"
        style={{ "--filas": anios.length + (hayIndices ? 1 : 0) }}
      >
        <span />
        {MESES.map((m) => (
          <span key={m} className="estacional-mes">
            {m.slice(0, 3)}
          </span>
        ))}

        {anios.map((a) => (
          <FilaAnio key={a.Anio} anio={a} />
        ))}

        {hayIndices && (
          <>
            <span className="estacional-anio tipico">Típico</span>
            {indices.map((v, i) => (
              <Celda
                key={MESES[i]}
                r={v}
                extra=" tipico"
                titulo={`${MESES[i]}: ×${coma(v ?? 0)} un mes normal`}
              >
                ×{coma(v ?? 0)}
              </Celda>
            ))}
          </>
        )}
      </div>

      <div className="estacional-leyenda" aria-hidden="true">
        <span>Menos consumo</span>
        <span className="estacional-escala">
          {Array.from({ length: 9 }, (_, n) => (
            <i key={n} data-n={n} />
          ))}
        </span>
        <span>Más consumo</span>
      </div>

      <p className="estacional-nota">
        Cada color compara el mes con el promedio de su año.
        {hayIndices &&
          " «Típico» promedia los años completos (×1,0 = mes normal)."}{" "}
        Usa el mismo período que la previsión (Consumo desde / hasta).
      </p>
    </div>
  );
}
