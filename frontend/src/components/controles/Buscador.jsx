import { useEffect, useId, useState } from "react";

/**
 * Campo con sugerencias nativas (<datalist>): no lo recorta el scroll de la tabla ni del panel.
 * `buscar(texto)` → promesa con la lista (definida fuera del componente, estable).
 * `texto(item)` → cómo se ve cada opción; al elegir una, llama a onElegir(item) y se vacía.
 */
export default function Buscador({
  buscar,
  texto,
  onElegir,
  placeholder,
  etiqueta,
  minimo = 2,
  disabled = false,
}) {
  const id = useId();
  const [valor, setValor] = useState("");
  const [opciones, setOpciones] = useState([]);
  const consulta = valor.trim();

  useEffect(() => {
    if (consulta.length < minimo) return;
    let vivo = true;
    const t = setTimeout(() => {
      buscar(consulta)
        .then((lista) => {
          if (vivo) setOpciones(lista);
        })
        .catch(() => {
          if (vivo) setOpciones([]);
        });
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [consulta, minimo, buscar]);

  function cambiar(e) {
    const elegido = opciones.find((o) => texto(o) === e.target.value);
    if (elegido) {
      onElegir(elegido);
      setValor("");
      setOpciones([]);
      return;
    }
    setValor(e.target.value);
  }

  return (
    <>
      <input
        className="control"
        type="search"
        list={id}
        value={valor}
        onChange={cambiar}
        placeholder={valor ? "" : placeholder}
        aria-label={etiqueta ?? placeholder}
        disabled={disabled}
        autoComplete="off"
      />
      <datalist id={id}>
        {opciones.map((o) => (
          <option key={texto(o)} value={texto(o)} />
        ))}
      </datalist>
    </>
  );
}
