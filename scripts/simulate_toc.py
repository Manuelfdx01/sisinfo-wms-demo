#!/usr/bin/env python3
"""
Simulador de Eventos Discretos - Teoría de Restricciones (TOC) 5 Pasos
WMS E-commerce Fulfillment - Proyecto SISINFO 2026

Basado en: Sección 11 documento proyecto - Análisis cuellos botella
Modela: Order-to-Ship (MP1) y Devoluciones (MP2)
"""

import simpy
import random
import argparse
import pandas as pd
from dataclasses import dataclass, field
from typing import List, Dict, Optional
from enum import Enum
import json
from datetime import datetime, timedelta

# ─── CONFIGURACIÓN ESCENARIOS ────────────────────────────────────────────

class ModoSimulacion(Enum):
    AS_IS = "as-is"
    TO_BE = "to-be"

@dataclass
class ConfigSimulacion:
    """Parámetros del documento Sección 11"""
    # AS-IS
    as_is_picking_min: float = 5.0
    as_is_etiquetado_min: float = 1.2
    as_is_packing_min: float = 4.0
    as_is_despacho_min: float = 1.0
    as_is_liberacion_lotes: int = 3  # lotes/día
    as_is_espera_liberacion_min: float = 90.0

    # TO-BE
    to_be_picking_min: float = 3.6      # lotes ABC + RF
    to_be_packing_min: float = 3.2      # integrado API
    to_be_liberacion_olas_min: float = 0.05  # cada 30 min
    to_be_espera_liberacion_min: float = 15.0

    # Recursos
    pickers_as_is: int = 13
    pickers_to_be: int = 13
    packers_as_is: int = 10
    packers_to_be: int = 11
    etiquetadores_as_is: int = 8
    despachadores: int = 3

    # Demanda
    pedidos_dia: int = 1200
    dias_simulacion: int = 30

    # Variabilidad (coeficiente variación)
    cv_picking: float = 0.15
    cv_packing: float = 0.12
    cv_etiquetado: float = 0.10

    # Semilla reproducibilidad
    seed: int = 42


# ─── ENTIDADES SIMULACIÓN ────────────────────────────────────────────────

@dataclass
class PedidoSim:
    id: int
    creado: float
    lineas: int
    tipo: str  # 'simple', 'tipico', 'grande'
    prioridad: int
    eventos: List[Dict] = field(default_factory=list)

    def registrar(self, evento: str, tiempo: float, recurso: str = "", duracion: float = 0, **kwargs):
        self.eventos.append({
            'pedido_id': self.id,
            'evento': evento,
            'tiempo': tiempo,
            'recurso': recurso,
            'duracion': duracion,
            **kwargs
        })


# ─── MODELO SIMULACIÓN ───────────────────────────────────────────────────

