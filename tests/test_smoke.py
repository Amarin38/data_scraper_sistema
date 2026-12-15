import pytest
from rutas import BASE, RUTAS, con_ids

TIEMPO_MAX = 2.0  # segundos por request

# `{orden}` depende de cada repuesto (no todos tienen esa imagen): se prueba en test_repuesto_imagen.py
# `/admin/` es solo para Owner: el usuario de tests no lo es (ver test_admin_solo_owner)
RUTAS_GENERICAS = [
    (r, q) for r, q in RUTAS if "{orden}" not in r and "/admin/" not in r
]
RUTAS_ADMIN = [(r, q) for r, q in RUTAS if "/admin/" in r]


def test_openapi_disponible():
    assert RUTAS, f"No se pudo leer {BASE}/openapi.json: ¿la API está levantada?"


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
