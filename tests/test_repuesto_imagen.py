import pytest

REPUESTO_INEXISTENTE = 999_999_999  # cabe en un integer de Postgres


@pytest.fixture(scope="module")
def repuesto_con_imagenes(api):
    """Primer repuesto (entre las primeras 500 filas) que tiene imágenes: (id, órdenes)."""
    for pagina in range(10):
        r = api.get("/repuestos", params={"limit": 50, "page": pagina})
        assert r.status_code == 200, r.text[:300]
        for it in r.json()["items"]:
            lista = api.get(f"/repuestos/{it['IDRepuesto']}/imagenes").json()
            if lista:
                return it["IDRepuesto"], [i["orden"] for i in lista]
    pytest.skip("Ninguno de los primeros 500 repuestos tiene imágenes")


def test_lista_es_json_con_ordenes_crecientes(api, repuesto):
    r = api.get(f"/repuestos/{repuesto['IDRepuesto']}/imagenes")
    assert r.status_code == 200, r.text[:300]
    ordenes = [
        i["orden"] for i in r.json()
    ]  # puede estar vacía: un repuesto sin imágenes no es un error
    assert ordenes == sorted(set(ordenes))
    assert all(isinstance(o, int) and o >= 1 for o in ordenes)


def test_lista_de_repuesto_inexistente_404(api):
    r = api.get(f"/repuestos/{REPUESTO_INEXISTENTE}/imagenes")
    assert r.status_code == 404
    assert r.json()["detail"]


def test_imagen_de_repuesto_inexistente_404(api):
    assert api.get(f"/repuestos/{REPUESTO_INEXISTENTE}/imagenes/1").status_code == 404


def test_orden_inexistente_404(api, repuesto):
    r = api.get(f"/repuestos/{repuesto['IDRepuesto']}/imagenes/9999")
    assert r.status_code == 404
    assert r.json()["detail"]


@pytest.mark.parametrize("orden", ["0", "-1", "abc"])
def test_orden_invalido_422(api, repuesto, orden):
    assert (
        api.get(f"/repuestos/{repuesto['IDRepuesto']}/imagenes/{orden}").status_code
        == 422
    )


def test_sirve_la_imagen(api, repuesto_con_imagenes):
    id_repuesto, ordenes = repuesto_con_imagenes
    r = api.get(f"/repuestos/{id_repuesto}/imagenes/{ordenes[0]}")
    assert r.status_code == 200
    destino = r.headers.get("x-accel-redirect")
    if destino:  # producción: el API delega la entrega a nginx (IMAGENES_ACCEL=1)
        assert destino.startswith("/_imagenes/") and destino.endswith(".webp")
    else:  # test/desarrollo: el API entrega el archivo
        assert r.headers["content-type"] == "image/webp"
        assert r.content[:4] == b"RIFF" and r.content[8:12] == b"WEBP"


def test_exige_sesion(anon):
    assert anon.get("/repuestos/1/imagenes").status_code == 401
    assert anon.get("/repuestos/1/imagenes/1").status_code == 401
