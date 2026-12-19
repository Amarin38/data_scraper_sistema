import { useState } from "react";
import { borrar, patch, post } from "../../api/client.js";
import { maestros_ep } from "../../constants.js";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import Boton from "../controles/Boton.jsx";
import BotonBorrar from "../controles/BotonBorrar.jsx";
import Desplegable from "../controles/Desplegable.jsx";
import Icono from "../controles/Icono.jsx";
import EditorMaestro from "./EditorMaestro.jsx";
import { fechaCorta, oGuion } from "./formato.js";
import { useListado } from "./useListado.js";

const RUTA = `${maestros_ep}/lineas`;

export default function PanelLineas() {
  const [cabecera, setCabecera] = useState("");
  const { datos, error, cargando, recargar } = useListado(RUTA, { cabecera });
  const { datos: cabeceras } = useListado(`${maestros_ep}/cabeceras`);
  const [editando, setEditando] = useState(null); // null | "nuevo" | línea
  const [aviso, setAviso] = useState(null);

  const filtroCabeceras = (cabeceras ?? []).map((c) => [
    c.IDCabecera,
    c.Activa ? c.Nombre : `${c.Nombre} (inactiva)`,
  ]);
  // en el editor: las activas, más la actual si se edita una línea de una cabecera inactiva
  const opcionesEditor = (cabeceras ?? [])
    .filter((c) => c.Activa || c.IDCabecera === editando?.IDCabecera)
    .map((c) => [c.IDCabecera, c.Nombre]);

  const campos = [
    { campo: "Numero", etiqueta: "Línea", requerido: true, largo: 10, mascara: "mayusculas" },
    {
      campo: "IDCabecera",
      etiqueta: "Cabecera",
      tipo: "opciones",
      opciones: opcionesEditor,
      numerico: true,
      requerido: true,
      defecto: cabecera,
    },
    { campo: "Cantidad", etiqueta: "Coches", tipo: "numero", largo: 9, ancho: true },
    { campo: "InternosDesde", etiqueta: "Internos desde", tipo: "numero", largo: 9 },
    {
      campo: "InternosHasta",
      etiqueta: "Internos hasta",
      tipo: "numero",
      largo: 9,
      validar: (v, valores) =>
        valores.InternosDesde && Number(v) < Number(valores.InternosDesde)
          ? "Menor que «desde»"
          : null,
    },
  ];

  async function guardar(cuerpo) {
    if (editando === "nuevo") await post(RUTA, cuerpo);
    else await patch(`${RUTA}/${editando.IDLinea}`, cuerpo);
    setAviso(`Línea ${cuerpo.Numero ?? editando.Numero} guardada`);
    setEditando(null);
    recargar();
  }

  async function borrarLinea(l) {
    try {
      await borrar(`${RUTA}/${l.IDLinea}`);
      setAviso(`Línea ${l.Numero} de ${l.Cabecera} borrada`);
      recargar();
    } catch (e) {
      setAviso(e.message);
    }
  }

  const coches = datos?.reduce((s, l) => s + (l.Cantidad ?? 0), 0) ?? 0;

  return (
    <Tarjeta
      titulo="Líneas"
      estado={
        aviso ??
        (datos ? `${datos.length} líneas · ${coches.toLocaleString("es-AR")} coches` : null)
      }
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
          onClick={() => setEditando("nuevo")}
        >
          Nueva línea
        </Boton>
      }
    >
      {() => (
        <div className="maestros-col">
          <div className="maestros-barra">
            <Desplegable
              titulo="Cabecera"
              valor={cabecera}
              onCambio={setCabecera}
              opciones={filtroCabeceras}
              vacio="Todas"
            />
          </div>

          <TablaSimple
            clave={(l) => l.IDLinea}
            filas={datos}
            columnas={[
              { titulo: "Cabecera", clase: "crece", render: (l) => l.Cabecera },
              { titulo: "Línea", render: (l) => l.Numero },
              { titulo: "Coches", render: (l) => oGuion(l.Cantidad) },
              { titulo: "Internos desde", render: (l) => oGuion(l.InternosDesde) },
              { titulo: "Internos hasta", render: (l) => oGuion(l.InternosHasta) },
              { titulo: "Actualizado", render: (l) => fechaCorta(l.FechaActualizado) },
              {
                titulo: "",
                clase: "acciones",
                render: (l) => (
                  <span className="maestros-acciones">
                    <Boton chico icono={<Icono nombre="editar" />} onClick={() => setEditando(l)}>
                      Editar
                    </Boton>
                    <BotonBorrar onConfirmar={() => borrarLinea(l)} />
                  </span>
                ),
              },
            ]}
          />

          {editando && (
            <EditorMaestro
              key={editando === "nuevo" ? "nuevo" : editando.IDLinea}
              titulo={
                editando === "nuevo"
                  ? "Nueva línea"
                  : `Editar línea ${editando.Numero} · ${editando.Cabecera}`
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
