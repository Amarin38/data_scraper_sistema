import pytest
from rutas import BASE, RUTAS, con_ids

TIEMPO_MAX = 2.0  # segundos por request

# `{orden}` depende de cada repuesto (no todos tienen esa imagen): se prueba en test_repuesto_imagen.py
# Rutas con rol propio: el usuario de tests recibe 403
# (ver test_admin_solo_owner y test_garantias_rechaza_user)
_PREFIJOS_ADMIN = ("/admin/",)
_PREFIJOS_GARANTIAS = (
    "/garantias",
    "/proveedores",
    "/codigos-resolucion",
)
# Secciones que se dan por rol en Admin → Permisos: según lo que haya cargado, el usuario de tests
# puede entrar (200) o no (403); lo que nunca puede pasar es un error del servidor.
_PREFIJOS_CONFIGURABLES = (
    "/maestros/",
    "/comparador",
)


def _es_de(ruta: str, prefijos: tuple[str, ...]) -> bool:
    return ruta.removeprefix("/api/v1").startswith(prefijos)


RUTAS_GENERICAS = [
    (r, q)
    for r, q in RUTAS
    if "{orden}" not in r
    and not _es_de(r, _PREFIJOS_ADMIN + _PREFIJOS_GARANTIAS + _PREFIJOS_CONFIGURABLES)
]
RUTAS_ADMIN = [(r, q) for r, q in RUTAS if _es_de(r, _PREFIJOS_ADMIN)]
RUTAS_GARANTIAS = [(r, q) for r, q in RUTAS if _es_de(r, _PREFIJOS_GARANTIAS)]
RUTAS_CONFIGURABLES = [(r, q) for r, q in RUTAS if _es_de(r, _PREFIJOS_CONFIGURABLES)]


def test_openapi_disponible():
    assert RUTAS, f"No se pudo leer {BASE}/openapi.json: ¿la API está levantada?"


RUTAS_GENERICAS = [
    (r, q) for r, q in RUTAS_GENERICAS if "/avisos/" not in r
]  # avisos tiene su propio test (el tipo no es un id)


@pytest.mark.parametrize(
    "ruta,query", RUTAS_GENERICAS, ids=[r for r, _ in RUTAS_GENERICAS]
)
def test_get_responde_200_y_rapido(api, repuesto, ruta, query):
    r = api.get(BASE + con_ids(ruta, repuesto["IDRepuesto"]), params=query)
    assert r.status_code == 200, r.text[:300]
    assert "application/json" in r.headers["content-type"]
    r.json()
    assert r.elapsed.total_seconds() < TIEMPO_MAX, f"{r.elapsed.total_seconds():.2f}s"


@pytest.mark.parametrize("ruta,query", RUTAS_ADMIN, ids=[r for r, _ in RUTAS_ADMIN])
def test_admin_solo_owner(api, repuesto, ruta, query):
    """Un usuario que no es Owner nunca puede usar las herramientas de admin."""
    r = api.get(BASE + con_ids(ruta, repuesto["IDRepuesto"]), params=query)
    assert r.status_code == 403, r.text[:300]


def test_admin_sql_solo_owner(api):
    r = api.post(f"{BASE}/api/v1/admin/sql", json={"sql": "SELECT 1"})
    assert r.status_code == 403, r.text[:300]


@pytest.mark.parametrize(
    "ruta,query", RUTAS_GARANTIAS, ids=[r for r, _ in RUTAS_GARANTIAS]
)
def test_garantias_rechaza_user(api, repuesto, ruta, query):
    """El usuario de tests no es pañol ni revisor: garantías le responde 403."""
    r = api.get(BASE + con_ids(ruta, repuesto["IDRepuesto"]), params=query)
    assert r.status_code == 403, r.text[:300]


@pytest.mark.parametrize(
    "ruta,query", RUTAS_CONFIGURABLES, ids=[r for r, _ in RUTAS_CONFIGURABLES]
)
def test_seccion_configurable_200_o_403(api, repuesto, ruta, query):
    """Maestros y Comparador se dan por rol en Admin → Permisos: con permiso responde 200
    (y rápido), sin permiso 403. Nunca un error. Maestros pagina desde 1."""
    if "page" in query:
        query = {**query, "page": 1}
    r = api.get(BASE + con_ids(ruta, repuesto["IDRepuesto"]), params=query)
    assert r.status_code in (200, 403), r.text[:300]
    if r.status_code == 200:
        r.json()
        assert r.elapsed.total_seconds() < TIEMPO_MAX, (
            f"{r.elapsed.total_seconds():.2f}s"
        )


def test_avisos_devuelve_lista(api):
    r = api.get(f"{BASE}/api/v1/avisos/garantia_nueva")
    assert r.status_code == 200, r.text[:300]
    assert isinstance(r.json(), list)
