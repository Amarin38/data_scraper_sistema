import { Suspense, useState } from "react";
import SelectorPildoras from "../botones/SelectorPildoras.jsx";
import SelectorVista from "../botones/SelectorVista.jsx";
import ListaRanking from "./ListaRanking.jsx";
import TarjetaMicro from "./TarjetaMicro.jsx";
import { opcionesVista } from "./vistas.js";

// Uso simple: <TarjetaRanking titulo filas columnas ... />
// Con selector: opciones={[{ id, etiqueta, ...cambios }]}, donde `cambios` pisa cualquier
// prop de la tarjeta (titulo, filas, columnas, valor, detalle, textoSuma...).
// Vistas alternativas (la lista siempre existe):
//   vistas={{ barras: { Componente: GraficoX, alto: 270 } }}  // Componente recibe { filas, codigo, descripcion, columnas }
//   vista / onVista: la elegida y cómo guardarla (llegan por props desde InicioPage)
// El color ya no es una prop: todas las tarjetas usan el canto neutro y el acento global.
export default function TarjetaRanking({
  opciones,
  opcionInicial,
  etiquetaSelector,
  ...base
}) {
  const [sel, setSel] = useState(opcionInicial ?? opciones?.[0]?.id);
  const actual = opciones?.find((o) => o.id === sel) ?? opciones?.[0] ?? {};
  const { id: _id, etiqueta: _etiqueta, ...cambios } = actual;

  const {
    titulo,
    icono,
    filas,
    codigo = "Codigo",
    descripcion = "Descripcion",
    columnas,
    barra,
    cols = 2,
    cargando,
    error,
    valor, // si lo pasás, reemplaza al valor grande
    detalle, // si lo pasás, reemplaza al texto de abajo
    sumar = true, // true: el valor grande es la suma de la última columna
    textoSuma, // texto bajo el valor grande cuando se suma
    tituloLista,
    posicion = true,
    acciones, // nodo propio entre el detalle y la lista (se ignora si hay opciones)
    accionesTitulo, // nodo propio arriba a la derecha
    onSeleccionar, // click en una fila
    seleccionado, // IDRepuesto de la fila marcada
    vistas, // vistas alternativas a la lista
    vista, // id de la vista elegida
    onVista, // (id) => void
  } = { ...base, ...cambios };

  const lista = Array.isArray(filas) ? filas : [];
  const primero = lista[0];
  const principal = columnas[columnas.length - 1];
  const fmtTitulo =
    principal.formatoTitulo ??
    principal.formatoLista ??
    principal.formato ??
    ((v) => v);
  const total = lista.reduce(
    (acc, f) => acc + Number(f[principal.campo] || 0),
    0,
  );

  const selector = opciones?.length ? (
    <SelectorPildoras
      opciones={opciones}
      valor={actual.id}
      onCambio={setSel}
      etiqueta={etiquetaSelector ?? titulo}
    />
  ) : (
    acciones
  );

  const idsAlternativas = vistas ? Object.keys(vistas) : [];
  const activa = idsAlternativas.includes(vista) ? vista : "lista";
  const Alternativa = activa === "lista" ? null : vistas[activa].Componente;
  const cabecera =
    idsAlternativas.length && onVista ? (
      <>
        {accionesTitulo}
        <SelectorVista
          opciones={opcionesVista(["lista", ...idsAlternativas])}
          valor={activa}
          onCambio={onVista}
        />
      </>
    ) : (
      accionesTitulo
    );

  return (
    <TarjetaMicro
      icono={icono}
      titulo={titulo}
      cols={cols}
      acciones={selector}
      accionesTitulo={cabecera}
      valor={
        valor ??
        (sumar
          ? fmtTitulo(total)
          : primero
            ? fmtTitulo(primero[principal.campo])
            : "—")
      }
      detalle={
        detalle !== undefined
          ? detalle
          : sumar
            ? (textoSuma ?? `Suma de los ${lista.length} primeros`)
            : primero
              ? [primero[codigo], primero[descripcion]]
                  .filter(Boolean)
                  .join(" · ")
              : null
      }
      cargando={cargando}
      error={error}
      vacio={!cargando && lista.length === 0}
      alto={
        typeof vistas?.[activa]?.alto === "function"
          ? vistas[activa].alto(lista.length)
          : vistas?.[activa]?.alto
      }
    >
      {Alternativa ? (
        <Suspense fallback={null}>
          <Alternativa
            filas={lista}
            codigo={codigo}
            descripcion={descripcion}
            columnas={columnas}
          />
        </Suspense>
      ) : (
        <ListaRanking
          key={actual.id}
          filas={lista}
          codigo={codigo}
          descripcion={descripcion}
          columnas={columnas}
          barra={barra}
          titulo={tituloLista}
          posicion={posicion}
          onSeleccionar={onSeleccionar}
          seleccionado={seleccionado}
        />
      )}
    </TarjetaMicro>
  );
}
