"""FastAPI WMS demo compartida.

Entrada compatible con Vercel Functions. La persistencia académica usa PostgreSQL
(JSONB) para el estado operativo y una tabla independiente para autenticación.
El esquema normalizado completo del proyecto sigue en models/sql/schema.sql.
"""

import copy
import os
from datetime import datetime, timezone
from typing import Any

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import AuthUser, Base, DemoStateRow, IS_POSTGRES, SessionLocal, engine, get_db
from .security import (
    JWT_EXPIRE_MINUTES,
    create_token,
    get_current_user,
    has_permission,
    hash_password,
    is_admin,
    public_user,
    verify_password,
)

app = FastAPI(
    title="WMS E-commerce API - Demo académica",
    version="1.0.0",
    description="API compartida con JWT, RBAC y persistencia PostgreSQL.",
)

origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    email: str
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class StateRequest(BaseModel):
    action: str
    state: dict[str, Any]
    base_revision: int = Field(default=0, ge=0)


class BootstrapRequest(BaseModel):
    state: dict[str, Any]


# Cada acción solo puede modificar las colecciones relacionadas con su proceso.
# Así un picker no puede alterar usuarios, inventario o configuración aunque el
# cliente envíe un estado completo manipulado.
ACTIONS: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "CREAR_PEDIDO": (("pedidos:create",), ("pedidos", "eventos")),
    "CANCELAR_PEDIDOS": (("pedidos:manage",), ("pedidos", "eventos")),
    "CREAR_OLA": (("olas:manage",), ("pedidos", "picking", "olas", "eventos")),
    "INICIAR_PICKING": (("picking:execute",), ("picking", "pedidos", "eventos")),
    "COMPLETAR_PICKING": (("picking:execute",), ("picking", "packing", "pedidos", "eventos")),
    "COMPLETAR_PACKING": (("packing:execute",), ("packing", "pedidos", "eventos")),
    "CREAR_MANIFIESTO": (("manifiestos:manage", "despacho:manage"), ("manifiestos", "pedidos", "eventos")),
    "CREAR_USUARIO": (("usuarios:manage",), ("usuarios", "eventos")),
    "ACTUALIZAR_USUARIO": (("usuarios:manage",), ("usuarios", "eventos")),
    "ELIMINAR_USUARIO": (("usuarios:manage",), ("usuarios", "eventos")),
    "CREAR_SKU": (("skus:manage",), ("skus", "eventos")),
    "ACTUALIZAR_SKU": (("skus:manage",), ("skus", "eventos")),
    "ELIMINAR_SKU": (("skus:manage",), ("skus", "eventos")),
    "CREAR_CANAL": (("canales:manage",), ("canales", "eventos")),
    "ACTUALIZAR_CANAL": (("canales:manage",), ("canales", "eventos")),
    "ELIMINAR_CANAL": (("canales:manage",), ("canales", "eventos")),
    "CREAR_TRANSPORTADORA": (("transportadoras:manage",), ("transportadoras", "eventos")),
    "ACTUALIZAR_TRANSPORTADORA": (("transportadoras:manage",), ("transportadoras", "eventos")),
    "ELIMINAR_TRANSPORTADORA": (("transportadoras:manage",), ("transportadoras", "eventos")),
    "CREAR_INVENTARIO": (("inventario:manage",), ("inventario", "movimientos", "eventos")),
    "AJUSTAR_INVENTARIO": (("inventario:manage",), ("inventario", "movimientos", "eventos")),
    "ELIMINAR_INVENTARIO": (("inventario:manage",), ("inventario", "eventos")),
    "CREAR_DEVOLUCION": (("devoluciones:manage",), ("devoluciones", "eventos")),
    "TRIAR_DEVOLUCION": (("devoluciones:manage",), ("devoluciones", "inventario", "movimientos", "eventos")),
    "ELIMINAR_DEVOLUCION": (("devoluciones:manage",), ("devoluciones", "eventos")),
    "IMPORTAR_PEDIDOS": (("pedidos:manage",), ("pedidos", "eventos")),
    "IMPORTAR_SKUS": (("skus:manage",), ("skus", "eventos")),
    "IMPORTAR_INVENTARIO": (("inventario:manage",), ("inventario", "movimientos", "eventos")),
    "IMPORTAR_DEVOLUCIONES": (("devoluciones:manage",), ("devoluciones", "eventos")),
    "ACTUALIZAR_CONFIG": (("config:manage",), ("config", "eventos")),
    "ACTUALIZAR_REGLAS": (("reglas_calidad:manage",), ("config", "eventos")),
    "RESET_DEMO": (("olas:manage",), (
        "pedidos", "picking", "packing", "olas", "manifiestos", "eventos", "usuarios",
        "inventario", "movimientos", "devoluciones", "skus", "canales", "transportadoras", "config",
    )),
}