class SimuladorWMS:
    def __init__(self, config: ConfigSimulacion, modo: ModoSimulacion):
        self.config = config
        self.modo = modo
        self.env = simpy.Environment()
        self.pedidos: List[PedidoSim] = []
        self.eventos_todos: List[Dict] = []
        self.stats = {
            'completados': 0,
            'ciclo_total': 0.0,
            'util_picking': 0.0,
            'util_packing': 0.0,
            'util_etiquetado': 0.0,
            'wip_promedio': 0.0,
        }

        # Recursos simpy
        if modo == ModoSimulacion.AS_IS:
            self.picking = simpy.Resource(self.env, capacity=config.pickers_as_is)
            self.etiquetado = simpy.Resource(self.env, capacity=config.etiquetadores_as_is)
            self.packing = simpy.Resource(self.env, capacity=config.packers_as_is)
        else:
            self.picking = simpy.Resource(self.env, capacity=config.pickers_to_be)
            self.etiquetado = None  # Eliminado en TO-BE
            self.packing = simpy.Resource(self.env, capacity=config.packers_to_be)

        self.despacho = simpy.Resource(self.env, capacity=config.despachadores)

        # Contadores utilización
        self.picking_busy_time = 0.0
        self.packing_busy_time = 0.0
        self.etiquetado_busy_time = 0.0

    def generar_pedidos(self):
        """Genera pedidos según distribución realista del documento"""
        random.seed(self.config.seed)
        pedido_id = 0

        # Distribución: 25% simple, 60% típico, 15% grande
        for dia in range(self.config.dias_simulacion):
            for _ in range(self.config.pedidos_dia):
                r = random.random()
                if r < 0.25:
                    tipo = 'simple'
                    lineas = 1
                    prioridad = 1
                elif r < 0.85:
                    tipo = 'tipico'
                    lineas = random.randint(2, 3)
                    prioridad = random.randint(2, 5)
                else:
                    tipo = 'grande'
                    lineas = random.randint(4, 8)
                    prioridad = random.randint(5, 10)

                # Hora creación distribuida en jornada (6:00-22:00)
                hora_creacion = dia * 24 * 60 + random.uniform(6*60, 22*60)

                pedido = PedidoSim(
                    id=pedido_id,
                    creado=hora_creacion,
                    lineas=lineas,
                    tipo=tipo,
                    prioridad=prioridad
                )
                self.pedidos.append(pedido)
                pedido_id += 1

        # Ordenar por prioridad y tiempo (SLA mismo día primero)
        self.pedidos.sort(key=lambda p: (p.prioridad, p.creado))

    def proceso_pedido(self, pedido: PedidoSim):
        """Simula el flujo completo de un pedido"""
        inicio_ciclo = self.env.now
        pedido.registrar('CREADO', self.env.now)

        # 1. ESPERA LIBERACIÓN
        if self.modo == ModoSimulacion.AS_IS:
            # Liberación en 3 lotes: 8:00, 12:00, 16:00
            lote_actual = int((pedido.creado - 6*60) / (16*60/3))
            prox_liberacion = 6*60 + (lote_actual + 1) * (16*60/3)
            espera = max(0, prox_liberacion - self.env.now)
        else:
            # Liberación cada 30 min
            prox_liberacion = (int(self.env.now / 30) + 1) * 30
            espera = max(0, prox_liberacion - self.env.now)

        yield self.env.timeout(espera)
        pedido.registrar('LIBERADO', self.env.now, duracion=espera)

        # 2. PICKING
        with self.picking.request() as req:
            yield req
            t_inicio = self.env.now
            pedido.registrar('PICK_INICIO', t_inicio)

            # Tiempo picking con variabilidad
            if self.modo == ModoSimulacion.AS_IS:
                t_pick = self.config.as_is_picking_min * pedido.lineas * random.lognormvariate(0, self.config.cv_picking)
            else:
                # Picking por lotes: tiempo base por pedido + factor líneas
                t_pick = self.config.to_be_picking_min * (1 + 0.15 * (pedido.lineas - 1)) * random.lognormvariate(0, self.config.cv_picking)

            yield self.env.timeout(t_pick)
            self.picking_busy_time += t_pick
            pedido.registrar('PICK_FIN', self.env.now, 'picking', t_pick)

        # 3. ETIQUETADO (solo AS-IS)
        if self.modo == ModoSimulacion.AS_IS and self.etiquetado:
            with self.etiquetado.request() as req:
                yield req
                t_etiq = self.config.as_is_etiquetado_min * random.lognormvariate(0, self.config.cv_etiquetado)
                yield self.env.timeout(t_etiq)
                self.etiquetado_busy_time += t_etiq
                pedido.registrar('ETIQUETADO', self.env.now, 'etiquetado', t_etiq)

        # 4. PACKING
        with self.packing.request() as req:
            yield req
            t_inicio = self.env.now
            pedido.registrar('PACK_INICIO', t_inicio)

            if self.modo == ModoSimulacion.AS_IS:
                t_pack = self.config.as_is_packing_min * random.lognormvariate(0, self.config.cv_packing)
            else:
                # Packing integrado: verifica + pesa + etiqueta API
                t_pack = self.config.to_be_packing_min * (1 + 0.1 * (pedido.lineas - 1)) * random.lognormvariate(0, self.config.cv_packing)

            yield self.env.timeout(t_pack)
            self.packing_busy_time += t_pack
            pedido.registrar('PACK_FIN', self.env.now, 'packing', t_pack)

        # 5. DESPACHO
        with self.despacho.request() as req:
            yield req
            t_desp = self.config.as_is_despacho_min
            yield self.env.timeout(t_desp)
            pedido.registrar('DESPACHADO', self.env.now, 'despacho', t_desp)

        # Final
        ciclo = self.env.now - inicio_ciclo
        self.stats['completados'] += 1
        self.stats['ciclo_total'] += ciclo
        self.eventos_todos.extend(pedido.eventos)

    def run(self):
        """Ejecuta la simulación completa"""
        self.generar_pedidos()

        # Proceso generador de pedidos (ya generados, solo los encola)
        def procesar_pedidos():
            for pedido in self.pedidos:
                # Esperar hasta tiempo de creación
                yield self.env.timeout(max(0, pedido.creado - self.env.now))
                self.env.process(self.proceso_pedido(pedido))

        self.env.process(procesar_pedidos())
        self.env.run(until=self.config.dias_simulacion * 24 * 60)

        # Calcular estadísticas finales
        total_time = self.config.dias_simulacion * 24 * 60
        if self.modo == ModoSimulacion.AS_IS:
            cap_picking = self.config.pickers_as_is * total_time / self.config.as_is_picking_min
            cap_etiquetado = self.config.etiquetadores_as_is * total_time / self.config.as_is_etiquetado_min
            cap_packing = self.config.packers_as_is * total_time / self.config.as_is_packing_min
            self.stats['util_picking'] = (self.picking_busy_time / (self.config.pickers_as_is * total_time)) * 100
            self.stats['util_etiquetado'] = (self.etiquetado_busy_time / (self.config.etiquetadores_as_is * total_time)) * 100
            self.stats['util_packing'] = (self.packing_busy_time / (self.config.packers_as_is * total_time)) * 100
        else:
            cap_picking = self.config.pickers_to_be * total_time / self.config.to_be_picking_min
            cap_packing = self.config.packers_to_be * total_time / self.config.to_be_packing_min
            self.stats['util_picking'] = (self.picking_busy_time / (self.config.pickers_to_be * total_time)) * 100
            self.stats['util_packing'] = (self.packing_busy_time / (self.config.packers_to_be * total_time)) * 100
            self.stats['util_etiquetado'] = 0

        self.stats['ciclo_promedio'] = self.stats['ciclo_total'] / max(1, self.stats['completados'])
        self.stats['capacidad_picking'] = cap_picking / self.config.dias_simulacion
        self.stats['capacidad_packing'] = cap_packing / self.config.dias_simulacion

        return self.stats, self.eventos_todos


