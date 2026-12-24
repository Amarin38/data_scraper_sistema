import { useEffect, useState } from "react";
import { borrar, get } from "../../api/client.js";
import {
  AVISO_GARANTIA_NUEVA,
  avisos_ep,
  garantias_ep,
} from "../../constants.js";
import Badge from "../controles/Badge.jsx";
import BadgeNuevo from "../controles/BadgeNuevo.jsx";
import Boton from "../controles/Boton.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import FichaCab from "./FichaCab.jsx";
import FormResolucion from "./FormResolucion.jsx";
import {
  estadoGarantia,
  estadoMail,
  fechaHora,
  mailsDe,
  resultadosDe,
} from "./formato.js";
import IconoMail from "./IconoMail.jsx";
import IconoResolucion from "./IconoResolucion.jsx";
import RepuestoPanol from "./RepuestoPanol.jsx";
import SeccionItem from "./SeccionItem.jsx";
import { useCodigos } from "./useCodigos.js";

/**
 * garantia: fila de la lista (sin ítems). El detalle se pide cada vez que se abre
 * (ETag → 304 si no cambió); mientras tanto se ve el último que llegó.
 * abrir: viene abierta (búsqueda por N° de ítem).
 */
export default function GarantiaDesplegable({
  garantia,
  editable = false,
  abrir = false,
}) {
  const [abierta, setAbierta] = useState(abrir);
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState(null);
  const [nuevo, setNuevo] = useState(garantia.Nuevo);
  const [recargas, setRecargas] = useState(0); // al recargar (409) los formularios vuelven a leer los datos
  const [verTodos, setVerTodos] = useState(false);
  const { porId } = useCodigos();
  const id = garantia.IDGarantia;

  useEffect(() => {
    if (!abierta) return;
    let vivo = true;
    get(`${garantias_ep}/${id}`)
      .then((d) => {
        if (vivo) {
          setDetalle(d);
          setError(null);
        }
      })
      .catch((e) => {
        if (vivo) setError(e.message);
      });
    return () => {
      vivo = false;
    };
  }, [abierta, id]);

  const resultados = detalle ? resultadosDe(detalle) : garantia.Resultados;
  const estado = estadoGarantia(resultados, porId);
  // mail al pañol (solo lo ve quien resuelve): del detalle si ya llegó, si no de la lista
  const mail = editable
    ? estadoMail(detalle ? mailsDe(detalle) : garantia.Mails, estado.total)
    : null;

  // con filtros de repuesto: se muestran solo los ítems que coinciden
  const coinciden = garantia.Coinciden;
  const todos = detalle?.Items ?? [];
  const parcial = !!coinciden && coinciden.length < todos.length;
  const items =
    parcial && !verTodos
      ? todos.filter((i) => coinciden.includes(i.IDGarantiaItem))
      : todos;

  function alternar() {
    const abrirAhora = !abierta;
    setAbierta(abrirAhora);
    if (abrirAhora && nuevo) {
      setNuevo(false);
      borrar(`${avisos_ep}/${AVISO_GARANTIA_NUEVA}/${id}`).catch(() => {});
    }
  }

  function itemGuardado(item) {
    setDetalle((d) => ({
      ...d,
      Items: d.Items.map((i) =>
        i.IDGarantiaItem === item.IDGarantiaItem ? item : i,
      ),
    }));
  }

  function recargar() {
    get(`${garantias_ep}/${id}`)
      .then((d) => {
        setDetalle(d);
        setRecargas((n) => n + 1);
      })
      .catch((e) => setError(e.message));
  }

  const clases = [
    "gar-garantia",
    "con-nuevo",
    abierta && "abierta",
    estado.cat !== "pend" && "resuelta",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <article className={clases}>
      <BadgeNuevo visible={nuevo} />
      <button
        type="button"
        className="gar-cab"
        aria-expanded={abierta}
        onClick={alternar}
      >
        <span
          className={`flecha ${abierta ? "asc" : "desc"}`}
          aria-hidden="true"
        />
        <span className="gar-ticket">
          <FichaCab titulo="Garantía N°" clase="gar-ticket-num">{id}</FichaCab>
          <FichaCab titulo="Cabecera" clase="gar-ticket-cabecera">
            {garantia.Cabecera ?? "—"}
          </FichaCab>
        </span>
        <FichaCab titulo="Ingresó" clase="gar-ficha-ingreso">
          {fechaHora(garantia.FechaIngreso)}
        </FichaCab>
        {garantia.Legajo && (
          <FichaCab titulo="Legajo">{garantia.Legajo}</FichaCab>
        )}
        <span className={`gar-cab-der gar-resumen ${mail ? "con-mail" : ""}`.trim()}>
          <span className="gar-barra" title={estado.detalle}>
            {estado.segmentos.map((tono, k) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: tramos sin identidad propia, ordenados
              <span key={k} className={`gar-seg gar-seg-${tono}`} />
            ))}
          </span>
          <span className="gar-suave gar-col-cant">
            {estado.cat === "pend"
              ? `${estado.resueltos} de ${estado.total} resueltos`
              : `${estado.total} repuesto${estado.total === 1 ? "" : "s"}`}
          </span>
          <span className="gar-sep" aria-hidden="true">|</span>
          <span className="gar-col-estado">
            {estado.texto && (
              <Badge tono={estado.clase} icono={<IconoResolucion icono={estado.icono} />}>
                {estado.texto}
              </Badge>
            )}
          </span>
          {mail && <IconoMail estado={mail.estado} titulo={mail.titulo} />}
        </span>
      </button>

      {abierta && (
        <div className="gar-cuerpo">
          {error && <Mensaje tipo="error">{error}</Mensaje>}
          {!detalle && !error && (
            <Mensaje tipo="cargando" />
          )}
          {parcial && (
            <div className="gar-filtrado">
              <span>
                {verTodos
                  ? `Mostrando los ${todos.length} repuestos`
                  : `Mostrando ${items.length} de ${todos.length} repuestos (coinciden con el filtro)`}
              </span>
              <Boton variante="enlace" clase="gar-texto-mas" onClick={() => setVerTodos((v) => !v)}>
                {verTodos ? "Ver solo los que coinciden" : "Ver todos"}
              </Boton>
            </div>
          )}
          {items.map((item) =>
            editable ? (
              <SeccionItem
                key={item.IDGarantiaItem}
                item={item}
                abierto={items.length === 1}
              >
                <FormResolucion
                  key={recargas}
                  item={item}
                  onGuardado={itemGuardado}
                  onRecargar={recargar}
                />
              </SeccionItem>
            ) : (
              <RepuestoPanol
                key={item.IDGarantiaItem}
                item={item}
                abierto={items.length === 1}
              />
            ),
          )}
        </div>
      )}
    </article>
  );
}
