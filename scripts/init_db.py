#!/usr/bin/env python3
"""
Inicializador Base de Datos - WMS E-commerce Fulfillment
Crea esquema SQLite nativo + carga datos de prueba desde CSVs
Proyecto SISINFO 2026
"""

import sqlite3
import csv
import os
import sys
from pathlib import Path
from datetime import datetime
import uuid

# ─── CONFIG ──────────────────────────────────────────────────────────────

DB_PATH = Path(__file__).parent.parent / 'data' / 'wms_demo.db'
DATA_DIR = Path(__file__).parent.parent / 'data'

CSV_FILES = {
    'canales': 'canales_ejemplo.csv',
    'transportadoras': 'transportadoras_ejemplo.csv',
    'skus': 'skus_ejemplo.csv',
    'ubicaciones': 'ubicaciones_ejemplo.csv',
    'usuarios': 'usuarios_ejemplo.csv',
    'pedidos': 'pedidos_ejemplo.csv',
    'lineas_pedido': 'lineas_pedido_ejemplo.csv',
    'inventario': 'inventario_ejemplo.csv',
}

# ─── ESQUEMA SQLITE NATIVO ────────────────────────────────────────────────

SCHEMA_SQLITE = """
-- Canales
CREATE TABLE IF NOT EXISTS canales (
    id_canal        TEXT PRIMARY KEY,
    nombre          TEXT NOT NULL,
    tipo            TEXT NOT NULL CHECK (tipo IN ('MARKETPLACE', 'TIENDA_PROPIA', 'OMS', 'ERP')),
    api_endpoint    TEXT,
    api_key_encrypted TEXT,
    activo          INTEGER DEFAULT 1,
    config_json     TEXT DEFAULT '{}',
    created_at      TEXT DEFAULT (datetime('now')),
    updated_at      TEXT DEFAULT (datetime('now'))
);

-- Transportadoras
CREATE TABLE IF NOT EXISTS transportadoras (
    id_transportadora   TEXT PRIMARY KEY,
    nombre              TEXT NOT NULL,
    api_endpoint        TEXT,
    api_key_encrypted   TEXT,
    servicios_json      TEXT DEFAULT '[]',
    genera_etiqueta     INTEGER DEFAULT 1,
    genera_tracking     INTEGER DEFAULT 1,
    activo              INTEGER DEFAULT 1,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- SKUs
CREATE TABLE IF NOT EXISTS skus (
    sku                 TEXT PRIMARY KEY,
    ean                 TEXT UNIQUE,
    nombre              TEXT NOT NULL,
    descripcion         TEXT,
    clase_abc           TEXT NOT NULL CHECK (clase_abc IN ('A','B','C')),
    peso_kg             REAL NOT NULL,
    largo_cm            REAL,
    ancho_cm            REAL,
    alto_cm             REAL,
    valor_unitario      REAL,
    requiere_lote       INTEGER DEFAULT 0,
    requiere_vencimiento INTEGER DEFAULT 0,
    activo              INTEGER DEFAULT 1,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- Ubicaciones
CREATE TABLE IF NOT EXISTS ubicaciones (
    id_ubicacion        TEXT PRIMARY KEY,
    zona                TEXT NOT NULL CHECK (zona IN ('PICKING_A','PICKING_B','PICKING_C','REABAST','DEVOLUCIONES','RECEPCION','DESPACHO')),
    tipo                TEXT NOT NULL CHECK (tipo IN ('PISO','ESTANTERIA','DINAMICA','CARROUSEL')),
    capacidad_max       INTEGER NOT NULL DEFAULT 100,
    ocupacion_actual    INTEGER NOT NULL DEFAULT 0,
    clase_abc           TEXT CHECK (clase_abc IN ('A','B','C')),
    coordenadas_json    TEXT,
    activa              INTEGER DEFAULT 1,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- Pedidos
CREATE TABLE IF NOT EXISTS pedidos (
    id_pedido           TEXT PRIMARY KEY,
    id_canal            TEXT NOT NULL REFERENCES canales(id_canal),
    id_cliente          TEXT NOT NULL,
    canal_pedido_id     TEXT,
    fecha_creacion      TEXT NOT NULL DEFAULT (datetime('now')),
    fecha_promesa       TEXT NOT NULL,
    sla_horas           INTEGER NOT NULL,
    estado              TEXT NOT NULL DEFAULT 'NUEVO'
        CHECK (estado IN ('NUEVO','VALIDADO','EN_OLA','PICKING','PACKING','LISTO_DESPACHO','DESPACHADO','ENTREGADO','DEVUELTO','CANCELADO','EXCEPCION')),
    prioridad           INTEGER NOT NULL DEFAULT 5,
    total_lineas        INTEGER NOT NULL DEFAULT 0,
    total_unidades      INTEGER NOT NULL DEFAULT 0,
    valor_total         REAL NOT NULL DEFAULT 0,
    metadata_json       TEXT DEFAULT '{}',
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_pedidos_canal_fecha ON pedidos(id_canal, fecha_creacion);
CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_promesa ON pedidos(fecha_promesa);

-- Líneas de pedido
CREATE TABLE IF NOT EXISTS lineas_pedido (
    id_linea            TEXT PRIMARY KEY,
    id_pedido           TEXT NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    sku                 TEXT NOT NULL REFERENCES skus(sku),
    cantidad            INTEGER NOT NULL CHECK (cantidad > 0),
    cantidad_pickeda    INTEGER NOT NULL DEFAULT 0,
    cantidad_empaquetada INTEGER NOT NULL DEFAULT 0,
    ubicacion_sugerida  TEXT REFERENCES ubicaciones(id_ubicacion),
    precio_unitario     REAL NOT NULL,
    subtotal            REAL GENERATED ALWAYS AS (cantidad * precio_unitario) VIRTUAL,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_lineas_pedido ON lineas_pedido(id_pedido);
CREATE INDEX IF NOT EXISTS idx_lineas_sku ON lineas_pedido(sku);

-- Olás
CREATE TABLE IF NOT EXISTS olas (
    id_ola              TEXT PRIMARY KEY,
    fecha_liberacion    TEXT NOT NULL DEFAULT (datetime('now')),
    tipo_sla            TEXT NOT NULL CHECK (tipo_sla IN ('MISMO_DIA','ESTANDAR','PROGRAMADA')),
    estado              TEXT NOT NULL DEFAULT 'ABIERTA'
        CHECK (estado IN ('ABIERTA','CERRADA','EN_PROCESO','COMPLETADA','CANCELADA')),
    total_pedidos       INTEGER NOT NULL DEFAULT 0,
    total_lineas        INTEGER NOT NULL DEFAULT 0,
    total_unidades      INTEGER NOT NULL DEFAULT 0,
    cutoff_hora         TEXT,
    metadata_json       TEXT DEFAULT '{}',
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- Olás-Pedidos (N:M)
CREATE TABLE IF NOT EXISTS olas_pedidos (
    id_ola              TEXT NOT NULL REFERENCES olas(id_ola) ON DELETE CASCADE,
    id_pedido           TEXT NOT NULL REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    secuencia           INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (id_ola, id_pedido)
);

CREATE INDEX IF NOT EXISTS idx_olas_pedidos_pedido ON olas_pedidos(id_pedido);

-- Inventario
CREATE TABLE IF NOT EXISTS inventario (
    sku                 TEXT NOT NULL REFERENCES skus(sku),
    id_ubicacion        TEXT NOT NULL REFERENCES ubicaciones(id_ubicacion),
    lote                TEXT NOT NULL DEFAULT 'SIN_LOTE',
    fecha_vencimiento   TEXT,
    cantidad_disponible INTEGER NOT NULL DEFAULT 0,
    cantidad_reservada  INTEGER NOT NULL DEFAULT 0,
    cantidad_bloqueada  INTEGER NOT NULL DEFAULT 0,
    ultima_actualizacion TEXT DEFAULT (datetime('now')),
    PRIMARY KEY (sku, id_ubicacion, lote)
);

CREATE INDEX IF NOT EXISTS idx_inventario_ubicacion ON inventario(id_ubicacion);
CREATE INDEX IF NOT EXISTS idx_inventario_sku ON inventario(sku);

-- Picking tareas
CREATE TABLE IF NOT EXISTS picking_tareas (
    id_tarea            TEXT PRIMARY KEY,
    id_ola              TEXT NOT NULL REFERENCES olas(id_ola),
    id_pedido           TEXT NOT NULL REFERENCES pedidos(id_pedido),
    id_linea_pedido     TEXT REFERENCES lineas_pedido(id_linea),
    sku                 TEXT NOT NULL REFERENCES skus(sku),
    id_ubicacion_origen TEXT NOT NULL REFERENCES ubicaciones(id_ubicacion),
    id_ubicacion_destino TEXT NOT NULL REFERENCES ubicaciones(id_ubicacion),
    cantidad_solicitada INTEGER NOT NULL CHECK (cantidad_solicitada > 0),
    cantidad_pickeda    INTEGER NOT NULL DEFAULT 0,
    estado              TEXT NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','ASIGNADA','EN_PROGRESO','COMPLETADA','EXCEPCION','CANCELADA')),
    id_picker           TEXT REFERENCES usuarios(id_usuario),
    tiempo_estimado_seg INTEGER,
    tiempo_inicio       TEXT,
    tiempo_fin          TEXT,
    duracion_real_seg   INTEGER,
    excepciones_json    TEXT DEFAULT '[]',
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_picking_ola ON picking_tareas(id_ola);
CREATE INDEX IF NOT EXISTS idx_picking_picker ON picking_tareas(id_picker);
CREATE INDEX IF NOT EXISTS idx_picking_estado ON picking_tareas(estado);
CREATE INDEX IF NOT EXISTS idx_picking_ubicacion ON picking_tareas(id_ubicacion_origen);

-- Packing estaciones
CREATE TABLE IF NOT EXISTS packing_estaciones (
    id_estacion         TEXT PRIMARY KEY,
    codigo              TEXT UNIQUE NOT NULL,
    id_transportadora   TEXT REFERENCES transportadoras(id_transportadora),
    tiene_bascula       INTEGER DEFAULT 1,
    tiene_impresora     INTEGER DEFAULT 1,
    estado              TEXT NOT NULL DEFAULT 'LIBRE'
        CHECK (estado IN ('LIBRE','OCUPADA','MANTENIMIENTO','FUERA_SERVICIO')),
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- Packing tareas
CREATE TABLE IF NOT EXISTS packing_tareas (
    id_tarea            TEXT PRIMARY KEY,
    id_pedido           TEXT NOT NULL REFERENCES pedidos(id_pedido),
    id_estacion         TEXT REFERENCES packing_estaciones(id_estacion),
    id_packer           TEXT REFERENCES usuarios(id_usuario),
    peso_real_kg        REAL,
    dimensoes_cm        TEXT,
    etiqueta_generada   INTEGER DEFAULT 0,
    guia_transportadora TEXT,
    url_etiqueta        TEXT,
    url_tracking        TEXT,
    estado              TEXT NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','VERIFICANDO','PESANDO','ETIQUETANDO','LISTO_DESPACHO','EXCEPCION')),
    tiempo_inicio       TEXT,
    tiempo_fin          TEXT,
    duracion_real_seg   INTEGER,
    verificacion_json   TEXT DEFAULT '{}',
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_packing_pedido ON packing_tareas(id_pedido);
CREATE INDEX IF NOT EXISTS idx_packing_estacion ON packing_tareas(id_estacion);
CREATE INDEX IF NOT EXISTS idx_packing_estado ON packing_tareas(estado);

-- Manifiestos
CREATE TABLE IF NOT EXISTS manifiestos (
    id_manifiesto       TEXT PRIMARY KEY,
    id_transportadora   TEXT NOT NULL REFERENCES transportadoras(id_transportadora),
    fecha_despacho      TEXT NOT NULL DEFAULT (datetime('now')),
    numero_manifiesto   TEXT UNIQUE,
    estado              TEXT NOT NULL DEFAULT 'BORRADOR'
        CHECK (estado IN ('BORRADOR','CONFIRMADO','RECOGIDO','EN_TRANSITO','ENTREGADO','INCIDENCIA')),
    total_pedidos       INTEGER NOT NULL DEFAULT 0,
    total_bultos        INTEGER NOT NULL DEFAULT 0,
    peso_total_kg       REAL,
    conductor_json      TEXT,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS manifiesto_pedidos (
    id_manifiesto       TEXT NOT NULL REFERENCES manifiestos(id_manifiesto) ON DELETE CASCADE,
    id_pedido           TEXT NOT NULL REFERENCES pedidos(id_pedido),
    id_packing_tarea    TEXT REFERENCES packing_tareas(id_tarea),
    bultos              INTEGER NOT NULL DEFAULT 1,
    peso_kg             REAL,
    PRIMARY KEY (id_manifiesto, id_pedido)
);

-- Devoluciones
CREATE TABLE IF NOT EXISTS devoluciones (
    id_rma              TEXT PRIMARY KEY,
    id_pedido_original  TEXT NOT NULL REFERENCES pedidos(id_pedido),
    id_cliente          TEXT NOT NULL,
    canal_origen        TEXT REFERENCES canales(id_canal),
    motivo              TEXT NOT NULL,
    motivo_detalle      TEXT,
    estado_triage       TEXT NOT NULL DEFAULT 'RECIBIDO'
        CHECK (estado_triage IN ('RECIBIDO','INSPECCION_RAPIDA','INSPECCION_DETALLADA','REACONDICIONAR','DESCARTAR','DONAR','REINGRESADO','CERRADO')),
    estado_final        TEXT,
    sku                 TEXT NOT NULL REFERENCES skus(sku),
    cantidad            INTEGER NOT NULL CHECK (cantidad > 0),
    cantidad_reingresada INTEGER NOT NULL DEFAULT 0,
    fecha_recepcion     TEXT NOT NULL DEFAULT (datetime('now')),
    fecha_inspeccion    TEXT,
    fecha_reingreso     TEXT,
    inspector_id        TEXT REFERENCES usuarios(id_usuario),
    notas_json          TEXT DEFAULT '{}',
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_devoluciones_pedido ON devoluciones(id_pedido_original);
CREATE INDEX IF NOT EXISTS idx_devoluciones_estado ON devoluciones(estado_triage);
CREATE INDEX IF NOT EXISTS idx_devoluciones_fecha ON devoluciones(fecha_recepcion);

-- Usuarios
CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario          TEXT PRIMARY KEY,
    email               TEXT UNIQUE NOT NULL,
    nombre              TEXT NOT NULL,
    rol                 TEXT NOT NULL
        CHECK (rol IN ('PICKER','PACKER','COORDINADOR_INBOUND','COORDINADOR_ALMACENAMIENTO',
                       'COORDINADOR_OLAS','COORDINADOR_OUTBOUND','COORDINADOR_DEVOLUCIONES',
                       'ANALISTA_DATOS','ADMIN_WMS','ADMIN_SISTEMA')),
    zona_asignada       TEXT CHECK (zona_asignada IN ('PICKING_A','PICKING_B','PICKING_C','REABAST','DEVOLUCIONES','RECEPCION','DESPACHO','TODAS')),
    activo              INTEGER DEFAULT 1,
    auth_provider       TEXT DEFAULT 'LOCAL',
    auth_subject        TEXT,
    ultimo_acceso       TEXT,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);
CREATE INDEX IF NOT EXISTS idx_usuarios_zona ON usuarios(zona_asignada);

-- Eventos proceso (Process Mining)
CREATE TABLE IF NOT EXISTS eventos_proceso (
    id_evento           INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp           TEXT NOT NULL DEFAULT (datetime('now')),
    id_proceso          TEXT NOT NULL,
    tipo_proceso        TEXT NOT NULL
        CHECK (tipo_proceso IN ('PEDIDO','OLA','PICKING_TAREA','PACKING_TAREA','DEVOLUCION','MANIFIESTO','INVENTARIO')),
    tipo_evento         TEXT NOT NULL,
    recurso             TEXT,
    duracion_seg        INTEGER,
    metadata_json       TEXT DEFAULT '{}',
    created_at          TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_eventos_proceso_ts ON eventos_proceso(timestamp);
CREATE INDEX IF NOT EXISTS idx_eventos_proceso_proc ON eventos_proceso(id_proceso, tipo_proceso);
CREATE INDEX IF NOT EXISTS idx_eventos_proceso_tipo ON eventos_proceso(tipo_evento);
CREATE INDEX IF NOT EXISTS idx_eventos_proceso_recurso ON eventos_proceso(recurso);

-- Outbox eventos (Saga)
CREATE TABLE IF NOT EXISTS outbox_eventos (
    id_evento           INTEGER PRIMARY KEY AUTOINCREMENT,
    aggregate_id        TEXT NOT NULL,
    aggregate_type      TEXT NOT NULL,
    event_type          TEXT NOT NULL,
    payload_json        TEXT NOT NULL,
    metadata_json       TEXT DEFAULT '{}',
    estado              TEXT NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE','PUBLICADO','FALLIDO','COMPENSADO')),
    intentos            INTEGER NOT NULL DEFAULT 0,
    max_intentos        INTEGER NOT NULL DEFAULT 5,
    ultima_intento      TEXT,
    error_ultimo        TEXT,
    created_at          TEXT DEFAULT (datetime('now')),
    published_at        TEXT
);

CREATE INDEX IF NOT EXISTS idx_outbox_estado ON outbox_eventos(estado) WHERE estado = 'PENDIENTE';
CREATE INDEX IF NOT EXISTS idx_outbox_aggregate ON outbox_eventos(aggregate_id, aggregate_type);

-- Reglas calidad
CREATE TABLE IF NOT EXISTS reglas_calidad (
    id_regla            TEXT PRIMARY KEY,
    nombre              TEXT UNIQUE NOT NULL,
    tabla_objetivo      TEXT NOT NULL,
    columna_objetivo    TEXT,
    tipo_validacion     TEXT NOT NULL
        CHECK (tipo_validacion IN ('NOT_NULL','UNIQUE','RANGE','REGEX','FK_EXISTS','CUSTOM_SQL','CROSS_FIELD')),
    parametros_json     TEXT NOT NULL,
    severidad           TEXT NOT NULL DEFAULT 'ERROR' CHECK (severidad IN ('WARNING','ERROR','CRITICAL')),
    activa              INTEGER DEFAULT 1,
    descripcion         TEXT,
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS logs_calidad (
    id_log              INTEGER PRIMARY KEY AUTOINCREMENT,
    id_regla            TEXT REFERENCES reglas_calidad(id_regla),
    tabla_afectada      TEXT,
    id_registro         TEXT,
    valor_detectado     TEXT,
    mensaje             TEXT,
    severidad           TEXT,
    created_at          TEXT DEFAULT (datetime('now'))
);

-- Vistas para KPIs
CREATE VIEW IF NOT EXISTS v_pedidos_ciclo AS
SELECT
    p.id_pedido,
    p.id_canal,
    p.fecha_creacion,
    p.fecha_promesa,
    p.sla_horas,
    p.estado,
    MIN(CASE WHEN e.tipo_evento = 'CREADO' THEN e.timestamp END) AS t_creado,
    MIN(CASE WHEN e.tipo_evento = 'LIBERADO' THEN e.timestamp END) AS t_liberado,
    MIN(CASE WHEN e.tipo_evento = 'PICK_INICIO' THEN e.timestamp END) AS t_pick_inicio,
    MIN(CASE WHEN e.tipo_evento = 'PICK_FIN' THEN e.timestamp END) AS t_pick_fin,
    MIN(CASE WHEN e.tipo_evento = 'PACK_INICIO' THEN e.timestamp END) AS t_pack_inicio,
    MIN(CASE WHEN e.tipo_evento = 'LISTO' THEN e.timestamp END) AS t_listo,
    MIN(CASE WHEN e.tipo_evento = 'DESPACHADO' THEN e.timestamp END) AS t_despachado,
    (julianday(MIN(CASE WHEN e.tipo_evento = 'DESPACHADO' THEN e.timestamp END)) - julianday(p.fecha_creacion)) * 24 * 60 AS ciclo_total_min,
    (julianday(MIN(CASE WHEN e.tipo_evento = 'LIBERADO' THEN e.timestamp END)) - julianday(p.fecha_creacion)) * 24 * 60 AS espera_liberacion_min,
    (julianday(MIN(CASE WHEN e.tipo_evento = 'PICK_FIN' THEN e.timestamp END)) - julianday(MIN(CASE WHEN e.tipo_evento = 'PICK_INICIO' THEN e.timestamp END))) * 24 * 60 AS picking_min,
    (julianday(MIN(CASE WHEN e.tipo_evento = 'LISTO' THEN e.timestamp END)) - julianday(MIN(CASE WHEN e.tipo_evento = 'PACK_INICIO' THEN e.timestamp END))) * 24 * 60 AS packing_min
FROM pedidos p
LEFT JOIN eventos_proceso e ON e.id_proceso = p.id_pedido AND e.tipo_proceso = 'PEDIDO'
WHERE p.estado IN ('DESPACHADO','ENTREGADO')
GROUP BY p.id_pedido, p.id_canal, p.fecha_creacion, p.fecha_promesa, p.sla_horas, p.estado;

CREATE VIEW IF NOT EXISTS v_utilizacion_recursos AS
SELECT
    recurso,
    COUNT(*) AS total_tareas,
    SUM(duracion_seg) AS tiempo_total_seg,
    SUM(duracion_seg)/3600.0 AS horas_trabajo,
    COUNT(DISTINCT date(timestamp)) AS dias_activos,
    AVG(duracion_seg) AS tiempo_promedio_seg
FROM eventos_proceso
WHERE tipo_evento IN ('PICK_INICIO','PICK_FIN','PACK_INICIO','LISTO')
  AND recurso IS NOT NULL
GROUP BY recurso;
"""

