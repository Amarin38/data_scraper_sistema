import { useCallback, useEffect, useMemo, useState } from "react";
import { get, getCacheado, post } from "../../api/client.js";
import {
  cabeceras_ep,
  comparador_exportar_ep,
  comparador_repuestos_ids_ep,
  comparador_tabla_ep,
  conjuntos_ep,
  fecha_hoy,
  fmt_numero,
  movimientos_ep,
} from "../../constants.js";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import Mensaje from "../controles/Mensaje.jsx";
import { FILTRO_BUSCAR, separarBusqueda } from "../grafico/busqueda.js";
import Filtros from "../grafico/Filtros.jsx";
import { columnasFicha } from "../tabla/columnasFicha.jsx";
import Tabla from "../tabla/Tabla.jsx";
import SelectorRepuestos from "./SelectorRepuestos.jsx";

const CLAVE = "comparador-sel";
const MAX_CHIPS = 10;

// selección = [[IDRepuesto, código | null]]
const leerGuardados = () => {
  try {
    const v = JSON.parse(sessionStorage.getItem(CLAVE));
    return Array.isArray(v)
      ? v.filter((p) => Array.isArray(p) && Number.isInteger(p[0]))
      : [];
  } catch {
    return [];
  }
};

// por defecto, un año hacia atrás
const haceUnAnio = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
};

// fuera del componente: `Tabla` vuelve a pedir si cambia la identidad de `datosTabla`
const getCabeceras = () => getCacheado(cabeceras_ep);
const getConjuntos = () => getCacheado(conjuntos_ep);
const getMovimientos = () => getCacheado(movimientos_ep);
const getFichas = (p) =>
  post(comparador_tabla_ep, {
    ids: p.ids,
    fecha_desde: p.fecha_desde,
    fecha_hasta: p.fecha_hasta,
    deposito: p.deposito,
    movimiento: p.movimiento,
    interno: p.interno,
    limit: p.limit,
    cursor_valor: p.cursor_valor,
    cursor_id: p.cursor_id,
  });

const exportar = {
  ruta: comparador_exportar_ep,
  nombre: "comparador_fichas",
  params: () => ({}),
  cuerpo: (f) => f,
};

// Desde, Hasta, Interno, Cabecera y Movimiento filtran la tabla;
// Repuesto, Conjunto y Solo críticos solo sirven para "Agregar por filtros".
const FILTROS = [
  {
    tipo: "fecha",
    campo: "fecha_desde",
    etiqueta: "Desde",
    porDefecto: haceUnAnio,
  },
  {
    tipo: "fecha",
    campo: "fecha_hasta",
    etiqueta: "Hasta",
    porDefecto: () => fecha_hoy(),
  },
  FILTRO_BUSCAR,
  {
    tipo: "select",
    campo: "conjunto",
    etiqueta: "Conjunto",
    placeholder: "Todos",
    opciones: getConjuntos,
  },
  { tipo: "check", campo: "critico", etiqueta: "Solo críticos" },
  {
    tipo: "numeric",
    campo: "interno",
    etiqueta: "Interno",
    placeholder: "Buscar...",
  },
  {
    tipo: "select",
    campo: "deposito",
    etiqueta: "Cabecera",
    placeholder: "Todas",
    opciones: getCabeceras,
  },
  {
    tipo: "select",
    campo: "movimiento",
    etiqueta: "Movimientos",
    placeholder: "Todos",
    opciones: getMovimientos,
  },
];

