import threading
from time import monotonic
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import inspect as sa_inspect
from sqlalchemy.orm import make_transient_to_detached

from legacy_api.deps import DB
from legacy_api.security import leer_token
from shared.core.enums import SeccionEnum, TipoUsuarioLoginEnum
from shared.db.models.usuario_model import UsuarioModel
from shared.repositories.permisos_repository import secciones_de

COOKIE = "token"
T = TipoUsuarioLoginEnum

# Caché corta del usuario (por proceso): si la respuesta sale de caché, autenticar no toca la
# base. Lo que cambia al usuario llama a olvidar_usuario(); con varios procesos, en los demás
# el cambio se ve a los _TTL_USUARIO segundos como máximo.
_TTL_USUARIO = 10.0
_usuarios: dict[int, tuple[float, UsuarioModel]] = {}
_candado_usuarios = threading.Lock()
_COLUMNAS = [a.key for a in sa_inspect(UsuarioModel).column_attrs]


def _usuario(db, id_usuario: int) -> UsuarioModel | None:
    ahora = monotonic()
    with _candado_usuarios:
        hit = _usuarios.get(id_usuario)
    if hit and ahora - hit[0] < _TTL_USUARIO:
        return db.merge(hit[1], load=False)  # sin consulta: la copia limpia pasa a esta sesión
    u = db.get(UsuarioModel, id_usuario)
    if u is not None:
        copia = UsuarioModel(**{c: getattr(u, c) for c in _COLUMNAS})
        make_transient_to_detached(copia)
        with _candado_usuarios:
            _usuarios[id_usuario] = (ahora, copia)
    return u


def olvidar_usuario(id_usuario: int) -> None:
    with _candado_usuarios:
        _usuarios.pop(id_usuario, None)


def usuario_actual(
    db: DB,
    token: Annotated[str | None, Cookie(alias=COOKIE)] = None,
) -> UsuarioModel:
    datos = leer_token(token) if token else None
    if not datos:
        raise HTTPException(401, "No autenticado")
    u = _usuario(db, int(datos["sub"]))
    if not u or not u.Activo:
        raise HTTPException(401, "No autenticado")
    # "Cerrar sesiones" (panel Admin): un token anterior a esa fecha ya no vale
    if u.SesionDesde and datos.get("iat", 0) < int(u.SesionDesde.timestamp()):
        raise HTTPException(401, "No autenticado")
    return u


def requiere(*roles: TipoUsuarioLoginEnum):
    """Deja pasar solo a los roles indicados (para lo fijo, como el Admin)."""

    def _chequeo(u: Annotated[UsuarioModel, Depends(usuario_actual)]) -> UsuarioModel:
        if u.TipoUser not in roles:
            raise HTTPException(403, "Sin permiso")
        return u

    return _chequeo


def requiere_seccion(*secciones: SeccionEnum):
    """Deja pasar si el rol tiene al menos una de las secciones (configurable en Admin → Permisos)."""

    def _chequeo(
        u: Annotated[UsuarioModel, Depends(usuario_actual)], db: DB
    ) -> UsuarioModel:
        if not secciones_de(db, u.TipoUser) & set(secciones):
            raise HTTPException(403, "Sin permiso")
        return u

    return _chequeo


S = SeccionEnum

req_all = requiere(T.OWNER, T.ADMIN, T.USER)
req_owner = requiere(T.OWNER)
req_admin = requiere(T.OWNER, T.ADMIN)
req_carga_garantias = requiere_seccion(S.GARANTIAS_CARGA)
req_revision_garantias = requiere_seccion(S.GARANTIAS_REVISION)
req_garantias = requiere_seccion(S.GARANTIAS_CARGA, S.GARANTIAS_REVISION)

REQ_ALL = Annotated[UsuarioModel, Depends(req_all)]
REQ_OWNER = Annotated[UsuarioModel, Depends(req_owner)]
REQ_ADMIN = Annotated[UsuarioModel, Depends(req_admin)]
REQ_CARGA_GARANTIAS = Annotated[UsuarioModel, Depends(req_carga_garantias)]
REQ_REVISION_GARANTIAS = Annotated[UsuarioModel, Depends(req_revision_garantias)]
REQ_GARANTIAS = Annotated[UsuarioModel, Depends(req_garantias)]
USUARIO = Annotated[UsuarioModel, Depends(usuario_actual)]