# ─── FUNCIONES AUX ───────────────────────────────────────────────────────

def get_conn():
    """Conexión SQLite con foreign keys activadas"""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row
    return conn

def load_schema(conn):
    """Crea esquema SQLite nativo"""
    print("📋 Creando esquema SQLite nativo...")
    conn.executescript(SCHEMA_SQLITE)
    conn.commit()
    print("  ✅ Esquema creado")

def load_csv_to_table(conn, table: str, csv_file: Path):
    """Carga CSV a tabla SQLite"""
    if not csv_file.exists():
        print(f"  ⚠️  Archivo no encontrado: {csv_file}")
        return 0

    print(f"  📥 Cargando {table} desde {csv_file.name}...")
    with open(csv_file, 'r', encoding='utf-8') as f:
        reader = csv.DictReader(f)
        rows = list(reader)

    if not rows:
        print(f"    (vacío)")
        return 0

    # Obtener columnas de la tabla
    cursor = conn.execute(f"PRAGMA table_info({table})")
    table_cols = [row[1] for row in cursor.fetchall()]

    csv_cols = reader.fieldnames or []
    insert_cols = [c for c in csv_cols if c in table_cols]

    if not insert_cols:
        print(f"    ⚠️  Sin columnas coincidentes")
        return 0

    placeholders = ', '.join(['?'] * len(insert_cols))
    cols_str = ', '.join(insert_cols)
    sql = f"INSERT OR IGNORE INTO {table} ({cols_str}) VALUES ({placeholders})"

    count = 0
    for row in rows:
        values = [row.get(c, '') for c in insert_cols]
        try:
            conn.execute(sql, values)
            count += 1
        except sqlite3.Error as e:
            print(f"    ⚠️  Error fila: {e}")

    conn.commit()
    print(f"    ✅ {count} registros insertados")
    return count

