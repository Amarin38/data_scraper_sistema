import { useEffect, useMemo, useState } from "react";
import { get, post } from "../../api/client.js";
import AreaTexto from "../../components/controles/AreaTexto.jsx";
import Badge from "../../components/controles/Badge.jsx";
import Boton from "../../components/controles/Boton.jsx";
import CampoBuscar from "../../components/controles/CampoBuscar.jsx";
import CampoFecha from "../../components/controles/CampoFecha.jsx";
import CampoNumero from "../../components/controles/CampoNumero.jsx";
import CampoTexto from "../../components/controles/CampoTexto.jsx";
import Formulario from "../../components/controles/Formulario.jsx";
import Icono from "../../components/controles/Icono.jsx";
import Pestanas from "../../components/controles/Pestanas.jsx";
import { FILTRO_ESTADO } from "../../components/garantias/filtros.js";
import { haceAnios, nuevaClave } from "../../components/garantias/formato.js";
import IconoResolucion from "../../components/garantias/IconoResolucion.jsx";
import ListaGarantias from "../../components/garantias/ListaGarantias.jsx";
import Filtros from "../../components/grafico/Filtros.jsx";
import { garantias_ep, garantias_repuestos_ep } from "../../constants.js";

// filtros de "Mis garantías" (en palabras del pañol)
const FILTROS_MIS = [
  {
    tipo: "texto",
    campo: "id",
    etiqueta: "N° garantía",
    placeholder: "Buscar…",
  },
  { tipo: "texto", campo: "item", etiqueta: "N° ítem", placeholder: "Buscar…" },
  {
    tipo: "texto",
    campo: "id_viejo",
    etiqueta: "ID viejo",
    placeholder: "Buscar…",
  },
  {
    tipo: "texto",
    campo: "repuesto",
    etiqueta: "Repuesto",
    placeholder: "Código o descripción",
  },
  {
    tipo: "texto",
    campo: "legajo",
    etiqueta: "Legajo",
    placeholder: "Buscar…",
  },
  FILTRO_ESTADO,
];
const ESPERA_FILTROS = 300; // Filtros avisa en cada tecla: se pide cuando se deja de escribir
// campos de "Mis garantías" que se escriben: esos esperan; estado y la primera carga van al instante
const TEXTOS_MIS = new Set(["id_viejo", "id", "item", "repuesto", "legajo"]);
const numero = (v) => (/^\d+$/.test(v.trim()) ? v.trim() : ""); // si no es número, el filtro no va

const VISTAS = [
  ["nueva", "Nueva garantía"],
  ["mis", "Mis garantías"],
];
const MAX_FALLA = 1000;
const MAX_LEGAJO = 10;
const DURACION_AVISO = 10_000; // ms que queda a la vista el cartel de enviada (igual que en garantias.css)

const buscarRepuestos = (texto) =>
  get(garantias_repuestos_ep, { buscar: texto });
const textoRepuesto = (r) => `${r.Codigo} · ${r.Descripcion}`;

const itemVacio = () => ({
  uid: nuevaClave(),
  repuesto: null,
  Cantidad: "1",
  Linea: "",
  Interno: "",
  FechaColocadoDesde: "",
  FechaColocadoHasta: "",
  Detalle: "",
});

// mismos topes que la API (GarantiaItemIn); Interno y Línea: integer de Postgres
const MAX_CANTIDAD = 100_000;
const MAX_ENTERO = 2_147_483_647;
const ANIOS_COLOCACION = 2; // la fecha de colocación puede ir hasta 2 años atrás

function Paso({ numero, titulo, ayuda, children }) {
  return (
    <section className="gar-paso">
      <header className="gar-paso-cab">
        <span className="gar-paso-num">{numero}</span>
        <div>
          <h3>{titulo}</h3>
          {ayuda && <p>{ayuda}</p>}
        </div>
      </header>
      <div className="gar-paso-cuerpo">{children}</div>
    </section>
  );
}

