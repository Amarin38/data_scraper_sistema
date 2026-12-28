import { useState } from "react";
import { get, post, put } from "../../api/client.js";
import { mail_item_ep, proveedores_ep, resolucion_ep } from "../../constants.js";
import AreaTexto from "../controles/AreaTexto.jsx";
import Badge from "../controles/Badge.jsx";
import Boton from "../controles/Boton.jsx";
import Buscador from "../controles/Buscador.jsx";
import Campo from "../controles/Campo.jsx";
import CampoFecha from "../controles/CampoFecha.jsx";
import Formulario from "../controles/Formulario.jsx";
import Icono from "../controles/Icono.jsx";
import Bloque from "./Bloque.jsx";
import { erroresFechas, estadoMailItem } from "./formato.js";
import IconoMail from "./IconoMail.jsx";
import SelectorCodigo from "./SelectorCodigo.jsx";
import { useCodigos } from "./useCodigos.js";

const MAX_NOTAS = 2000;
const FECHAS = [
  ["FechaRecepcion", "Recepción"],
  ["FechaRetiroProveedor", "Retiro proveedor"],
  ["FechaEntregaProveedor", "Entrega proveedor"],
];

const buscarProveedores = (texto) =>
  get(proveedores_ep, { buscar: texto, limit: 200 });
const textoProveedor = (p) =>
  p.Codigo != null ? `${p.Codigo} · ${p.RazonSocial}` : p.RazonSocial;
const vacioANulo = (v) => (v === "" ? null : v);
const idsProveedores = (lista) =>
  lista
    .map((p) => p.IDProveedor)
    .sort((a, b) => a - b)
    .join(",");

function valoresDe(item) {
  const r = item.Resolucion;
  return {
    IDCodigo: String(r.IDCodigo),
    FechaRecepcion: r.FechaRecepcion ?? "",
    FechaRetiroProveedor: r.FechaRetiroProveedor ?? "",
    FechaEntregaProveedor: r.FechaEntregaProveedor ?? "",
    Motivo: r.Motivo ?? "",
  };
}