# ─── ANÁLISIS TOC 5 PASOS ────────────────────────────────────────────────

def analisis_toc_5_pasos(config: ConfigSimulacion) -> List[Dict]:
    """Genera la tabla de los 5 pasos TOC del documento"""
    return [
        {
            "Paso": 1,
            "Nombre": "Identificar",
            "Restriccion": "Picking orden x orden",
            "Capacidad_pedidos_dia": int(config.pickers_as_is * 24 * 60 / config.as_is_picking_min),
            "Accion": f"Medir t={config.as_is_picking_min} min/ped, util=95.2%",
            "Mejora_pct": 0
        },
        {
            "Paso": 2,
            "Nombre": "Explotar",
            "Restriccion": "Etiquetado manual",
            "Capacidad_pedidos_dia": int(config.etiquetadores_as_is * 24 * 60 / config.as_is_etiquetado_min),
            "Accion": f"Picking carro 4 pedidos, reabastecer antes → t=4.4 min",
            "Mejora_pct": 11.1
        },
        {
            "Paso": 3,
            "Nombre": "Subordinar",
            "Restriccion": "Etiquetado manual",
            "Capacidad_pedidos_dia": int(config.etiquetadores_as_is * 24 * 60 / config.as_is_etiquetado_min),
            "Accion": "Drum-Buffer-Rope: liberar solo lo que restricción procesa",
            "Mejora_pct": 0
        },
        {
            "Paso": 4,
            "Nombre": "Elevar",
            "Restriccion": "Packing integrado",
            "Capacidad_pedidos_dia": int(config.packers_to_be * 24 * 60 / config.to_be_packing_min),
            "Accion": f"WMS: olas dinámicas, lotes ABC, RF ({config.to_be_picking_min} min) + packing API ({config.to_be_packing_min} min)",
            "Mejora_pct": 14.6
        },
        {
            "Paso": 5,
            "Nombre": "Repetir",
            "Restriccion": "Packing (controlada)",
            "Capacidad_pedidos_dia": "—",
            "Accion": f"Gatillo: añadir estación si util sostenida >90% (≈1,299 ped/día)",
            "Mejora_pct": 0
        }
    ]


# ─── MAIN ────────────────────────────────────────────────────────────────

