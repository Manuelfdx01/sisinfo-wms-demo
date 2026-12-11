#!/usr/bin/env python3
"""
Inicializador Base de Datos - WMS E-commerce Fulfillment
Crea esquema SQLite + carga datos de prueba desde CSVs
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
SCHEMA_PATH = Path(__file__).parent.parent / 'models' / 'sql' / 'schema.sql'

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

# ─── FUNCIONES AUX ───────────────────────────────────────────────────────

def get_conn():
    """Conexión SQLite con foreign keys activadas"""
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON")
    conn.row_factory = sqlite3.Row
    return conn

def load_schema(conn):
    """Carga esquema desde schema.sql (adaptado a SQLite)"""
    print("📋 Cargando esquema SQL...")
    with open(SCHEMA_PATH, 'r') as f:
        schema = f.read()

    # Adaptaciones PostgreSQL -> SQLite
    schema = schema.replace('BIGSERIAL', 'INTEGER PRIMARY KEY AUTOINCREMENT')
    schema = schema.replace('UUID PRIMARY KEY DEFAULT gen_random_uuid()', 'TEXT PRIMARY KEY')
    schema = schema.replace('UUID', 'TEXT')
    schema = schema.replace('TIMESTAMPTZ', 'TEXT')
    schema = schema.replace('JSONB', 'TEXT')
    schema = schema.replace('DECIMAL(', 'REAL')  # SQLite usa REAL
    schema = schema.replace('GENERATED ALWAYS AS', '')
    schema = schema.replace('STORED', '')
    schema = schema.replace('ON CONFLICT (id_canal) DO NOTHING', '')
    schema = schema.replace('ON CONFLICT (email) DO NOTHING', '')
    schema = schema.replace('ON CONFLICT (nombre) DO NOTHING', '')
    schema = schema.replace('ON CONFLICT (codigo) DO NOTHING', '')

    # Ejecutar en chunks (separar por ;)
    statements = [s.strip() for s in schema.split(';') if s.strip() and not s.strip().startswith('--')]
    for stmt in statements:
        try:
            conn.execute(stmt)
        except sqlite3.OperationalError as e:
            # Ignorar errores de columnas computadas, etc.
            if 'GENERATED' not in stmt and 'STORED' not in stmt:
                print(f"  ⚠️  {e}")
    conn.commit()
    print("  ✅ Esquema cargado")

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

    # Filtrar columnas que existen en la tabla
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
        # Stock reabastecimiento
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
    tablas = ['canales', 'transportadoras', 'skus', 'ubicaciones', 'inventario', 'usuarios', 'packing_estaciones', 'reglas_calidad']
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
        # 1. Cargar esquema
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