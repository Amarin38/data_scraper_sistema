from typing import Literal
from pydantic import BaseModel


class LoginIn(BaseModel):
    user: str
    password: str


# temas de color (front: src/temas.js y variables.css)
Acento = Literal["azul", "verde", "amarillo", "rojo", "violeta", "marron", "catppuccin", "onedark", "dracula", "nord", "gruvbox"]


class PreferenciasIn(BaseModel):
    """Cambia solo lo que viene: cada control del menú manda su campo."""

    modo_noche: bool | None = None
    acento: Acento | None = None


