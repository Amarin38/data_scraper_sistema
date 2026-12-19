import Badge from "./Badge.jsx";

/** Estado activo/inactivo de un registro (usuarios, proveedores, cabeceras). */
export default function BadgeActivo({ activo, si = "Activo", no = "Inactivo" }) {
  return activo ? <Badge tono="ok">{si}</Badge> : <Badge>{no}</Badge>;
}
