from shared.core.enums import TipoUsuarioLoginEnum as Rol

_SITIO = frozenset(
    {Rol.USER, Rol.ADMIN, Rol.OWNER}
)  # sumá Rol.REVISOR si Lucas ve el resto
_GESTION = frozenset({Rol.ADMIN, Rol.OWNER})

PANELES_ROLES: dict[str, frozenset[Rol]] = {
    "fijados": _SITIO,
    "importar": _SITIO,
    "criticos": _SITIO,
    "gasto": _SITIO,
    "gasto_cabeceras": _GESTION,
}


def paneles_permitidos(rol: Rol) -> set[str]:
    return {pid for pid, roles in PANELES_ROLES.items() if rol in roles}
