from dataclasses import dataclass, field


@dataclass(frozen=True)
class Lookup:
    """Resuelve una FK: el texto de la hoja se busca en la columna
    `by` de `model` y se guarda su PK."""

    model: type
    by: str


@dataclass(frozen=True)
class SourceSheet:
    """De dónde sale una tabla y cómo se escribe. El model no sabe nada de esto."""

    model: type
    sheet_url: str  # el de la URL del spreadsheet
    sheet_range: str  # "Pestaña!A:Z"; la primera fila es el encabezado
    key: tuple[str, ...] | None = (
        None  # None: reemplaza toda la tabla; con clave: upsert por esas columnas
    )
    columns: dict[str, str] = field(
        default_factory=dict
    )  # columna del model -> encabezado, si no coinciden
    lookups: dict[str, Lookup] = field(
        default_factory=dict
    )  # columna FK del model -> cómo resolverla
    name: str | None = None  # nombre en el panel; por defecto, la tabla

    def __post_init__(self):
        propias = {c.key for c in self.model.__table__.columns}
        mal = (set(self.key or ()) | set(self.columns) | set(self.lookups)) - propias
        if mal:
            raise ValueError(
                f"{self.model.__name__}: columnas inexistentes en SourceSheet: {sorted(mal)}"
            )
