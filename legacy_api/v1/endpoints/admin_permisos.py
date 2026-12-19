from fastapi import APIRouter

from legacy_api.auth import REQ_OWNER
from legacy_api.deps import DB
from legacy_api.schemas.admin import PermisosIn, PermisosOut, SeccionOut
from shared.core.enums import NOMBRES_SECCION, SeccionEnum
from shared.repositories import permisos_repository as permisos

router = APIRouter(prefix="/admin", tags=["admin"])


def _salida(db) -> PermisosOut:
    roles = permisos.ROLES_CONFIGURABLES
    return PermisosOut(
        secciones=[
            SeccionOut(id=s.value, nombre=NOMBRES_SECCION[s]) for s in SeccionEnum
        ],
        roles=[r.value for r in roles],
        permisos={
            r.value: sorted(
                s.value for s in permisos.secciones_de(db, r, usar_cache=False)
            )
            for r in roles
        },
    )


@router.get("/permisos", response_model=PermisosOut)
def ver_permisos(db: DB, _: REQ_OWNER):
    return _salida(db)


@router.put("/permisos", response_model=PermisosOut)
def guardar_permisos(body: PermisosIn, db: DB, _: REQ_OWNER):
    permisos.guardar(db, body.permisos)
    return _salida(db)
