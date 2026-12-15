// único lugar donde se decide quién es Owner en el front (el backend lo exige igual con 403)
export const esOwner = (usuario) => usuario?.tipo === "Owner";
