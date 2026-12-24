"""Caché en memoria de respuestas de lectura (por proceso).

Los datos de estas rutas cambian una vez por día (carga de las 03:00): guardar el JSON ya
armado evita la base y la serialización en los pedidos repetidos. Los permisos se siguen
controlando antes (dependencias del router). La clave son los parámetros del endpoint, nunca
el usuario: usar solo en rutas cuya respuesta no depende de quién pide.
"""

import functools
import inspect
import threading
import time
from collections import OrderedDict
from typing import Any

from fastapi import Response
from pydantic import TypeAdapter

_FUERA_DE_CLAVE = {"db"}
MAXIMO = 2000  # respuestas guardadas por endpoint; salen primero las más viejas


def cachear(modelo: Any, ttl: float = 600):
    adaptador = TypeAdapter(modelo)

    def decorar(fn):
        firma = inspect.signature(fn)
        guardado: OrderedDict[tuple, tuple[float, bytes]] = OrderedDict()
        candado = threading.Lock()

        @functools.wraps(fn)  # FastAPI sigue viendo la firma original (dependencias incluidas)
        def envuelta(*args, **kwargs):
            datos = firma.bind(*args, **kwargs)
            datos.apply_defaults()
            clave = tuple((k, repr(v)) for k, v in datos.arguments.items() if k not in _FUERA_DE_CLAVE)
            ahora = time.monotonic()
            with candado:
                hit = guardado.get(clave)
                if hit and ahora - hit[0] < ttl:
                    guardado.move_to_end(clave)
                    return Response(hit[1], media_type="application/json")
            resultado = adaptador.validate_python(fn(*args, **kwargs), from_attributes=True)
            cuerpo = adaptador.dump_json(resultado, by_alias=True)
            with candado:
                guardado[clave] = (ahora, cuerpo)
                guardado.move_to_end(clave)
                while len(guardado) > MAXIMO:
                    guardado.popitem(last=False)
            return Response(cuerpo, media_type="application/json")

        return envuelta

    return decorar
