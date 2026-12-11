#!/usr/bin/env python3
"""
Generador de datos sintéticos para demo WMS E-commerce
Proyecto SISINFO 2026

Genera CSVs realistas para: pedidos, SKUs, ubicaciones, inventario, usuarios
"""

import csv
import random
import uuid
from datetime import datetime, timedelta
from faker import Faker
import argparse
import os

fake = Faker('es_CO')
random.seed(42)
Faker.seed(42)

# ─── CONFIGURACIÓN ──────────────────────────────────────────────────────
CANALES = ['mercado_libre', 'tienda_propia', 'amazon', 'linio']
TRANSPORTADORAS = ['servientrega', 'coordinadora', 'envia']
ZONAS_PICKING = ['PICKING_A', 'PICKING_B', 'PICKING_C']
ESTADOS_PEDIDO = ['NUEVO', 'VALIDADO', 'EN_OLA', 'PICKING', 'PACKING', 'LISTO_DESPACHO', 'DESPACHADO', 'ENTREGADO', 'DEVUELTO', 'CANCELADO']
TIPOS_SLA = ['MISMO_DIA', 'ESTANDAR']
CLASES_ABC = ['A', 'B', 'C']

# Distribución ABC: 20% A (80% líneas), 30% B (15% líneas), 50% C (5% líneas)
SKU_CLASE_WEIGHTS = {'A': 0.80, 'B': 0.15, 'C': 0.05}

# ─── GENERADORES ────────────────────────────────────────────────────────