USER_ACTIONS = {"CREAR_USUARIO", "ACTUALIZAR_USUARIO", "ELIMINAR_USUARIO"}
SEED_USERS = [
    ("Carlos Méndez", "coord.operaciones@empresa.com", "COORDINADOR_OLAS", "TODAS"),
    ("Administrador WMS", "admin.wms@empresa.com", "ADMIN_WMS", "TODAS"),
    ("Ana Analista", "analista.datos@empresa.com", "ANALISTA_DATOS", "TODAS"),
    ("Juan Picker", "picker1@empresa.com", "PICKER", "PICKING_A"),
    ("Pedro Packer", "packer1@empresa.com", "PACKER", "DESPACHO"),
    ("María Pickett", "picker2@empresa.com", "PICKER", "PICKING_B"),
    ("Laura Packer", "packer2@empresa.com", "PACKER", "DESPACHO"),
    ("Coordinador Inbound", "coord.inbound@empresa.com", "COORDINADOR_INBOUND", "RECEPCION"),
    ("Coordinador Almacenamiento", "coord.almacen@empresa.com", "COORDINADOR_ALMACENAMIENTO", "PICKING_A"),
    ("Coordinador Outbound", "coord.outbound@empresa.com", "COORDINADOR_OUTBOUND", "DESPACHO"),
    ("Coordinador Devoluciones", "coord.devoluciones@empresa.com", "COORDINADOR_DEVOLUCIONES", "DEVOLUCIONES"),
    ("Administrador Sistema", "admin.sistema@empresa.com", "ADMIN_SISTEMA", "TODAS"),
]


def seed_auth_users() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.query(AuthUser).count() > 0:
            return
        now = datetime.now(timezone.utc)
        for index, (nombre, email, rol, zona) in enumerate(SEED_USERS, start=1):
            db.add(AuthUser(
                id=f"usr-{index:03d}",
                id_usuario=f"USR-{index:03d}",
                email=email,
                nombre=nombre,
                rol=rol,
                zona_asignada=zona,
                activo=True,
                auth_provider="LOCAL",
                password_hash=hash_password("demo123"),
                created_at=now,
                updated_at=now,
            ))
        db.commit()


@app.on_event("startup")
def startup() -> None:
    seed_auth_users()


def sanitized_state(row: DemoStateRow | None) -> dict[str, Any]:
    if not row:
        return {"state": None, "revision": 0}
    data = copy.deepcopy(row.data)
    for usuario in data.get("usuarios", []):
        usuario["password_demo"] = ""
    return {"state": data, "revision": row.revision}


def sync_auth_users(db: Session, usuarios: list[dict[str, Any]], remove_missing: bool = False) -> None:
    existing_users = list(db.scalars(select(AuthUser)).all())
    by_email = {user.email.lower(): user for user in existing_users}
    by_id = {user.id: user for user in existing_users}
    incoming_ids = set()
    now = datetime.now(timezone.utc)

    for raw in usuarios:
        email = str(raw.get("email", "")).strip().lower()
        if not email:
            continue
        raw_id = str(raw.get("id") or "")
        password = str(raw.get("password_demo") or "").strip()
        user = by_id.get(raw_id) or by_email.get(email)
        if user and user.email.lower() != email and email in by_email and by_email[email].id != user.id:
            raise HTTPException(status_code=400, detail="Ya existe otro usuario con ese email")
        if user is None:
            user = AuthUser(
                id=raw_id or f"usr-{int(now.timestamp() * 1000)}",
                id_usuario=str(raw.get("id_usuario") or raw_id or email),
                email=email,
                password_hash=hash_password(password or "demo123"),
            )
            db.add(user)
            existing_users.append(user)
        incoming_ids.add(user.id)
        user.email = email
        user.id_usuario = str(raw.get("id_usuario") or user.id_usuario)
        user.nombre = str(raw.get("nombre") or user.nombre)
        user.rol = str(raw.get("rol") or user.rol)
        user.zona_asignada = str(raw.get("zona_asignada") or "TODAS")
        user.activo = bool(raw.get("activo", True))
        user.auth_provider = "LOCAL"
        user.updated_at = now
        if password:
            user.password_hash = hash_password(password)

    if remove_missing:
        for user in existing_users:
            if user.id not in incoming_ids:
                db.delete(user)


def validate_user_state(raw_state: dict[str, Any], actor: AuthUser, action: str) -> None:
    if action not in USER_ACTIONS and action != "RESET_DEMO":
        return
    usuarios = raw_state.get("usuarios", [])
    active_ids = {str(u.get("id")) for u in usuarios if u.get("activo", True)}
    if actor.id not in active_ids:
        raise HTTPException(status_code=400, detail="No puedes eliminar o desactivar tu propio usuario")
    admins = [u for u in usuarios if u.get("activo", True) and u.get("rol") in {"ADMIN_WMS", "ADMIN_SISTEMA"}]
    if not admins:
        raise HTTPException(status_code=400, detail="Debe quedar al menos un administrador activo")


def permission_allowed(actor: AuthUser, action: str) -> bool:
    if is_admin(actor.rol):
        return True
    permissions = ACTIONS[action][0]
    return any(has_permission(actor.rol, permission) for permission in permissions)


