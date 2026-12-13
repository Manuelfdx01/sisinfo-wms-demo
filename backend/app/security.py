"""Autenticación JWT, hash PBKDF2 y autorización RBAC del lado del servidor."""

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Callable

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import AuthUser, get_db

ALGORITHM = "HS256"
JWT_SECRET = os.getenv("JWT_SECRET", "dev-only-cambiar-en-produccion")
JWT_EXPIRE_MINUTES = int(os.getenv("JWT_EXPIRE_MINUTES", "60"))
REFRESH_EXPIRE_DAYS = 7
bearer = HTTPBearer(auto_error=False)

ROLE_PERMISSIONS = {
    "PICKER": {"picking:read", "picking:execute", "excepciones:create"},
    "PACKER": {"packing:read", "packing:execute", "etiquetas:generate", "verificacion:execute"},
    "COORDINADOR_INBOUND": {
        "recepcion:read", "recepcion:manage", "citas:manage", "inventario:read",
        "inventario:manage", "skus:read", "canales:manage", "reglas_calidad:manage",
    },
    "COORDINADOR_ALMACENAMIENTO": {
        "ubicaciones:manage", "ubicaciones:read", "slotting:manage", "reabastecimiento:manage",
        "inventario:read", "inventario:manage", "skus:read", "skus:manage",
        "canales:manage", "reglas_calidad:manage", "pedidos:read",
    },
    "COORDINADOR_OLAS": {
        "olas:read", "olas:manage", "olas:create", "pedidos:read", "pedidos:create",
        "pedidos:manage", "pedidos:assign_ola", "picking:read", "packing:read",
        "despacho:read", "despacho:manage", "manifiestos:manage",
    },
    "COORDINADOR_OUTBOUND": {
        "despacho:read", "despacho:manage", "manifiestos:manage",
        "transportadoras:manage", "pedidos:read", "packing:read",
    },
    "COORDINADOR_DEVOLUCIONES": {
        "devoluciones:read", "devoluciones:manage", "triaje:execute",
        "reingreso:execute", "inventario:read", "pedidos:read",
    },
    "ANALISTA_DATOS": {
        "analytics:read", "reportes:generate", "eventos:read", "kpis:read",
        "process_mining:read", "import_export:read", "export:execute",
        "import:execute", "pedidos:read", "inventario:read",
    },
    "ADMIN_WMS": {"*"},
    "ADMIN_SISTEMA": {"*"},
}


def is_admin(role: str) -> bool:
    return role in {"ADMIN_WMS", "ADMIN_SISTEMA"}


def has_permission(role: str, permission: str) -> bool:
    permissions = ROLE_PERMISSIONS.get(role, set())
    return "*" in permissions or permission in permissions


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 180_000).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        _, salt, expected = encoded.split("$", 2)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 180_000).hex()
        return hmac.compare_digest(candidate, expected)
    except (ValueError, AttributeError):
        return False


def create_token(user: AuthUser, token_type: str = "access") -> str:
    now = datetime.now(timezone.utc)
    expiration = now + (timedelta(minutes=JWT_EXPIRE_MINUTES) if token_type == "access" else timedelta(days=REFRESH_EXPIRE_DAYS))
    payload = {
        "sub": user.id,
        "email": user.email,
        "rol": user.rol,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int(expiration.timestamp()),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM)


def public_user(user: AuthUser) -> dict:
    return {
        "id": user.id,
        "id_usuario": user.id_usuario,
        "email": user.email,
        "nombre": user.nombre,
        "rol": user.rol,
        "zona_asignada": user.zona_asignada,
        "activo": user.activo,
        "auth_provider": user.auth_provider,
        "ultimo_acceso": user.ultimo_acceso.isoformat() if user.ultimo_acceso else None,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "updated_at": user.updated_at.isoformat() if user.updated_at else None,
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> AuthUser:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token requerido")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[ALGORITHM])
        if payload.get("type") != "access":
            raise jwt.InvalidTokenError("Tipo de token inválido")
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido o expirado")

    user = db.get(AuthUser, payload.get("sub"))
    if not user or not user.activo:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuario inactivo o inexistente")
    return user


def require_permission(permission: str) -> Callable:
    def dependency(user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if not has_permission(user.rol, permission):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=f"Permiso requerido: {permission}")
        return user
    return dependency
