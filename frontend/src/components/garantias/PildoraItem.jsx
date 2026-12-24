/** "Ítem 17192 | ID viejo 17883" (el ID viejo solo si vino del sistema anterior). */
export default function PildoraItem({ item }) {
  return (
    <span className="gar-item-id">
      Ítem <b>{item.IDGarantiaItem}</b>
      {item.IDsViejos != null && (
        <>
          <span className="gar-item-sep" aria-hidden="true">|</span>
          ID viejo <b>{item.IDsViejos}</b>
        </>
      )}
    </span>
  );
}