export default function CargarGarantiaPage() {
  const [vista, setVista] = useState("nueva");
  const [legajo, setLegajo] = useState("");
  const [items, setItems] = useState(() => [itemVacio()]);
  const [clave, setClave] = useState(nuevaClave); // una por envío: un reintento no duplica
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);
  const [enviada, setEnviada] = useState(null); // N° de la última garantía enviada
  const [version, setVersion] = useState(0);
  const [valoresMis, setValoresMis] = useState(null);
  const [establesMis, setEstablesMis] = useState(null);
  useEffect(() => {
    if (!valoresMis || valoresMis === establesMis) return;
    const tipeo =
      establesMis !== null &&
      Object.keys(valoresMis).some(
        (k) => TEXTOS_MIS.has(k) && valoresMis[k] !== establesMis[k],
      );
    const t = setTimeout(() => setEstablesMis(valoresMis), tipeo ? ESPERA_FILTROS : 0);
    return () => clearTimeout(t);
  }, [valoresMis, establesMis]);
  const filtrosMis = useMemo(
    () =>
      establesMis && {
        ...establesMis,
        id: numero(establesMis.id),
        item: numero(establesMis.item),
        id_viejo: numero(establesMis.id_viejo),
        repuesto: establesMis.repuesto.trim(),
        legajo: establesMis.legajo.trim(),
        mias: true,
        version,
      },
    [establesMis, version],
  );

  useEffect(() => {
    if (!enviada) return;
    const t = setTimeout(() => setEnviada(null), DURACION_AVISO);
    return () => clearTimeout(t);
  }, [enviada]);

  const minimo = haceAnios(ANIOS_COLOCACION);

  const ponerItem = (uid, campo, valor) => {
    setItems((lista) =>
      lista.map((i) => (i.uid === uid ? { ...i, [campo]: valor } : i)),
    );
    setError(null);
  };
  const quitarItem = (uid) =>
    setItems((lista) =>
      lista.length > 1 ? lista.filter((i) => i.uid !== uid) : lista,
    );

  // el Formulario solo llama si todos los campos están bien (mismas reglas que el backend)
  async function enviar() {
    setEnviando(true);
    setError(null);
    try {
      const garantia = await post(garantias_ep, {
        ClaveEnvio: clave,
        Legajo: legajo.trim(),
        Items: items.map((i) => ({
          IDRepuesto: i.repuesto.IDRepuesto,
          Cantidad: Number(i.Cantidad),
          Linea: Number(i.Linea),
          Interno: Number(i.Interno),
          FechaColocadoDesde: i.FechaColocadoDesde,
          FechaColocadoHasta: i.FechaColocadoHasta || null,
          Detalle: i.Detalle.trim(),
        })),
      });
      setEnviada(garantia.IDGarantia);
      setLegajo("");
      setItems([itemVacio()]);
      setClave(nuevaClave()); // remonta el formulario: sin errores a la vista
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const cantidad = items.length;
  const plural = cantidad === 1 ? "repuesto" : "repuestos";

  return (
    <div className="pagina">
      <div className="filtros admin-barra">
        <div className="admin-grupo">
          <Pestanas
            opciones={VISTAS}
            valor={vista}
            onCambio={setVista}
            etiqueta="Vista"
          />
        </div>
      </div>

      {vista === "mis" ? (
        <>
          <Filtros config={FILTROS_MIS} onCambio={setValoresMis} />
          <ListaGarantias filtros={filtrosMis} />
        </>
      ) : (
        <Formulario key={clave} className="contenido gar-marco" onEnviar={enviar}>
          <div className="gar-lista">
            {enviada && (
              <div key={enviada} className="gar-exito" role="status">
                <IconoResolucion icono="ok" clase="gar-exito-icono" />
                <div className="gar-exito-texto">
                  <strong>Garantía N° {enviada} enviada</strong>
                  <span>
                    En "Mis garantías" vas a ver la respuesta de cada repuesto.
                  </span>
                </div>
                <Boton onClick={() => setVista("mis")}>Ver en Mis garantías</Boton>
                <Boton
                  variante="sutil"
                  icono={<Icono nombre="cerrar" />}
                  aria-label="Cerrar aviso"
                  title="Cerrar aviso"
                  onClick={() => setEnviada(null)}
                />
              </div>
            )}

            <Paso numero={1} titulo="¿Quién envía?">
              <div className="campos gar-paso-legajo">
                <CampoTexto
                  titulo="Legajo"
                  valor={legajo}
                  onCambio={(v) => {
                    setLegajo(v);
                    setError(null);
                  }}
                  requerido
                  maxLargo={MAX_LEGAJO}
                  mascara="mayusculas"
                  placeholder="Ej. T332"
                />
              </div>
            </Paso>

            <Paso
              numero={2}
              titulo="¿Qué repuestos van a garantía?"
              ayuda="Uno por repuesto; podés agregar varios en el mismo envío. Todo es obligatorio, menos «Colocado hasta»."
            >
              {items.map((i, n) => (
                <section key={i.uid} className="gar-seccion">
                  <header className="gar-seccion-cab">
                    <span className="gar-codigo">Repuesto {n + 1}</span>
                    <span className="gar-desc">
                      {i.repuesto ? textoRepuesto(i.repuesto) : ""}
                    </span>
                    <Boton
                      chico
                      variante="peligro"
                      clase="gar-quitar-repuesto"
                      icono={<Icono nombre="borrar" />}
                      title="Quitar repuesto"
                      disabled={cantidad === 1}
                      onClick={() => quitarItem(i.uid)}
                    >
                      Quitar
                    </Boton>
                  </header>

                  <div className="campos gar-campos gar-campos-carga">
                    <CampoBuscar
                      titulo="Repuesto"
                      clase="gar-carga-repuesto"
                      valor={i.repuesto}
                      onCambio={(r) => ponerItem(i.uid, "repuesto", r)}
                      buscar={buscarRepuestos}
                      texto={textoRepuesto}
                      placeholder="Código (11.248) o descripción"
                      requerido
                    />
                    <CampoNumero
                      titulo="Cantidad"
                      valor={i.Cantidad}
                      onCambio={(v) => ponerItem(i.uid, "Cantidad", v)}
                      requerido
                      min={1}
                      max={MAX_CANTIDAD}
                      maxDigitos={6}
                    />
                    <CampoNumero
                      titulo="Interno"
                      valor={i.Interno}
                      onCambio={(v) => ponerItem(i.uid, "Interno", v)}
                      requerido
                      min={1}
                      max={MAX_ENTERO}
                      maxDigitos={10}
                      placeholder="Ej. 4515"
                    />
                    <CampoNumero
                      titulo="Línea"
                      valor={i.Linea}
                      onCambio={(v) => ponerItem(i.uid, "Linea", v)}
                      requerido
                      min={1}
                      max={MAX_ENTERO}
                      maxDigitos={10}
                      placeholder="Ej. 106"
                    />
                    <CampoFecha
                      titulo="Colocado desde"
                      valor={i.FechaColocadoDesde}
                      min={minimo}
                      onCommit={(v) => ponerItem(i.uid, "FechaColocadoDesde", v)}
                      requerido
                    />
                    <CampoFecha
                      titulo="Colocado hasta"
                      valor={i.FechaColocadoHasta}
                      min={i.FechaColocadoDesde || minimo}
                      onCommit={(v) => ponerItem(i.uid, "FechaColocadoHasta", v)}
                    />
                    <AreaTexto
                      titulo="Falla"
                      clase="gar-completo"
                      valor={i.Detalle}
                      onCambio={(v) => ponerItem(i.uid, "Detalle", v)}
                      requerido
                      maxLargo={MAX_FALLA}
                      contador
                      placeholder="Qué falla, cuándo empezó, qué se probó…"
                    />
                  </div>
                </section>
              ))}

              <Boton
                clase="gar-agregar"
                icono={<Icono nombre="mas" />}
                onClick={() => setItems((l) => [...l, itemVacio()])}
              >
                Agregar otro repuesto
              </Boton>
            </Paso>

            <Paso
              numero={3}
              titulo="Revisar y enviar"
              ayuda={`Vas a enviar ${cantidad} ${plural}:`}
            >
              <div className="chips">
                {items.map((i, n) => (
                  <Badge key={i.uid} tono={i.repuesto ? "neutro" : "aviso"}>
                    {i.repuesto
                      ? textoRepuesto(i.repuesto)
                      : `Repuesto ${n + 1}: sin elegir`}
                  </Badge>
                ))}
              </div>
              <div className="gar-acciones">
                <span className="gar-izq">
                  {error && <Badge tono="mal">{error}</Badge>}
                </span>
                <Boton
                  type="submit"
                  variante="principal"
                  icono={<Icono nombre="enviar" />}
                  disabled={enviando}
                >
                  {enviando
                    ? "Enviando…"
                    : `Enviar garantía (${cantidad} ${plural})`}
                </Boton>
              </div>
            </Paso>
          </div>
        </Formulario>
      )}
    </div>
  );
}