def create_demo_data(conn):
    """Crea datos demo mínimos si no hay CSVs"""
    print("🔧 Creando datos demo mínimos...")

    # Canales
    canales = [
        ('mercado_libre', 'MercadoLibre', 'MARKETPLACE', 'https://api.mercadolibre.com', '{"webhook_url": "/webhook/ml"}'),
        ('tienda_propia', 'Tienda Propia', 'TIENDA_PROPIA', 'https://tienda.miempresa.com/api', '{"webhook_url": "/webhook/shopify"}'),
        ('amazon', 'Amazon', 'MARKETPLACE', 'https://sellingpartnerapi-na.amazon.com', '{"marketplace_id": "A2Q3Y263D00KWC"}'),
    ]
    for c in canales:
        conn.execute("INSERT OR IGNORE INTO canales (id_canal, nombre, tipo, api_endpoint, config_json) VALUES (?, ?, ?, ?, ?)", c)

    # Transportadoras
    trans = [
        ('servientrega', 'Servientrega', 'https://api.servientrega.com/v1', '[{"codigo":"EXPRESS_24H","nombre":"Express 24h","sla_horas":24}]'),
        ('coordinadora', 'Coordinadora', 'https://api.coordinadora.com/v2', '[{"codigo":"MISMO_DIA","nombre":"Mismo Día","sla_horas":12}]'),
    ]
    for t in trans:
        conn.execute("INSERT OR IGNORE INTO transportadoras (id_transportadora, nombre, api_endpoint, servicios_json) VALUES (?, ?, ?, ?)", t)

    # SKUs demo
    skus_demo = [
        ('AEL001', '7501234567890', 'Laptop Gamer RTX 4060', 'Electrónica alta gama', 'A', 2.5, 35, 25, 3, 3500000, 0, 0),
        ('AEL002', '7501234567891', 'Mouse Inalámbrico Pro', 'Accesorios gaming', 'A', 0.15, 12, 8, 3, 150000, 0, 0),
        ('BHO001', '7501234567892', 'Sartén Antiadherente 28cm', 'Cocina hogar', 'B', 0.8, 30, 28, 5, 85000, 0, 0),
        ('BHO002', '7501234567893', 'Juego Sábanas Queen', 'Textiles hogar', 'B', 1.2, 40, 30, 8, 120000, 0, 0),
        ('CDE001', '7501234567894', 'Pelota Fútbol Talla 5', 'Deportes', 'C', 0.45, 22, 22, 22, 45000, 0, 0),
        ('CDE002', '7501234567895', 'Libro Python Avanzado', 'Libros técnicos', 'C', 0.6, 23, 15, 3, 95000, 0, 0),
    ]
    for s in skus_demo:
        conn.execute("""INSERT OR IGNORE INTO skus (sku, ean, nombre, descripcion, clase_abc, peso_kg, largo_cm, ancho_cm, alto_cm, valor_unitario, requiere_lote, requiere_vencimiento)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""", s)

    # Ubicaciones
    ubicaciones = [
        ('PICKING_A-01', 'PICKING_A', 'DINAMICA', 100, 60, 'A', '{"x": 5, "y": 2, "z": 1}'),
        ('PICKING_A-02', 'PICKING_A', 'DINAMICA', 100, 45, 'A', '{"x": 8, "y": 2, "z": 1}'),
        ('PICKING_B-01', 'PICKING_B', 'ESTANTERIA', 80, 40, 'B', '{"x": 15, "y": 5, "z": 2}'),
        ('PICKING_B-02', 'PICKING_B', 'ESTANTERIA', 80, 30, 'B', '{"x": 18, "y": 5, "z": 2}'),
        ('PICKING_C-01', 'PICKING_C', 'PISO', 50, 20, 'C', '{"x": 30, "y": 10, "z": 1}'),
        ('REABAST-01', 'REABAST', 'ESTANTERIA', 300, 150, 'A', '{"x": 40, "y": 2, "z": 3}'),
        ('DEVOLUCIONES-01', 'DEVOLUCIONES', 'PISO', 200, 50, None, '{"x": 50, "y": 1, "z": 1}'),
        ('RECEPCION-01', 'RECEPCION', 'PISO', 150, 30, None, '{"x": 1, "y": 1, "z": 1}'),
        ('DESPACHO-01', 'DESPACHO', 'PISO', 100, 25, None, '{"x": 55, "y": 1, "z": 1}'),
    ]
    for u in ubicaciones:
        conn.execute("""INSERT OR IGNORE INTO ubicaciones (id_ubicacion, zona, tipo, capacidad_max, ocupacion_actual, clase_abc, coordenadas_json)
                        VALUES (?, ?, ?, ?, ?, ?, ?)""", u)

    # Inventario inicial
    inv = [
        ('AEL001', 'PICKING_A-01', 'SIN_LOTE', None, 50, 5, 0),
        ('AEL002', 'PICKING_A-02', 'SIN_LOTE', None, 80, 3, 0),
        ('BHO001', 'PICKING_B-01', 'SIN_LOTE', None, 60, 2, 0),
        ('BHO002', 'PICKING_B-02', 'SIN_LOTE', None, 40, 1, 0),
        ('CDE001', 'PICKING_C-01', 'SIN_LOTE', None, 30, 0, 0),
        ('CDE002', 'PICKING_C-01', 'SIN_LOTE', None, 25, 0, 0),
        ('AEL001', 'REABAST-01', 'SIN_LOTE', None, 200, 0, 0),
        ('AEL002', 'REABAST-01', 'SIN_LOTE', None, 300, 0, 0),
        ('BHO001', 'REABAST-01', 'SIN_LOTE', None, 150, 0, 0),
    ]
    for i in inv:
        conn.execute("""INSERT OR IGNORE INTO inventario (sku, id_ubicacion, lote, fecha_vencimiento, cantidad_disponible, cantidad_reservada, cantidad_bloqueada)
                        VALUES (?, ?, ?, ?, ?, ?, ?)""", i)

    # Usuarios demo
    users = [
        ('11111111-1111-1111-1111-111111111111', 'coord.operaciones@empresa.com', 'Carlos Méndez', 'COORDINADOR_OLAS', 'TODAS', 1, 'KEYCLOAK'),
        ('22222222-2222-2222-2222-222222222222', 'analista.datos@empresa.com', 'Ana Analista', 'ANALISTA_DATOS', 'TODAS', 1, 'KEYCLOAK'),
        ('33333333-3333-3333-3333-333333333333', 'admin.wms@empresa.com', 'Admin WMS', 'ADMIN_WMS', 'TODAS', 1, 'KEYCLOAK'),
        ('44444444-4444-4444-4444-444444444444', 'picker1@empresa.com', 'Juan Picker', 'PICKER', 'PICKING_A', 1, 'KEYCLOAK'),
        ('55555555-5555-5555-5555-555555555555', 'picker2@empresa.com', 'María Picker', 'PICKER', 'PICKING_B', 1, 'KEYCLOAK'),
        ('66666666-6666-6666-6666-666666666666', 'packer1@empresa.com', 'Pedro Packer', 'PACKER', 'DESPACHO', 1, 'KEYCLOAK'),
    ]
    for u in users:
        conn.execute("""INSERT OR IGNORE INTO usuarios (id_usuario, email, nombre, rol, zona_asignada, activo, auth_provider)
                        VALUES (?, ?, ?, ?, ?, ?, ?)""", u)

    # Packing estaciones
    estaciones = [
        ('PACK-01', 'servientrega', 1, 1),
        ('PACK-02', 'coordinadora', 1, 1),
        ('PACK-03', 'servientrega', 1, 1),
    ]
    for e in estaciones:
        conn.execute("INSERT OR IGNORE INTO packing_estaciones (codigo, id_transportadora, tiene_bascula, tiene_impresora) VALUES (?, ?, ?, ?)", e)

    # Reglas calidad básicas
    reglas = [
        ('sku_not_null', 'skus', 'sku', 'NOT_NULL', '{}', 'CRITICAL', 'SKU es clave primaria'),
        ('sku_unique', 'skus', 'sku', 'UNIQUE', '{}', 'CRITICAL', 'SKU debe ser único'),
        ('ean_format', 'skus', 'ean', 'REGEX', '{"pattern": "^\\d{13}$"}', 'ERROR', 'EAN-13 formato estándar'),
        ('peso_positivo', 'skus', 'peso_kg', 'RANGE', '{"min": 0.001, "max": 500}', 'ERROR', 'Peso positivo y realista'),
        ('ubicacion_capacidad', 'ubicaciones', 'capacidad_max', 'RANGE', '{"min": 1, "max": 10000}', 'ERROR', 'Capacidad razonable'),
        ('pedido_fecha_promesa_futura', 'pedidos', 'fecha_promesa', 'CUSTOM_SQL', '{"sql": "fecha_promesa > fecha_creacion"}', 'ERROR', 'Promesa posterior a creación'),
        ('cantidad_positiva_lineas', 'lineas_pedido', 'cantidad', 'RANGE', '{"min": 1}', 'ERROR', 'Cantidad línea > 0'),
        ('inventario_no_negativo', 'inventario', 'cantidad_disponible', 'RANGE', '{"min": 0}', 'CRITICAL', 'Stock nunca negativo'),
    ]
    for r in reglas:
        conn.execute("""INSERT OR IGNORE INTO reglas_calidad (nombre, tabla_objetivo, columna_objetivo, tipo_validacion, parametros_json, severidad, descripcion)
                        VALUES (?, ?, ?, ?, ?, ?, ?)""", r)

    conn.commit()
    print("  ✅ Datos demo creados")

