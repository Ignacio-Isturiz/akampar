"""Genera el par de claves VAPID de las notificaciones push.

    python -m app.notificaciones.claves

Se generan una sola vez por entorno: al cambiarlas, cada navegador debe volver a suscribirse
(lo hace solo la próxima vez que abre la app). La privada nunca va al repositorio ni al frontend.
"""

import base64

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec


def _b64(datos: bytes) -> str:
    return base64.urlsafe_b64encode(datos).rstrip(b"=").decode()


def generar() -> tuple[str, str]:
    """(pública, privada) en base64url sin relleno, el formato que piden el navegador y pywebpush."""
    clave = ec.generate_private_key(ec.SECP256R1())
    privada = clave.private_numbers().private_value.to_bytes(32, "big")
    publica = clave.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return _b64(publica), _b64(privada)


def main() -> None:
    publica, privada = generar()
    print(f"VAPID_PUBLIC_KEY={publica}")
    print(f"VAPID_PRIVATE_KEY={privada}")


if __name__ == "__main__":
    main()