export default function VistaTabla() {
  const [sel, setSel] = useState(leerGuardados);
  const [filtros, setFiltros] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null); // { tono, texto }

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify(sel));
    } catch {
      /* sin almacenamiento: la selección no sobrevive a recargar */
    }
  }, [sel]);

  const ids = useMemo(() => sel.map((p) => p[0]), [sel]);
  const desde = filtros?.fecha_desde;
  const hasta = filtros?.fecha_hasta;
  const deposito = filtros?.deposito;
  const movimiento = filtros?.movimiento;
  const interno = filtros?.interno;
  const rangoMal = Boolean(desde && hasta && hasta < desde);

  // solo cambia con la selección y los filtros de la tabla
  const filtrosTabla = useMemo(() => {
    if (!filtros || !ids.length || rangoMal) return null;
    return {
      ids,
      fecha_desde: desde || null,
      fecha_hasta: hasta || null,
      deposito: deposito || null,
      movimiento: movimiento || null,
      interno: interno ? Number(interno) : null,
    };
  }, [filtros, ids, desde, hasta, deposito, movimiento, interno, rangoMal]);

  const agregar = useCallback((rep) => {
    setSel((a) =>
      a.some((p) => p[0] === rep.IDRepuesto)
        ? a
        : [...a, [rep.IDRepuesto, rep.Codigo ?? null, rep.Descripcion]],
    );
  }, []);
  const quitar = useCallback((id) => {
    setSel((a) => a.filter((p) => p[0] !== id));
  }, []);

  async function agregarPorFiltros() {
    const { buscar, conjunto, critico } = filtros;
    setOcupado(true);
    setAviso(null);
    try {
      const nuevos = await get(
        comparador_repuestos_ids_ep,
        separarBusqueda({ buscar, conjunto, critico }),
      );
      const conocidos = new Set(ids);
      const faltan = nuevos.filter((id) => !conocidos.has(id));
      setSel((a) => [...a, ...faltan.map((id) => [id, null])]);
      setAviso(
        faltan.length
          ? {
              tono: "ok",
              texto: `Se agregaron ${fmt_numero(faltan.length, { corto: false })}`,
            }
          : { tono: "neutro", texto: "No hay repuestos nuevos para agregar" },
      );
    } catch (e) {
      setAviso({ tono: "mal", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="comparador-col">
      <Filtros config={FILTROS} onCambio={setFiltros} />

      <div className="comparador-acciones">
        <SelectorRepuestos
          ids={ids}
          elegidos={sel
            .filter((p) => p[2])
            .map(([IDRepuesto, Codigo, Descripcion]) => ({ IDRepuesto, Codigo, Descripcion }))}
          onAgregar={agregar}
          onQuitar={quitar}
        />
        <Boton
          onClick={agregarPorFiltros}
          disabled={ocupado || !filtros}
          title="Agrega todos los repuestos que coinciden con Repuesto, Conjunto y Solo críticos"
        >
          {ocupado ? "Agregando…" : "Agregar por filtros"}
        </Boton>
        <Boton
          variante="peligro"
          onClick={() => {
            setSel([]);
            setAviso(null);
          }}
          disabled={!ids.length}
        >
          Quitar todos
        </Boton>
        {ids.length > MAX_CHIPS && (
          <Badge tono="neutro">
            {fmt_numero(ids.length, { corto: false })} repuestos elegidos
          </Badge>
        )}
        {aviso && <Badge tono={aviso.tono}>{aviso.texto}</Badge>}
      </div>

      {ids.length > 0 && ids.length <= MAX_CHIPS && (
        <div className="chips">
          {sel.map(([id, codigo]) => (
            <Badge
              key={id}
              tono="neutro"
              onQuitar={() => quitar(id)}
              etiquetaQuitar={`Quitar ${codigo ?? id}`}
            >
              {codigo ?? `#${id}`}
            </Badge>
          ))}
        </div>
      )}

      <div className="comparador-tabla">
        {ids.length === 0 ? (
          <Mensaje tipo="vacio">
            Agregá repuestos de a uno o por filtros para comparar sus fichas.
          </Mensaje>
        ) : rangoMal ? (
          <Mensaje tipo="vacio">
            Revisá las fechas: «Hasta» no puede ser anterior a «Desde».
          </Mensaje>
        ) : (
          <Tabla
            datosTabla={getFichas}
            columnas={columnasFicha}
            filtros={filtrosTabla}
            ordenCol="FechaMov"
            pkFila="IDFichaStock"
            paginacion="cursor"
            exportar={exportar}
          />
        )}
      </div>
    </div>
  );
}