@app.get("/")
def root() -> dict:
    return {"name": "WMS E-commerce API", "docs": "/docs", "health": "/api/v1/health"}


@app.get("/api/v1/health")
def health(db: Session = Depends(get_db)) -> dict:
    db.execute(select(1))
    return {
        "status": "ok",
        "database": "postgresql" if IS_POSTGRES else "sqlite-temporal",
        "persistent": IS_POSTGRES,
        "time": datetime.now(timezone.utc).isoformat(),
    }


@app.post("/api/v1/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> dict:
    email = payload.email.strip().lower()
    user = db.scalar(select(AuthUser).where(AuthUser.email == email))
    if not user or not user.activo or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Credenciales inválidas")
    user.ultimo_acceso = datetime.now(timezone.utc)
    db.commit()
    return {
        "access_token": create_token(user, "access"),
        "refresh_token": create_token(user, "refresh"),
        "token_type": "Bearer",
        "expires_in": JWT_EXPIRE_MINUTES * 60,
        "user": public_user(user),
    }


@app.post("/api/v1/auth/refresh")
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)) -> dict:
    import jwt
    from .security import ALGORITHM, JWT_SECRET

    try:
        decoded = jwt.decode(payload.refresh_token, JWT_SECRET, algorithms=[ALGORITHM])
        if decoded.get("type") != "refresh":
            raise ValueError("Tipo inválido")
    except Exception:
        raise HTTPException(status_code=401, detail="Refresh token inválido o expirado")
    user = db.get(AuthUser, decoded.get("sub"))
    if not user or not user.activo:
        raise HTTPException(status_code=401, detail="Usuario inactivo o inexistente")
    return {
        "access_token": create_token(user, "access"),
        "refresh_token": create_token(user, "refresh"),
        "token_type": "Bearer",
        "expires_in": JWT_EXPIRE_MINUTES * 60,
    }


@app.get("/api/v1/auth/me")
def me(user: AuthUser = Depends(get_current_user)) -> dict:
    return public_user(user)


@app.post("/api/v1/auth/logout")
def logout() -> dict:
    # JWT es stateless: el cliente elimina sus tokens.
    return {"ok": True}


@app.get("/api/v1/demo/state")
def get_state(
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.get(DemoStateRow, 1)
    return sanitized_state(row)


@app.post("/api/v1/demo/bootstrap")
def bootstrap(
    payload: BootstrapRequest,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not is_admin(user.rol):
        raise HTTPException(status_code=403, detail="El primer cargue debe hacerlo un administrador")
    row = db.get(DemoStateRow, 1)
    if row:
        return {**sanitized_state(row), "message": "Ya existía un estado compartido; no se sobrescribió."}

    state = copy.deepcopy(payload.state)
    required = ("pedidos", "picking", "packing", "olas", "usuarios", "inventario", "config")
    if any(key not in state for key in required):
        raise HTTPException(status_code=422, detail="El estado inicial está incompleto")
    validate_user_state(state, user, "RESET_DEMO")
    sync_auth_users(db, state.get("usuarios", []), remove_missing=False)
    row = DemoStateRow(id=1, data=state, revision=1, updated_at=datetime.now(timezone.utc))
    db.add(row)
    db.commit()
    db.refresh(row)
    return {**sanitized_state(row), "message": "Datos iniciales compartidos correctamente."}


@app.post("/api/v1/demo/actions")
def apply_action(
    payload: StateRequest,
    user: AuthUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    action = payload.action.upper()
    if action not in ACTIONS:
        raise HTTPException(status_code=400, detail=f"Acción no soportada: {action}")
    if not permission_allowed(user, action):
        raise HTTPException(status_code=403, detail=f"Tu rol no puede ejecutar {action}")

    row = db.get(DemoStateRow, 1, with_for_update=True)
    if not row:
        raise HTTPException(status_code=409, detail="El estado aún no fue inicializado por un administrador")
    if payload.base_revision != row.revision:
        return {
            **sanitized_state(row),
            "ok": False,
            "conflict": True,
            "message": "Otro usuario actualizó los datos. Se sincronizó la versión más reciente; repite la acción.",
        }

    candidate = copy.deepcopy(payload.state)
    validate_user_state(candidate, user, action)
    _, collections = ACTIONS[action]
    current = copy.deepcopy(row.data)
    changed = False
    for collection in collections:
        if collection in candidate:
            current[collection] = candidate[collection]
            changed = True
    if not changed:
        raise HTTPException(status_code=422, detail="La acción no contiene datos para actualizar")
    if "eventos" in current:
        current["eventos"] = current["eventos"][:200]

    if action in USER_ACTIONS or action == "RESET_DEMO":
        sync_auth_users(db, current.get("usuarios", []), remove_missing=True)

    row.data = current
    row.revision += 1
    row.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(row)
    return {**sanitized_state(row), "ok": True, "message": "Cambio guardado y compartido."}
