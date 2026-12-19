"""Avisos "NUEVO" por usuario. Genérico: el tipo dice de qué recurso se trata."""

from sqlalchemy import Integer, String, delete, literal, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from shared.core.enums import SeccionEnum, TipoAvisoEnum, TipoUsuarioLoginEnum
from shared.db.models import AvisoModel, UsuarioModel
from shared.repositories.permisos_repository import secciones_de


def crear_para_seccion(
    db: Session, tipo: TipoAvisoEnum, id_recurso: int, seccion: SeccionEnum
) -> None:
    """Un aviso por cada usuario activo cuyo rol tiene la sección.

    No hace commit: va dentro de la transacción de quien crea el recurso.
    """
    roles = [r for r in TipoUsuarioLoginEnum if seccion in secciones_de(db, r)]
    if not roles:
        return
    origen = select(
        UsuarioModel.IDUsuario,
        literal(str(tipo), String),
        literal(id_recurso, Integer),
    ).where(UsuarioModel.Activo.is_(True), UsuarioModel.TipoUser.in_(roles))
    db.execute(
        insert(AvisoModel)
        .from_select(["IDUsuario", "Tipo", "IDRecurso"], origen)
        .on_conflict_do_nothing()
    )


def pendientes(
    db: Session, id_usuario: int, tipo: TipoAvisoEnum, ids: list[int] | None = None
) -> set[int]:
    """IDs de recursos con aviso sin ver; con `ids`, solo entre esos."""
    consulta = select(AvisoModel.IDRecurso).where(
        AvisoModel.IDUsuario == id_usuario, AvisoModel.Tipo == str(tipo)
    )
    if ids is not None:
        if not ids:
            return set()
        consulta = consulta.where(AvisoModel.IDRecurso.in_(ids))
    return set(db.scalars(consulta))


def borrar(db: Session, id_usuario: int, tipo: TipoAvisoEnum, id_recurso: int) -> None:
    """Visto: borra el aviso de ese usuario (el de los demás queda)."""
    db.execute(
        delete(AvisoModel).where(
            AvisoModel.IDUsuario == id_usuario,
            AvisoModel.Tipo == str(tipo),
            AvisoModel.IDRecurso == id_recurso,
        )
    )
    db.commit()
