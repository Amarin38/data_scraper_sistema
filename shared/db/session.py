import logging
import os

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import declarative_base, sessionmaker

from shared.core.constants import DATABASE_URL_POSTGRESQL

dbbase = declarative_base()
logger = logging.getLogger(__name__)


def _crear_engine_postgresql():
    return create_engine(
        DATABASE_URL_POSTGRESQL,
        # 12 = API_CONCURRENCIA (pedidos adentro a la vez) + 4 de margen (recálculo de
        # datos-rapidos, exportaciones con sesión propia). Sin overflow grande: abrir y cerrar
        # conexiones en cada pico costaba CPU (py-spy, 20/12).
        pool_size=int(os.getenv("DB_POOL", "12")),
        max_overflow=int(os.getenv("DB_OVERFLOW", "4")),
        # sin pool_pre_ping: era un viaje extra a la base por pedido; la base está en la
        # misma red de Docker y pool_recycle renueva las conexiones cada 30 min
        pool_recycle=1800,
        connect_args={"connect_timeout": 5},
    )


def _verificar(engine) -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except SQLAlchemyError:
        logger.exception("Fallo la conexion a %s", engine.url.host)
        engine.dispose()
        return False


def _resolver_engine():
    for nombre, factory in (("postgresql", _crear_engine_postgresql),):
        engine = factory()
        if _verificar(engine):
            return nombre, engine
    raise RuntimeError("Ninguna base de datos disponible")


nombre, engine = "postgresql", _crear_engine_postgresql()
SessionLocal = sessionmaker(bind=engine)
