import hashlib
from datetime import datetime

from fastapi import APIRouter, HTTPException, Query, Request, Response, status

from legacy_api.auth import REQ_CARGA_GARANTIAS, REQ_GARANTIAS, REQ_REVISION_GARANTIAS
from legacy_api.deps import DB
from legacy_api.eventos import hub
from legacy_api.mail_garantia import armar as armar_mail
from legacy_api.schemas.garantias import (
    CodigoResolucionOut,
    GarantiaIn,
    GarantiaItemOut,
    GarantiaOut,
    GarantiaPanolOut,
    GarantiasPagina,
    ProveedorOut,
    RepuestoBusquedaOut,
    ResolucionIn,
)
from shared.core.enums import (
    CabecerasGarantiaEnum,
    CategoriaResolucionEnum,
    EstadoGarantiaEnum,
    SeccionEnum,
    TipoAvisoEnum,
    TipoFechaEnum,
)
from shared.core.mail import MailError, destinatarios
from shared.core.mail import enviar as enviar_mail
from shared.repositories import aviso_repository as avisos
from shared.repositories.garantias import mail_repository as mails
from shared.repositories.garantias import (
    codigo_resolucion_repository as codigos,
)
from shared.repositories.garantias import (
    garantia_repository as garantias,
)
from shared.repositories.garantias import (
    garantia_resolucion_repository as resoluciones,
)
from shared.repositories.garantias import (
    proveedor_repository as proveedores,
)
from shared.repositories.garantias.garantia_repository import FiltroGarantias
from shared.repositories.permisos_repository import secciones_de

router = APIRouter(tags=["garantias"])


def _ve_todas(db, u) -> bool:
    """Quien revisa ve todas; quien solo carga, las suyas."""
    return SeccionEnum.GARANTIAS_REVISION in secciones_de(db, u.TipoUser)


# ------------------------------------------------------------------ garantías


@router.post(
    "/garantias",
    response_model=GarantiaOut,
    response_model_by_alias=True,
    status_code=status.HTTP_201_CREATED,
)
def crear_garantia(
    body: GarantiaIn, db: DB, u: REQ_CARGA_GARANTIAS, response: Response
):
    if u.Cabecera is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "El usuario no tiene cabecera asignada"
        )
    garantia, creada = garantias.crear(
        db,
        id_usuario=u.IDUsuario,
        legajo=body.Legajo,
        clave_envio=body.ClaveEnvio,
        items=[item.model_dump() for item in body.Items],
    )
    if creada:
        hub.publicar(
            SeccionEnum.GARANTIAS_REVISION,
            TipoAvisoEnum.GARANTIA_NUEVA,
            {"IDGarantia": garantia.IDGarantia, "Cabecera": u.Cabecera},
        )
    else:  # reintento con la misma ClaveEnvio
        response.status_code = status.HTTP_200_OK
    return garantia


@router.get("/garantias", response_model=GarantiasPagina)
def listar_garantias(
    db: DB,
    u: REQ_GARANTIAS,
    id: int | None = Query(None, ge=1, le=2_147_483_647),
    cabecera: CabecerasGarantiaEnum | None = None,
    pendientes: EstadoGarantiaEnum | None = None,
    fecha: TipoFechaEnum = TipoFechaEnum.INGRESO,
    desde: datetime | None = None,
    hasta: datetime | None = None,
    item: int | None = Query(None, ge=1, le=2_147_483_647),
    id_viejo: int | None = Query(None, ge=1, le=2_147_483_647),
    repuesto: str | None = Query(None, max_length=60),
    legajo: str | None = Query(None, max_length=10),
    interno: int | None = Query(None, ge=0, le=2_147_483_647),
    linea: int | None = Query(None, ge=0, le=2_147_483_647),
    falla: str | None = Query(None, max_length=100),
    proveedor: str | None = Query(None, max_length=60),
    mias: bool = False,
    page: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
):
    """`fecha` dice a qué fecha se aplican desde/hasta (hasta exclusivo)."""
    ve_todas = _ve_todas(db, u)
    if not ve_todas:  # el pañol no ve proveedores ni fechas de la resolución: tampoco filtra por ellos
        proveedor = None
        fecha = "ingreso"
    filtro = FiltroGarantias(
        id_usuario=None if ve_todas and not mias else u.IDUsuario,
        id_garantia=id,
        cabecera=cabecera,
        pendientes=pendientes,
        fecha=fecha,
        desde=desde,
        hasta=hasta,
        id_item=item,
        id_viejo=id_viejo,
        repuesto=repuesto,
        legajo=legajo,
        interno=interno,
        linea=linea,
        falla=falla,
        proveedor=proveedor,
    )
    items, total = garantias.listar(db, filtro, limite=limit, offset=page * limit)
    nuevas = avisos.pendientes(
        db, u.IDUsuario, TipoAvisoEnum.GARANTIA_NUEVA, [g["IDGarantia"] for g in items]
    )
    return {
        "items": [{**g, "Nuevo": g["IDGarantia"] in nuevas} for g in items],
        "total": total,
    }