def verify_data(conn):
    """Verifica datos cargados"""
    print("\n🔍 Verificación de datos:")
    tablas = ['canales', 'transportadoras', 'skus', 'ubicaciones', 'inventario', 'usuarios', 'packing_estaciones', 'reglas_calidad', 'pedidos', 'lineas_pedido', 'olas', 'picking_tareas', 'packing_tareas', 'devoluciones', 'eventos_proceso', 'outbox_eventos', 'reglas_calidad', 'logs_calidad']
    for t in tablas:
        try:
            count = conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
            print(f"  {t}: {count} registros")
        except:
            print(f"  {t}: ERROR (tabla no existe)")

def main():
    print("=" * 60)
    print("INICIALIZADOR BD - WMS E-commerce Fulfillment")
    print("Proyecto SISINFO 2026")
    print("=" * 60)

    # Eliminar BD anterior si existe
    if DB_PATH.exists():
        print(f"🗑️  Eliminando BD anterior: {DB_PATH}")
        DB_PATH.unlink()

    # Crear directorio data si no existe
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    conn = get_conn()

    try:
        # 1. Crear esquema
        load_schema(conn)

        # 2. Cargar CSVs si existen, sino crear datos demo
        any_loaded = False
        for table, csv_file in CSV_FILES.items():
            csv_path = DATA_DIR / csv_file
            if csv_path.exists():
                load_csv_to_table(conn, table, csv_path)
                any_loaded = True

        if not any_loaded:
            print("\n📦 No se encontraron CSVs, creando datos demo...")
            create_demo_data(conn)

        # 3. Verificar
        verify_data(conn)

        print(f"\n✅ Base de datos lista: {DB_PATH}")
        print(f"   Tamaño: {DB_PATH.stat().st_size / 1024:.1f} KB")

    except Exception as e:
        print(f"\n❌ Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        conn.close()


if __name__ == '__main__':
    main()