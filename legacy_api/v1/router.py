from fastapi import APIRouter, Depends

from legacy_api.auth import requiere_seccion, usuario_actual
from legacy_api.v1.endpoints import (
    admin,
    admin_calidad,
    admin_carga,
    admin_consultas,
    admin_copia,
    admin_imagenes,
    admin_permisos,
    admin_salud,
    admin_servidor,
    admin_usuarios,
    auth,
    comparador,
    datos,
    estadisticas,
    existencia_stock,
    ficha_stock,
    garantias,
    generales,
    inicio,
    maestros,
    notificaciones,
    parque_movil,
    repuesto,
    repuesto_imagen,
    salud,
    usuario_preferencia,
)
from shared.core.enums import SeccionEnum as S

api_router = APIRouter()


def seccion(*secciones: S) -> list:
    return [Depends(requiere_seccion(*secciones))]


logueado = [Depends(usuario_actual)]

# --- por sección (Admin → Permisos)
api_router.include_router(inicio.router, dependencies=seccion(S.INICIO))
api_router.include_router(existencia_stock.router, dependencies=seccion(S.REPUESTOS))
api_router.include_router(repuesto.router, dependencies=seccion(S.REPUESTOS, S.INICIO))
api_router.include_router(
    repuesto_imagen.router, dependencies=seccion(S.REPUESTOS, S.INICIO)
)
api_router.include_router(
    estadisticas.router, dependencies=seccion(S.REPUESTOS, S.INICIO)
)
api_router.include_router(ficha_stock.router, dependencies=seccion(S.FICHA_STOCK))
api_router.include_router(parque_movil.router, dependencies=seccion(S.PARQUE_MOVIL))
api_router.include_router(garantias.router)  # cada endpoint dice si es carga o revisión
api_router.include_router(maestros.router, dependencies=seccion(S.MAESTROS))
api_router.include_router(
    comparador.router, dependencies=seccion(S.COMPARADOR)
)
api_router.include_router(
    notificaciones.router
)  # avisos "NUEVO" y SSE; cada endpoint valida la sesión

# --- comunes a cualquier usuario logueado
api_router.include_router(generales.router, dependencies=logueado)
api_router.include_router(datos.router, dependencies=logueado)
api_router.include_router(usuario_preferencia.router)
api_router.include_router(auth.router)
api_router.include_router(salud.router)

# --- admin: cada endpoint exige REQ_OWNER
for router_admin in (
    admin,
    admin_calidad,
    admin_carga,
    admin_consultas,
    admin_copia,
    admin_imagenes,
    admin_permisos,
    admin_salud,
    admin_servidor,
    admin_usuarios,
):
    api_router.include_router(router_admin.router)
