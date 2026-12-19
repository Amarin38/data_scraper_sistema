"""Envío de mails a través de un Apps Script de la cuenta divisiongarantias@megabus.com.ar
(web app "ejecutar como yo"): manda con MailApp, sin contraseña ni verificación en 2 pasos.

Entorno: MAIL_WEBHOOK_URL (URL /exec del web app), MAIL_WEBHOOK_TOKEN (el mismo que la
propiedad TOKEN del script) y MAIL_PRUEBA (si tiene valor, TODO va a esa dirección: test).
"""

import json
import os
import re
import urllib.error
import urllib.request

NOMBRE_REMITENTE = "Garantías Megabus"
_SEPARADOR = re.compile(r"[;,\s]+")


class MailError(RuntimeError):
    """No se pudo enviar (configuración, script o red)."""


def destinatarios(mails: str | None) -> list[str]:
    """Lista de destinos: MAIL_PRUEBA si está, si no los de `mails` ("a@x; b@y")."""
    texto = os.getenv("MAIL_PRUEBA") or mails or ""
    return [m for m in _SEPARADOR.split(texto) if "@" in m]


def enviar(destinos: list[str], asunto: str, texto: str, html: str) -> None:
    url = os.getenv("MAIL_WEBHOOK_URL")
    token = os.getenv("MAIL_WEBHOOK_TOKEN")
    if not (url and token):
        raise MailError("El envío de mails no está configurado en el servidor")
    cuerpo = json.dumps(
        {
            "token": token,
            "para": destinos,
            "asunto": asunto,
            "texto": texto,
            "html": html,
            "nombre": NOMBRE_REMITENTE,
        }
    ).encode()
    pedido = urllib.request.Request(
        url, data=cuerpo, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        # Apps Script responde 302 a script.googleusercontent.com: urllib lo sigue con GET
        with urllib.request.urlopen(pedido, timeout=30) as r:
            crudo = r.read().decode("utf-8", "replace")
    except (urllib.error.URLError, OSError) as e:
        raise MailError(f"No se pudo conectar con el script de mail ({e})") from e
    try:
        respuesta = json.loads(crudo)
    except ValueError as e:
        # suele ser la página de login de Google: el web app no está publicado para "Cualquier usuario"
        raise MailError("El script de mail no respondió JSON (¿publicado con acceso «Cualquier usuario»?)") from e
    if not respuesta.get("ok"):
        raise MailError(f"El script de mail falló: {respuesta.get('error', 'sin detalle')}")