def generar_skus(n=30, output_dir='../data'):
    """Genera SKUs con distribución ABC realista"""
    skus = []
    categorias = ['Electrónica', 'Hogar', 'Deportes', 'Ropa', 'Belleza', 'Juguetes', 'Libros', 'Automotriz']
    
    # Clase A: 6 SKUs (20%) - alta rotación
    # Clase B: 9 SKUs (30%) - media
    # Clase C: 15 SKUs (50%) - baja
    n_a = max(1, int(n * 0.2))
    n_b = max(1, int(n * 0.3))
    n_c = n - n_a - n_b
    
    for i, clase in enumerate(['A']*n_a + ['B']*n_b + ['C']*n_c):
        cat = random.choice(categorias)
        sku = f"{clase}{cat[:3].upper()}{i+1:03d}"
        
        if clase == 'A':
            peso = round(random.uniform(0.1, 2.0), 3)
            valor = round(random.uniform(50000, 500000), 2)
            dims = (round(random.uniform(10, 30),1), round(random.uniform(5, 20),1), round(random.uniform(2, 15),1))
        elif clase == 'B':
            peso = round(random.uniform(0.5, 5.0), 3)
            valor = round(random.uniform(20000, 200000), 2)
            dims = (round(random.uniform(15, 40),1), round(random.uniform(10, 30),1), round(random.uniform(5, 25),1))
        else:
            peso = round(random.uniform(0.05, 1.0), 3)
            valor = round(random.uniform(5000, 80000), 2)
            dims = (round(random.uniform(5, 20),1), round(random.uniform(3, 15),1), round(random.uniform(1, 10),1))
        
        skus.append({
            'sku': sku,
            'ean': fake.ean13(),
            'nombre': f"{cat} {fake.word().capitalize()} {fake.word().capitalize()} {clase}",
            'descripcion': fake.sentence(nb_words=10),
            'clase_abc': clase,
            'peso_kg': peso,
            'largo_cm': dims[0],
            'ancho_cm': dims[1],
            'alto_cm': dims[2],
            'valor_unitario': valor,
            'requiere_lote': clase == 'A' and random.random() < 0.3,
            'requiere_vencimiento': clase == 'A' and random.random() < 0.2,
            'activo': True
        })
    
    filepath = os.path.join(output_dir, 'skus_ejemplo.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=skus[0].keys())
        writer.writeheader()
        writer.writerows(skus)
    print(f"✅ Generados {len(skus)} SKUs → {filepath}")
    return skus


def generar_ubicaciones(n=20, output_dir='../data'):
    """Genera ubicaciones con slotting ABC"""
    ubicaciones = []
    tipos = ['ESTANTERIA', 'DINAMICA', 'PISO']
    
    # Distribuir por zonas ABC
    n_a = max(1, int(n * 0.3))  # Zona A: más ubicaciones para clase A
    n_b = max(1, int(n * 0.3))
    n_c = n - n_a - n_b
    
    zonas_plan = ['PICKING_A']*n_a + ['PICKING_B']*n_b + ['PICKING_C']*n_c + ['REABAST']*2 + ['DEVOLUCIONES']*1 + ['RECEPCION']*1 + ['DESPACHO']*1
    random.shuffle(zonas_plan)
    zonas_plan = zonas_plan[:n]
    
    for i, zona in enumerate(zonas_plan):
        if 'PICKING' in zona:
            tipo = random.choice(tipos)
            cap = random.randint(50, 200) if tipo != 'PISO' else random.randint(20, 100)
            clase = zona[-1]  # A, B, C
        elif zona == 'REABAST':
            tipo = 'ESTANTERIA'
            cap = random.randint(200, 500)
            clase = random.choice(['A','B','C'])
        elif zona == 'DEVOLUCIONES':
            tipo = 'PISO'
            cap = random.randint(100, 300)
            clase = None
        else:
            tipo = 'PISO'
            cap = random.randint(50, 150)
            clase = None
        
        ubicaciones.append({
            'id_ubicacion': f"{zona}-{i+1:02d}",
            'zona': zona,
            'tipo': tipo,
            'capacidad_max': cap,
            'ocupacion_actual': random.randint(0, int(cap*0.8)),
            'clase_abc': clase if clase else '',
            'coordenadas_json': f'{{"x": {random.randint(1,50)}, "y": {random.randint(1,20)}, "z": {random.randint(1,5)}}}',
            'activa': True
        })
    
    filepath = os.path.join(output_dir, 'ubicaciones_ejemplo.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=ubicaciones[0].keys())
        writer.writeheader()
        writer.writerows(ubicaciones)
    print(f"✅ Generadas {len(ubicaciones)} ubicaciones → {filepath}")
    return ubicaciones


def generar_pedidos(n=50, skus=None, output_dir='../data'):
    """Genera pedidos realistas con distribución de líneas por tipo"""
    if not skus:
        raise ValueError("Se requiere lista de SKUs")
    
    pedidos = []
    lineas_pedido = []
    
    # Perfiles de pedido
    perfiles = [
        {'tipo': 'SIMPLE', 'peso': 0.25, 'lineas_range': (1, 1), 'clase_pref': 'A', 'sla': 'MISMO_DIA'},
        {'tipo': 'TIPICO', 'peso': 0.60, 'lineas_range': (2, 3), 'clase_pref': None, 'sla': 'MISMO_DIA'},
        {'tipo': 'GRANDE', 'peso': 0.15, 'lineas_range': (4, 8), 'clase_pref': None, 'sla': 'ESTANDAR'},
    ]
    
    for i in range(n):
        # Seleccionar perfil
        r = random.random()
        if r < 0.25:
            perfil = perfiles[0]
        elif r < 0.85:
            perfil = perfiles[1]
        else:
            perfil = perfiles[2]
        
        n_lineas = random.randint(*perfil['lineas_range'])
        id_pedido = str(uuid.uuid4())
        id_canal = random.choice(CANALES)
        
        # Fechas
        fecha_creacion = fake.date_time_between(start_date='-7d', end_date='now', tzinfo=None)
        if perfil['sla'] == 'MISMO_DIA':
            horas_sla = random.choice([4, 6, 8, 12])
            fecha_promesa = fecha_creacion + timedelta(hours=horas_sla)
        else:
            horas_sla = random.choice([24, 48, 72])
            fecha_promesa = fecha_creacion + timedelta(hours=horas_sla)
        
        # Seleccionar SKUs para este pedido
        if perfil['clase_pref'] == 'A':
            skus_disponibles = [s for s in skus if s['clase_abc'] == 'A']
        else:
            skus_disponibles = skus
        
        skus_pedido = random.sample(skus_disponibles, min(n_lineas, len(skus_disponibles)))
        
        total_lineas = 0
        total_unidades = 0
        valor_total = 0
        
        for j, sku_info in enumerate(skus_pedido):
            if perfil['tipo'] == 'SIMPLE':
                cant = random.randint(1, 3)
            elif perfil['tipo'] == 'TIPICO':
                cant = random.randint(1, 5)
            else:
                cant = random.randint(1, 10)
            
            id_linea = str(uuid.uuid4())
            precio = sku_info['valor_unitario'] * random.uniform(0.9, 1.1)  # Variación precio
            subtotal = cant * precio
            
            lineas_pedido.append({
                'id_linea': id_linea,
                'id_pedido': id_pedido,
                'sku': sku_info['sku'],
                'cantidad': cant,
                'cantidad_pickeda': 0,
                'cantidad_empaquetada': 0,
                'ubicacion_sugerida': '',
                'precio_unitario': round(precio, 2),
            })
            
            total_lineas += 1
            total_unidades += cant
            valor_total += subtotal
        
        estado = random.choices(
            ESTADOS_PEDIDO,
            weights=[5, 10, 15, 15, 15, 10, 15, 10, 3, 2]
        )[0]
        
        pedidos.append({
            'id_pedido': id_pedido,
            'id_canal': id_canal,
            'id_cliente': str(uuid.uuid4()),
            'canal_pedido_id': f"{id_canal[:3].upper()}-{fake.bothify('??-#######')}",
            'fecha_creacion': fecha_creacion.isoformat(),
            'fecha_promesa': fecha_promesa.isoformat(),
            'sla_horas': horas_sla,
            'estado': estado,
            'prioridad': random.randint(1, 10),
            'total_lineas': total_lineas,
            'total_unidades': total_unidades,
            'valor_total': round(valor_total, 2),
            'metadata_json': '{}'
        })
    
    # Guardar pedidos
    filepath_ped = os.path.join(output_dir, 'pedidos_ejemplo.csv')
    with open(filepath_ped, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=pedidos[0].keys())
        writer.writeheader()
        writer.writerows(pedidos)
    print(f"✅ Generados {len(pedidos)} pedidos → {filepath_ped}")
    
    # Guardar líneas
    filepath_lin = os.path.join(output_dir, 'lineas_pedido_ejemplo.csv')
    with open(filepath_lin, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=lineas_pedido[0].keys())
        writer.writeheader()
        writer.writerows(lineas_pedido)
    print(f"✅ Generadas {len(lineas_pedido)} líneas de pedido → {filepath_lin}")
    
    return pedidos, lineas_pedido


def generar_inventario(skus, ubicaciones, output_dir='../data'):
    """Genera inventario inicial coherente con slotting ABC"""
    inventario = []
    
    # Mapear ubicaciones por zona
    ubic_por_zona = {}
    for u in ubicaciones:
        zona = u['zona']
        if zona not in ubic_por_zona:
            ubic_por_zona[zona] = []
        ubic_por_zona[zona].append(u['id_ubicacion'])
    
    for sku in skus:
        clase = sku['clase_abc']
        zona_preferida = f'PICKING_{clase}'
        
        # Stock principal en zona preferida
        if zona_preferida in ubic_por_zona and ubic_por_zona[zona_preferida]:
            ubi = random.choice(ubic_por_zona[zona_preferida])
            cant = random.randint(50, 300) if clase == 'A' else random.randint(20, 150) if clase == 'B' else random.randint(5, 50)
            inventario.append({
                'sku': sku['sku'],
                'id_ubicacion': ubi,
                'lote': f"L{fake.bothify('####')}" if sku['requiere_lote'] else 'SIN_LOTE',
                'fecha_vencimiento': (datetime.now() + timedelta(days=random.randint(30, 365))).date().isoformat() if sku['requiere_vencimiento'] else '',
                'cantidad_disponible': cant,
                'cantidad_reservada': random.randint(0, int(cant*0.2)),
                'cantidad_bloqueada': 0
            })
        
        # Stock de reabastecimiento en REABAST
        if 'REABAST' in ubic_por_zona and ubic_por_zona['REABAST']:
            ubi = random.choice(ubic_por_zona['REABAST'])
            cant = random.randint(100, 500) if clase == 'A' else random.randint(50, 300) if clase == 'B' else random.randint(20, 100)
            inventario.append({
                'sku': sku['sku'],
                'id_ubicacion': ubi,
                'lote': f"L{fake.bothify('####')}" if sku['requiere_lote'] else 'SIN_LOTE',
                'fecha_vencimiento': (datetime.now() + timedelta(days=random.randint(60, 720))).date().isoformat() if sku['requiere_vencimiento'] else '',
                'cantidad_disponible': cant,
                'cantidad_reservada': 0,
                'cantidad_bloqueada': 0
            })
    
    filepath = os.path.join(output_dir, 'inventario_ejemplo.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=inventario[0].keys())
        writer.writeheader()
        writer.writerows(inventario)
    print(f"✅ Generados {len(inventario)} registros inventario → {filepath}")
    return inventario


def generar_usuarios_demo(output_dir='../data'):
    """Genera usuarios demo para RBAC"""
    usuarios = [
        {'id_usuario': str(uuid.uuid4()), 'email': 'coord.operaciones@empresa.com', 'nombre': 'Carlos Méndez', 'rol': 'COORDINADOR_OLAS', 'zona_asignada': 'TODAS', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'coord.inbound@empresa.com', 'nombre': 'Laura Inbound', 'rol': 'COORDINADOR_INBOUND', 'zona_asignada': 'RECEPCION', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'coord.almacen@empresa.com', 'nombre': 'Pedro Almacén', 'rol': 'COORDINADOR_ALMACENAMIENTO', 'zona_asignada': 'TODAS', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'coord.outbound@empresa.com', 'nombre': 'Sofía Outbound', 'rol': 'COORDINADOR_OUTBOUND', 'zona_asignada': 'DESPACHO', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'coord.devoluciones@empresa.com', 'nombre': 'Andrés Devoluciones', 'rol': 'COORDINADOR_DEVOLUCIONES', 'zona_asignada': 'DEVOLUCIONES', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'analista.datos@empresa.com', 'nombre': 'Ana Analista', 'rol': 'ANALISTA_DATOS', 'zona_asignada': 'TODAS', 'activo': True, 'auth_provider': 'KEYCLOAK'},
        {'id_usuario': str(uuid.uuid4()), 'email': 'admin.wms@empresa.com', 'nombre': 'Admin Sistema', 'rol': 'ADMIN_WMS', 'zona_asignada': 'TODAS', 'activo': True, 'auth_provider': 'KEYCLOAK'},
    ]
    
    # Pickers por zona
    for zona in ['PICKING_A', 'PICKING_B', 'PICKING_C']:
        for i in range(2):
            usuarios.append({
                'id_usuario': str(uuid.uuid4()),
                'email': f'picker_{zona.lower()}_{i+1}@empresa.com',
                'nombre': f'Picker {zona[-1]}-{i+1}',
                'rol': 'PICKER',
                'zona_asignada': zona,
                'activo': True,
                'auth_provider': 'KEYCLOAK'
            })
    
    # Packers
    for i in range(3):
        usuarios.append({
            'id_usuario': str(uuid.uuid4()),
            'email': f'packer_{i+1}@empresa.com',
            'nombre': f'Packer {i+1}',
            'rol': 'PACKER',
            'zona_asignada': 'DESPACHO',
            'activo': True,
            'auth_provider': 'KEYCLOAK'
        })
    
    filepath = os.path.join(output_dir, 'usuarios_ejemplo.csv')
    with open(filepath, 'w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=usuarios[0].keys())
        writer.writeheader()
        writer.writerows(usuarios)
    print(f"✅ Generados {len(usuarios)} usuarios → {filepath}")
    return usuarios


def main():
    parser = argparse.ArgumentParser(description='Genera datos sintéticos para demo WMS')
    parser.add_argument('--pedidos', type=int, default=50, help='Número de pedidos')
    parser.add_argument('--skus', type=int, default=30, help='Número de SKUs')
    parser.add_argument('--ubicaciones', type=int, default=20, help='Número de ubicaciones')
    parser.add_argument('--output', type=str, default='../data', help='Directorio salida')
    args = parser.parse_args()
    
    os.makedirs(args.output, exist_ok=True)
    
    print(f"\n🏭 Generando datos demo WMS E-commerce")
    print(f"   Pedidos: {args.pedidos} | SKUs: {args.skus} | Ubicaciones: {args.ubicaciones}")
    print(f"   Salida: {args.output}\n")
    
    skus = generar_skus(args.skus, args.output)
    ubicaciones = generar_ubicaciones(args.ubicaciones, args.output)
    pedidos, lineas = generar_pedidos(args.pedidos, skus, args.output)
    inventario = generar_inventario(skus, ubicaciones, args.output)
    usuarios = generar_usuarios_demo(args.output)
    
    print(f"\n✅ Generación completada. Archivos en {args.output}/")
    print(f"   - skus_ejemplo.csv ({len(skus)})")
    print(f"   - ubicaciones_ejemplo.csv ({len(ubicaciones)})")
    print(f"   - pedidos_ejemplo.csv ({len(pedidos)})")
    print(f"   - lineas_pedido_ejemplo.csv ({len(lineas)})")
    print(f"   - inventario_ejemplo.csv ({len(inventario)})")
    print(f"   - usuarios_ejemplo.csv ({len(usuarios)})")


if __name__ == '__main__':
    main()