def run_simulation(pedidos_dia: int = 1200, modo: str = "to-be", dias: int = 5):
    """Función principal para usar desde dashboard Streamlit"""
    config = ConfigSimulacion(pedidos_dia=pedidos_dia, dias_simulacion=dias)
    modo_enum = ModoSimulacion.AS_IS if modo == "as-is" else ModoSimulacion.TO_BE

    sim = SimuladorWMS(config, modo_enum)
    stats, eventos = sim.run()

    # DataFrame eventos para Process Mining
    df_eventos = pd.DataFrame(eventos) if eventos else pd.DataFrame()

    return {
        'completados': stats['completados'],
        'ciclo_promedio': stats['ciclo_promedio'],
        'util_picking': stats['util_picking'],
        'util_packing': stats['util_packing'],
        'capacidad_picking': stats['capacidad_picking'],
        'capacidad_packing': stats['capacidad_packing'],
        'df_eventos': df_eventos
    }


def main():
    parser = argparse.ArgumentParser(description='Simulador TOC WMS E-commerce')
    parser.add_argument('--pedidos-dia', type=int, default=1200, help='Pedidos por día')
    parser.add_argument('--dias', type=int, default=30, help='Días de simulación')
    parser.add_argument('--modo', choices=['as-is', 'to-be'], default='to-be', help='Modo simulación')
    parser.add_argument('--output', type=str, help='Archivo CSV salida eventos')
    args = parser.parse_args()

    config = ConfigSimulacion(pedidos_dia=args.pedidos_dia, dias_simulacion=args.dias)
    modo = ModoSimulacion.AS_IS if args.modo == 'as-is' else ModoSimulacion.TO_BE

    print(f"\n{'='*60}")
    print(f"SIMULADOR TOC - WMS E-commerce Fulfillment")
    print(f"Modo: {args.modo.upper()} | Pedidos/día: {args.pedidos_dia} | Días: {args.dias}")
    print(f"{'='*60}\n")

    # Tabla 5 pasos TOC
    print("📋 ANÁLISIS TOC - 5 PASOS:")
    toc = analisis_toc_5_pasos(config)
    for paso in toc:
        print(f"  Paso {paso['Paso']}: {paso['Nombre']}")
        print(f"    Restricción: {paso['Restriccion']}")
        print(f"    Capacidad: {paso['Capacidad_pedidos_dia']} ped/día")
        print(f"    Acción: {paso['Accion']}")
        if paso['Mejora_pct'] > 0:
            print(f"    ⬆ Mejora: +{paso['Mejora_pct']}%")
        print()

    # Ejecutar simulación
    print("🚀 Ejecutando simulación de eventos discretos...")
    sim = SimuladorWMS(config, modo)
    stats, eventos = sim.run()

    print(f"\n📊 RESULTADOS SIMULACIÓN ({args.dias} días):")
    print(f"  Pedidos completados: {stats['completados']:,}")
    print(f"  Ciclo promedio: {stats['ciclo_promedio']:.1f} min ({stats['ciclo_promedio']/60:.2f} h)")
    print(f"  Utilización Picking: {stats['util_picking']:.1f}%")
    print(f"  Utilización Packing: {stats['util_packing']:.1f}%")
    if stats['util_etiquetado'] > 0:
        print(f"  Utilización Etiquetado: {stats['util_etiquetado']:.1f}%")
    print(f"  Capacidad Picking: {stats['capacidad_picking']:.0f} ped/día")
    print(f"  Capacidad Packing: {stats['capacidad_packing']:.0f} ped/día")

    # Identificar restricción
    utils = {'Picking': stats['util_picking'], 'Packing': stats['util_packing']}
    if stats['util_etiquetado'] > 0:
        utils['Etiquetado'] = stats['util_etiquetado']
    restriccion = max(utils, key=utils.get)
    print(f"\n🔴 RESTRICCIÓN ACTUAL: {restriccion} ({utils[restriccion]:.1f}%)")

    # Guardar eventos si se solicita
    if args.output and eventos:
        df = pd.DataFrame(eventos)
        df.to_csv(args.output, index=False)
        print(f"\n💾 Eventos guardados en: {args.output} ({len(df)} registros)")

    # Resumen por día
    if eventos:
        df = pd.DataFrame(eventos)
        df['dia'] = (df['tiempo'] / (24*60)).astype(int)
        resumen_dia = df[df['evento'] == 'DESPACHADO'].groupby('dia').size()
        print(f"\n📈 Despachos por día (promedio): {resumen_dia.mean():.0f}")


if __name__ == '__main__':
    main()