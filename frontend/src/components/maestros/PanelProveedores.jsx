import { useEffect, useState } from "react";
import { borrar, get, patch, post } from "../../api/client.js";
import { maestros_ep } from "../../constants.js";
import BadgeActivo from "../controles/BadgeActivo.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import Boton from "../controles/Boton.jsx";
import BotonBorrar from "../controles/BotonBorrar.jsx";
import CampoTexto from "../controles/CampoTexto.jsx";
import Desplegable from "../controles/Desplegable.jsx";
import Icono from "../controles/Icono.jsx";
import Paginacion from "../controles/Paginacion.jsx";
import { formatearTelefono } from "../controles/validacion.js";
import EditorMaestro from "./EditorMaestro.jsx";
import { fechaCorta, oGuion } from "./formato.js";
import { useListado } from "./useListado.js";

const RUTA = `${maestros_ep}/proveedores`;
const POR_PAGINA = 50;
const ESTADOS = [
  ["", "Todos"],
  ["true", "Activos"],
  ["false", "Inactivos"],
];
const CAMPOS = [
  { campo: "Codigo", etiqueta: "Código", tipo: "numero", largo: 9, min: 1 },
  {
    campo: "CUIT",
    etiqueta: "CUIT",
    largo: 13,
    formato: "cuit",
    mascara: "cuit",
    inputMode: "numeric",
  },
  {
    campo: "RazonSocial",
    etiqueta: "Razón social",
    requerido: true,
    largo: 120,
    mascara: "mayusculas",
    ancho: true,
  },
  { campo: "Localidad", etiqueta: "Localidad", largo: 60, mascara: "mayusculas" },
  {
    campo: "Telefono",
    etiqueta: "Teléfono",
    largo: 20,
    formato: "telefono",
    mascara: "telefono",
    inputMode: "tel",
  },
  {
    campo: "Mail",
    etiqueta: "Mail",
    largo: 100,
    formato: "mail",
    tipoInput: "email",
    ancho: true,
  },
  { campo: "Activo", etiqueta: "Activo", tipo: "si_no", defecto: true },
];

export default function PanelProveedores() {
  const [texto, setTexto] = useState("");
  const [buscar, setBuscar] = useState("");
  const [activo, setActivo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [editando, setEditando] = useState(null); // null | "nuevo" | proveedor
  const [aviso, setAviso] = useState(null);
  const [sugerido, setSugerido] = useState(null); // código para el alta: el más alto + 1

  // espera 300 ms al escribir antes de buscar
  useEffect(() => {
    const t = setTimeout(() => {
      setBuscar(texto.trim());
      setPagina(1);
    }, 300);
    return () => clearTimeout(t);
  }, [texto]);

  const { datos, error, cargando, recargar } = useListado(RUTA, {
    buscar,
    activo,
    page: pagina,
    limit: POR_PAGINA,
  });
  const paginas = Math.max(1, Math.ceil((datos?.total ?? 0) / POR_PAGINA));
  const campos = CAMPOS.map((c) => (c.campo === "Codigo" ? { ...c, defecto: sugerido } : c));

  async function nuevo() {
    try {
      setSugerido((await get(`${RUTA}/siguiente-codigo`)).Codigo);
    } catch {
      setSugerido(null); // sin sugerencia: se carga a mano
    }
    setEditando("nuevo");
  }

  async function guardar(cuerpo) {
    if (editando === "nuevo") await post(RUTA, cuerpo);
    else await patch(`${RUTA}/${editando.IDProveedor}`, cuerpo);
    setAviso(editando === "nuevo" ? "Proveedor creado" : "Proveedor guardado");
    setEditando(null);
    recargar();
  }

  async function alternar(p) {
    try {
      await patch(`${RUTA}/${p.IDProveedor}`, { Activo: !p.Activo });
      setAviso(`${p.RazonSocial} ${p.Activo ? "desactivado" : "activado"}`);
      recargar();
    } catch (e) {
      setAviso(e.message);
    }
  }

  async function borrarProveedor(p) {
    try {
      await borrar(`${RUTA}/${p.IDProveedor}`);
      setAviso(`${p.RazonSocial} borrado`);
      recargar();
    } catch (e) {
      setAviso(e.message);
    }
  }

  return (
    <Tarjeta
      titulo="Proveedores"
      estado={aviso ?? (datos ? `${datos.total.toLocaleString("es-AR")} proveedores` : null)}
      error={error}
      listo={!!datos}
      cargando={cargando}
      onActualizar={recargar}
      acciones={
        <Boton
          chico
          variante="principal"
          icono={<Icono nombre="mas" />}
          disabled={!datos}
          onClick={nuevo}
        >
          Nuevo proveedor
        </Boton>
      }
    >
      {() => (
        <div className="maestros-col">
          <div className="maestros-barra">
            <CampoTexto
              titulo="Buscar"
              tipo="search"
              clase="maestros-buscar"
              valor={texto}
              onCambio={setTexto}
              placeholder="Código o razón social"
              maxLength={120}
            />
            <Desplegable
              titulo="Estado"
              valor={activo}
              onCambio={(v) => {
                setActivo(v);
                setPagina(1);
              }}
              opciones={ESTADOS}
            />
          </div>

          <TablaSimple
            clave={(p) => p.IDProveedor}
            filas={datos.items}
            columnas={[
              { titulo: "Código", render: (p) => oGuion(p.Codigo) },
              { titulo: "Razón social", clase: "crece", render: (p) => p.RazonSocial },
              { titulo: "CUIT", render: (p) => oGuion(p.CUIT) },
              { titulo: "Localidad", render: (p) => oGuion(p.Localidad) },
              { titulo: "Mail", render: (p) => oGuion(p.Mail) },
              {
                titulo: "Teléfono",
                render: (p) =>
                  oGuion(p.Telefono && (formatearTelefono(p.Telefono, { local: true }) ?? p.Telefono)),
              },
              { titulo: "Estado", render: (p) => <BadgeActivo activo={p.Activo} /> },
              { titulo: "Actualizado", render: (p) => fechaCorta(p.FechaActualizado) },
              {
                titulo: "",
                clase: "acciones",
                render: (p) => (
                  <span className="maestros-acciones">
                    <Boton chico icono={<Icono nombre="editar" />} onClick={() => setEditando(p)}>
                      Editar
                    </Boton>
                    <Boton chico onClick={() => alternar(p)}>
                      {p.Activo ? "Desactivar" : "Activar"}
                    </Boton>
                    <BotonBorrar onConfirmar={() => borrarProveedor(p)} />
                  </span>
                ),
              },
            ]}
          />

          <Paginacion
            modo="offset"
            pagina={pagina - 1}
            totalPaginas={paginas}
            total={datos.total}
            onAnterior={() => setPagina((n) => n - 1)}
            onSiguiente={() => setPagina((n) => n + 1)}
            onIr={(n) => setPagina(n + 1)}
          />

          {editando && (
            <EditorMaestro
              key={editando === "nuevo" ? "nuevo" : editando.IDProveedor}
              titulo={
                editando === "nuevo"
                  ? "Nuevo proveedor"
                  : `Editar ${editando.Codigo ?? ""} · ${editando.RazonSocial}`
              }
              campos={campos}
              inicial={editando === "nuevo" ? null : editando}
              onGuardar={guardar}
              onCancelar={() => setEditando(null)}
            />
          )}
        </div>
      )}
    </Tarjeta>
  );
}
