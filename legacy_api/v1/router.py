from fastapi import APIRouter, Depends

from legacy_api.auth import usuario_actual
from legacy_api.v1.endpoints import (
    admin,
    admin_calidad,
    admin_carga,
    admin_consultas,
    admin_copia,
    admin_imagenes,
    admin_salud,
    admin_usuarios,
    auth,
    datos,
    estadisticas,
    existencia_stock,
    ficha_stock,
    generales,
    inicio,
    parque_movil,
    repuesto,
    repuesto_imagen,
    salud,
    usuario_preferencia,
)

api_router = APIRouter()

protegido = [Depends(usuario_actual)]

api_router.include_router(inicio.router, dependencies=protegido)
api_router.include_router(ficha_stock.router, dependencies=protegido)
api_router.include_router(existencia_stock.router, dependencies=protegido)
api_router.include_router(parque_movil.router, dependencies=protegido)
api_router.include_router(repuesto.router, dependencies=protegido)
api_router.include_router(repuesto_imagen.router, dependencies=protegido)
api_router.include_router(estadisticas.router, dependencies=protegido)
api_router.include_router(generales.router, dependencies=protegido)
api_router.include_router(datos.router, dependencies=protegido)
api_router.include_router(auth.router)
api_router.include_router(salud.router)
api_router.include_router(usuario_preferencia.router)
# admin: cada endpoint exige REQ_OWNER
for router_admin in (
    admin,
    admin_calidad,
    admin_carga,
    admin_consultas,
    admin_copia,
    admin_imagenes,
    admin_salud,
    admin_usuarios,
):
    api_router.include_router(router_admin.router)