@router.get("/garantias/cabeceras", response_model=list[str])
def cabeceras_garantia(_: REQ_GARANTIAS):
    return [c.value for c in CabecerasGarantiaEnum]


@router.get("/garantias/repuestos", response_model=list[RepuestoBusquedaOut])
def buscar_repuestos(
    db: DB,
    _: REQ_CARGA_GARANTIAS,
    buscar: str = Query(min_length=2, max_length=60),
):
    return garantias.buscar_repuestos(db, buscar)


@router.get(
    "/garantias/{id_garantia}", response_model=GarantiaOut, response_model_by_alias=True
)
def obtener_garantia(id_garantia: int, request: Request, db: DB, u: REQ_GARANTIAS):
    """Detalle con ETag: si no cambió desde la última vez, 304 sin cuerpo."""
    garantia = garantias.obtener(db, id_garantia)
    ve_todas = _ve_todas(db, u)
    if not ve_todas and garantia.IDUsuario != u.IDUsuario:
        # 404 y no 403: no revela que la garantía existe
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Garantía inexistente")

    esquema = (
        GarantiaOut if ve_todas else GarantiaPanolOut
    )  # el pañol no ve proveedores ni fechas
    cuerpo = esquema.model_validate(garantia).model_dump_json(by_alias=True)
    etag = f'"{hashlib.blake2b(cuerpo.encode(), digest_size=16).hexdigest()}"'
    cabeceras = {"ETag": etag, "Cache-Control": "private, no-cache"}

    # nginx/Cloudflare pueden devolverlo débil (W/"…") si comprimen
    if request.headers.get("if-none-match", "").removeprefix("W/") == etag:
        return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=cabeceras)
    return Response(cuerpo, media_type="application/json", headers=cabeceras)


@router.put(
    "/garantias/items/{id_item}/resolucion",
    response_model=GarantiaItemOut,
    response_model_by_alias=True,
)
def guardar_resolucion(
    id_item: int, body: ResolucionIn, db: DB, u: REQ_REVISION_GARANTIAS
):
    resolucion = resoluciones.actualizar(
        db,
        id_item,
        version=body.Version,
        cambios=body.model_dump(exclude={"Version", "Proveedores"}),
        id_usuario=u.IDUsuario,
        proveedores=body.Proveedores,
    )
    return resolucion.item


@router.post(
    "/garantias/items/{id_item}/mail",
    response_model=GarantiaItemOut,
    response_model_by_alias=True,
)
def mandar_mail(id_item: int, db: DB, _: REQ_REVISION_GARANTIAS):
    """Manda el repuesto a la cabecera que lo cargó (mail de la tabla cabecera) y
    registra el resultado: fecha si salió, motivo si falló. No cambia la versión.
    Con MAIL_PRUEBA en el entorno va todo a esa dirección."""
    garantia, item, codigo = mails.datos(db, id_item)
    if codigo.Categoria == CategoriaResolucionEnum.PENDIENTE:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "El mail se manda cuando el repuesto deja de estar pendiente",
        )
    cabecera = getattr(garantia.Cabecera, "value", garantia.Cabecera)
    destinos = destinatarios(mails.mail_cabecera(db, cabecera))
    if not destinos:
        motivo = f"La cabecera {cabecera or '(sin cabecera)'} no tiene mail cargado en Maestros"
        mails.marcar_error(db, id_item, motivo)
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, motivo)
    try:
        enviar_mail(destinos, *armar_mail(garantia, item, codigo))
    except MailError as e:
        mails.marcar_error(db, id_item, str(e))
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(e)) from e
    return mails.marcar_enviado(db, id_item).item


# ------------------------------------------------------------------ catálogos


@router.get("/proveedores", response_model=list[ProveedorOut])
def listar_proveedores(
    db: DB,
    _: REQ_REVISION_GARANTIAS,
    buscar: str | None = None,
    activos: bool = True,
    limit: int = Query(50, ge=1, le=200),
):
    return proveedores.listar(
        db, buscar_texto=buscar, solo_activos=activos, limite=limit
    )


@router.get("/codigos-resolucion", response_model=list[CodigoResolucionOut])
def listar_codigos(db: DB, _: REQ_GARANTIAS):
    return codigos.listar(db)
