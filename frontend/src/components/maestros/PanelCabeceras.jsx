import { useState } from "react";
import { patch, post } from "../../api/client.js";
import { maestros_ep } from "../../constants.js";
import BadgeActivo from "../controles/BadgeActivo.jsx";
import TablaSimple from "../controles/TablaSimple.jsx";
import Tarjeta from "../controles/Tarjeta.jsx";
import Boton from "../controles/Boton.jsx";
import Icono from "../controles/Icono.jsx";
import EditorMaestro from "./EditorMaestro.jsx";
import { fechaCorta, oGuion } from "./formato.js";
import { useListado } from "./useListado.js";

const RUTA = `${maestros_ep}/cabeceras`;
const CAMPOS = [
  { campo: "Nombre", etiqueta: "Nombre", requerido: true, largo: 40, mascara: "mayusculas", ancho: true },
  { campo: "Deposito", etiqueta: "Depósito", tipo: "numero", largo: 5, max: 32767 },
  { campo: "Interno", etiqueta: "Interno", tipo: "numero", largo: 9 },
  { campo: "CochesTotales", etiqueta: "Coches totales", tipo: "numero", largo: 9 },
  { campo: "Mail", etiqueta: "Mail", largo: 100, formato: "mail", tipoInput: "email" },
  { campo: "Contrasena", etiqueta: "Contraseña", tipo: "clave", largo: 100, ancho: true },
  { campo: "Externa", etiqueta: "Externa a la empresa", tipo: "si_no", defecto: false },
  { campo: "Activa", etiqueta: "Activa", tipo: "si_no", defecto: true },
];

export default function PanelCabeceras() {
  const { datos, error, cargando, recargar } = useListado(RUTA);
  const [editando, setEditando] = useState(null); // null | "nuevo" | cabecera
  const [aviso, setAviso] = useState(null);
  const [claves, setClaves] = useState(() => new Set()); // filas con la contraseña a la vista

  async function guardar(cuerpo) {
    if (editando === "nuevo") await post(RUTA, cuerpo);
    else await patch(`${RUTA}/${editando.IDCabecera}`, cuerpo);
    setAviso(`Cabecera ${cuerpo.Nombre ?? editando.Nombre} guardada`);
    setEditando(null);
    recargar();
  }

  async function alternar(c) {
    try {
      await patch(`${RUTA}/${c.IDCabecera}`, { Activa: !c.Activa });
      setAviso(`${c.Nombre} ${c.Activa ? "desactivada" : "activada"}`);
      recargar();
    } catch (e) {
      setAviso(e.message);
    }
  }

  function verClave(id) {
    setClaves((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const activas = datos?.filter((c) => c.Activa).length ?? 0;

  return (
    <Tarjeta
      titulo="Cabeceras"
      estado={aviso ?? (datos ? `${activas} activas de ${datos.length}` : null)}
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
          Nueva cabecera
        </Boton>
      }
    >
      {() => (
        <div className="maestros-col">

          <TablaSimple
            clave={(c) => c.IDCabecera}
            filas={datos}
            columnas={[
              { titulo: "Nombre", clase: "crece", render: (c) => c.Nombre },
              { titulo: "Depósito", render: (c) => oGuion(c.Deposito) },
              { titulo: "Interno", render: (c) => oGuion(c.Interno) },
              { titulo: "Externa", render: (c) => (c.Externa ? "Sí" : "No") },
              { titulo: "Coches", render: (c) => oGuion(c.CochesTotales) },
              { titulo: "Mail", render: (c) => oGuion(c.Mail) },
              {
                titulo: "Contraseña",
                render: (c) =>
                  c.Contrasena ? (
                    <span className="maestros-acciones">
                      <span className={claves.has(c.IDCabecera) ? "" : "maestros-oculta"}>
                        {claves.has(c.IDCabecera) ? c.Contrasena : "••••••"}
                      </span>
                      <Boton
                        chico
                        variante="sutil"
                        icono={<Icono nombre={claves.has(c.IDCabecera) ? "ojoNo" : "ojo"} />}
                        aria-label={claves.has(c.IDCabecera) ? "Ocultar" : "Mostrar"}
                        title={claves.has(c.IDCabecera) ? "Ocultar" : "Mostrar"}
                        onClick={() => verClave(c.IDCabecera)}
                      />
                    </span>
                  ) : (
                    "—"
                  ),
              },
              {
                titulo: "Estado",
                render: (c) => <BadgeActivo activo={c.Activa} si="Activa" no="Inactiva" />,
              },
              { titulo: "Actualizado", render: (c) => fechaCorta(c.FechaActualizado) },
              {
                titulo: "",
                clase: "acciones",
                render: (c) => (
                  <span className="maestros-acciones">
                    <Boton chico icono={<Icono nombre="editar" />} onClick={() => setEditando(c)}>
                      Editar
                    </Boton>
                    <Boton
                      chico
                      variante={c.Activa ? "peligro" : "normal"}
                      onClick={() => alternar(c)}
                    >
                      {c.Activa ? "Desactivar" : "Activar"}
                    </Boton>
                  </span>
                ),
              },
            ]}
          />

          {editando && (
            <EditorMaestro
              key={editando === "nuevo" ? "nuevo" : editando.IDCabecera}
              titulo={editando === "nuevo" ? "Nueva cabecera" : `Editar ${editando.Nombre}`}
              campos={CAMPOS}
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