export default function FormResolucion({ item, onGuardado, onRecargar }) {
  const [form, setForm] = useState(() => valoresDe(item));
  const [proveedores, setProveedores] = useState(item.Proveedores);
  const { lista: codigos, porId } = useCodigos();
  const [estado, setEstado] = useState({
    guardando: false,
    enviando: false,
    error: null,
    guardado: false,
    enviado: false,
  });

  const base = valoresDe(item);
  const cambiado =
    Object.keys(base).some((k) => base[k] !== form[k]) ||
    idsProveedores(proveedores) !== idsProveedores(item.Proveedores);
  const errores = erroresFechas(form, item.FechaColocadoDesde);
  const ocupado = estado.guardando || estado.enviando;
  const puedeGuardar =
    cambiado && Object.keys(errores).length === 0 && !ocupado;
  // sin cambios manda (o reenvía) el mail; con cambios, solo si se pueden guardar
  // el mail al pañol solo sale con resolución (reconocida, no reconocida o anulada)
  const resuelto =
    !!porId.get(Number(form.IDCodigo)) &&
    porId.get(Number(form.IDCodigo)).Categoria !== "PENDIENTE";
  const puedeMandar = resuelto && !ocupado && (!cambiado || puedeGuardar);
  const mailEnviado = item.Resolucion.MailEnviado;
  const mail = estadoMailItem(item.Resolucion);

  function tocar() {
    setEstado((s) => ({ ...s, error: null, guardado: false, enviado: false }));
  }
  function ponerValor(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
    tocar();
  }
  const poner = (campo) => (valor) => ponerValor(campo, valor);

  function agregarProveedor(p) {
    setProveedores((lista) =>
      lista.some((x) => x.IDProveedor === p.IDProveedor)
        ? lista
        : [...lista, p],
    );
    tocar();
  }
  function quitarProveedor(id) {
    setProveedores((lista) => lista.filter((x) => x.IDProveedor !== id));
    tocar();
  }
  function descartar() {
    setForm(valoresDe(item));
    setProveedores(item.Proveedores);
    tocar();
  }

  // PUT de la resolución: devuelve el ítem nuevo o null si falló (el error queda en estado)
  async function guardarCambios() {
    setEstado((s) => ({ ...s, guardando: true, error: null, guardado: false, enviado: false }));
    try {
      const nuevo = await put(resolucion_ep(item.IDGarantiaItem), {
        Version: item.Resolucion.Version,
        IDCodigo: Number(form.IDCodigo),
        FechaRecepcion: vacioANulo(form.FechaRecepcion),
        FechaRetiroProveedor: vacioANulo(form.FechaRetiroProveedor),
        FechaEntregaProveedor: vacioANulo(form.FechaEntregaProveedor),
        Motivo: vacioANulo(form.Motivo.trim()),
        Proveedores: proveedores.map((p) => p.IDProveedor),
      });
      setForm(valoresDe(nuevo));
      setProveedores(nuevo.Proveedores);
      setEstado((s) => ({ ...s, guardando: false, guardado: true }));
      onGuardado(nuevo); // actualiza la versión, el badge y el resumen de la garantía
      return nuevo;
    } catch (err) {
      setEstado((s) => ({ ...s, guardando: false, error: err.message }));
      return null;
    }
  }

  async function guardar() {
    if (puedeGuardar) await guardarCambios();
  }

  // guarda (si hay cambios) y manda el mail del repuesto a la cabecera que lo cargó
  async function guardarYMandar() {
    if (!puedeMandar) return;
    const base = cambiado ? await guardarCambios() : item;
    if (!base) return;
    setEstado((s) => ({ ...s, enviando: true, error: null }));
    try {
      const nuevo = await post(mail_item_ep(item.IDGarantiaItem));
      onGuardado(nuevo); // el envío cambia la versión y la fecha del último mail
      setEstado((s) => ({ ...s, enviando: false, enviado: true }));
    } catch (err) {
      const previo = cambiado ? "Guardado, pero el mail no salió: " : "";
      setEstado((s) => ({ ...s, enviando: false, error: previo + err.message }));
      // el servidor registró el fallo (sin cambiar la versión): el ícono pasa a rojo
      onGuardado({
        ...base,
        Resolucion: { ...base.Resolucion, MailError: err.message },
      });
    }
  }

  return (
    <Formulario className="gar-form-resolucion" onEnviar={guardar}>
      <Bloque titulo="Resolución" clase="gar-area-resolucion">
        <SelectorCodigo
          codigos={codigos}
          valor={form.IDCodigo}
          actual={base.IDCodigo}
          onCambio={(v) => ponerValor("IDCodigo", v)}
        />
      </Bloque>

      <Bloque titulo="Información de la garantía" clase="gar-area-info">
        <div className="campos gar-campos gar-campos-info">
          {FECHAS.map(([campo, titulo]) => (
            <CampoFecha
              key={campo}
              titulo={titulo}
              valor={form[campo]}
              error={errores[campo]}
              onCommit={poner(campo)}
            />
          ))}

          <Campo titulo="Proveedores" clase="gar-completo" elemento="div">
            <Buscador
              buscar={buscarProveedores}
              texto={textoProveedor}
              clave={(p) => p.IDProveedor}
              inicial={proveedores}
              seleccion={new Set(proveedores.map((p) => p.IDProveedor))}
              onAlternar={(p, marcado) =>
                marcado ? quitarProveedor(p.IDProveedor) : agregarProveedor(p)
              }
              placeholder="Buscar por nombre o código"
            />
            {proveedores.length > 0 && (
              <span className="chips">
                {proveedores.map((p) => (
                  <Badge
                    key={p.IDProveedor}
                    onQuitar={() => quitarProveedor(p.IDProveedor)}
                    etiquetaQuitar={`Quitar ${p.RazonSocial}`}
                  >
                    {textoProveedor(p)}
                  </Badge>
                ))}
              </span>
            )}
          </Campo>

          <AreaTexto
            titulo="Motivo (lo ve el pañol)"
            clase="gar-completo"
            valor={form.Motivo}
            onCambio={poner("Motivo")}
            maxLargo={MAX_NOTAS}
            contador
            placeholder="Por qué se resolvió así. Lo ve la cabecera que cargó la garantía."
          />
        </div>
      </Bloque>

      <div className="gar-acciones gar-area-acciones">
        <span className="gar-izq">
          {estado.error && <Badge tono="mal">{estado.error}</Badge>}
          {!estado.error && cambiado && <Badge tono="aviso">Cambios sin guardar</Badge>}
          {!estado.error && !cambiado && estado.enviado && (
            <Badge tono="ok">Mail enviado</Badge>
          )}
          {!estado.error && !cambiado && estado.guardado && !estado.enviado && (
            <Badge tono="ok">Guardado</Badge>
          )}
          <span className="gar-mail-estado">
            <IconoMail estado={mail.estado} titulo={mail.titulo} />
            {mail.estado === "pend" ? "Mail sin enviar" : mail.titulo}
          </span>
        </span>
        {estado.error && <Boton onClick={onRecargar}>Recargar</Boton>}
        <Boton onClick={descartar} disabled={!cambiado || ocupado}>
          Descartar
        </Boton>
        <Boton
          icono={<Icono nombre="enviar" />}
          onClick={guardarYMandar}
          disabled={!puedeMandar}
          title={
            resuelto
              ? "Le manda este repuesto por mail a la cabecera que lo cargó"
              : "Se puede mandar cuando el repuesto deja de estar pendiente"
          }
        >
          {estado.enviando
            ? "Enviando…"
            : cambiado
              ? "Guardar y mandar mail"
              : mailEnviado
                ? "Reenviar mail"
                : "Mandar mail"}
        </Boton>
        <Boton type="submit" variante="principal" disabled={!puedeGuardar}>
          {estado.guardando ? "Guardando…" : "Guardar"}
        </Boton>
      </div>
    </Formulario>
  );
}
