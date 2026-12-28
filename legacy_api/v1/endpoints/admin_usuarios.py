from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from pwdlib import PasswordHash
from sqlalchemy import select

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.auth import olvidar_usuario
from legacy_api.schemas.admin import (
    OpcionesUsuarioOut,
    UsuarioAdminOut,
    UsuarioEditarIn,
    UsuarioNuevoIn,
)
from shared.core.enums import CabecerasGarantiaEnum
from shared.core.enums import TipoUsuarioLoginEnum as Rol
from shared.db.models.usuario_model import UsuarioModel

router = APIRouter(prefix="/admin", tags=["admin"])

_hasher = PasswordHash.recommended()  # argon2


def _salida(u: UsuarioModel, yo: bool = False) -> UsuarioAdminOut:
    return UsuarioAdminOut(
        id=u.IDUsuario,
        usuario=u.User,
        tipo=u.TipoUser.value,
        cabecera=u.Cabecera.value if u.Cabecera else None,
        activo=u.Activo,
        ultimo_login=u.UltimoLogin,
        yo=yo,
    )


def _cabecera_para(tipo: Rol, cabecera: CabecerasGarantiaEnum | None):
    """Pañol elige cabecera, Revisor siempre es Megabus y los demás roles no llevan."""
    if tipo == Rol.REVISOR:
        return CabecerasGarantiaEnum.MEGABUS
    if tipo != Rol.PANOL:
        return None
    if cabecera is None:
        raise HTTPException(422, "Un usuario Panol necesita cabecera")
    return cabecera


@router.get("/usuarios/opciones", response_model=OpcionesUsuarioOut)
def opciones_usuario(_: REQ_OWNER):
    return OpcionesUsuarioOut(
        roles=[r.value for r in Rol],
        cabeceras=[c.value for c in CabecerasGarantiaEnum],
        rol_con_cabecera=Rol.PANOL.value,
    )


@router.get("/usuarios", response_model=list[UsuarioAdminOut])
def listar_usuarios(db: DB, u: REQ_OWNER):
    return [
        _salida(x, x.IDUsuario == u.IDUsuario)
        for x in db.scalars(select(UsuarioModel).order_by(UsuarioModel.User))
    ]


@router.post("/usuarios", response_model=UsuarioAdminOut, status_code=201)
def crear_usuario(body: UsuarioNuevoIn, db: DB, u: REQ_OWNER):
    if db.scalar(
        select(UsuarioModel.IDUsuario).where(UsuarioModel.User == body.usuario)
    ):
        raise HTTPException(409, "Ya existe un usuario con ese nombre")
    nuevo = UsuarioModel(
        User=body.usuario,
        PasswordHash=_hasher.hash(body.password),
        TipoUser=body.tipo,
        Cabecera=_cabecera_para(body.tipo, body.cabecera),
        Activo=True,
    )
    db.add(nuevo)
    db.commit()
    db.refresh(nuevo)
    return _salida(nuevo)


@router.patch("/usuarios/{id_usuario}", response_model=UsuarioAdminOut)
def editar_usuario(id_usuario: int, body: UsuarioEditarIn, db: DB, u: REQ_OWNER):
    usuario = db.get(UsuarioModel, id_usuario)
    if not usuario:
        raise HTTPException(404, "No existe ese usuario")
    yo = usuario.IDUsuario == u.IDUsuario
    # el que edita siempre queda como Owner activo: nunca se puede dejar el sistema sin uno
    if yo and (body.activo is False or (body.tipo and body.tipo != Rol.OWNER)):
        raise HTTPException(409, "No podés desactivarte ni cambiarte el rol")

    if body.tipo or "cabecera" in body.model_fields_set:
        tipo = body.tipo or usuario.TipoUser
        cabecera = (
            body.cabecera if "cabecera" in body.model_fields_set else usuario.Cabecera
        )
        usuario.TipoUser = tipo
        usuario.Cabecera = _cabecera_para(tipo, cabecera)
    if body.activo is not None:
        usuario.Activo = body.activo
    if body.password:
        usuario.PasswordHash = _hasher.hash(body.password)
    # los tokens anteriores dejan de valer (el JWT dura 12 h y no se puede revocar de otra forma);
    # al cambiarse la propia clave no se cierra la sesión actual
    if body.cerrar_sesiones or (body.password and not yo):
        usuario.SesionDesde = datetime.now(UTC)
    db.commit()
    olvidar_usuario(usuario.IDUsuario)
    db.refresh(usuario)
    return _salida(usuario, yo)
