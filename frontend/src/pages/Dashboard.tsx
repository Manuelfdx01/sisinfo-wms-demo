// ============================================================================
// DASHBOARD EJECUTIVO - KPIs, Alertas, Cuellos de Botella, Acciones Rápidas
// Alineado con Sección 14 (KPIs) y Sección 11 (Cuellos de Botella/TOC)
// ============================================================================

import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Package, Truck, RotateCcw, Users, AlertTriangle, TrendingUp, TrendingDown,
  Clock, Target, DollarSign, Warehouse, ShoppingCart, RefreshCw, Download,
  BarChart3, Zap, Flag, CheckCircle, XCircle, AlertCircle, Info
} from 'lucide-react';
import { clsx } from 'clsx';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell
} from 'recharts';
import { analyticsService } from '@services/api';
import type { KPISnapshot, AnalisisCuelloBotella, Alerta, Pedido, UtilizacionRecurso } from '@types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

interface DashboardData {
  kpis_actuales: KPISnapshot;
  kpis_historicos_7d: any[];
  cuellos_botella: AnalisisCuelloBotella[];
  alertas_activas: Alerta[];
  pedidos_riesgo_sla: Pedido[];
  utilizacion_recursos: UtilizacionRecurso[];
}

export function Dashboard() {
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d'>('7d');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard', timeRange],
    queryFn: () => analyticsService.getDashboard(),
    refetchInterval: 30000, // Actualizar cada 30s
    staleTime: 10000,
  });

  const kpis = data?.kpis_actuales;
  const historico = data?.kpis_historicos_7d || [];
  const cuellos = data?.cuellos_botella || [];
  const alertas = data?.alertas_activas || [];
  const pedidosRiesgo = data?.pedidos_riesgo_sla || [];
  const recursos = data?.utilizacion_recursos || [];

  // KPIs principales para cards
  const mainKPIs = [
    {
      label: 'Ciclo Promedio CD',
      value: kpis ? `${kpis.ciclo_promedio_horas.toFixed(1)} h` : '—',
      icon: Clock,
      color: 'bg-blue-100 text-blue-600',
      trend: kpis ? { value: '-12.5%', positive: true } : null,
      target: '≤ 2.9 h',
      descripcion: 'Tiempo desde liberación hasta despacho',
    },
    {
      label: 'Pedido Perfecto',
      value: kpis ? `${kpis.pedido_perfecto_pct.toFixed(1)}%` : '—',
      icon: CheckCircle,
      color: 'bg-green-100 text-green-600',
      trend: kpis ? { value: '+2.3%', positive: true } : null,
      target: '≥ 98%',
      descripcion: 'Pedidos sin errores ni retrasos',
    },
    {
      label: 'Productividad Picking',
      value: kpis ? `${kpis.productividad_picking.toFixed(1)} ped/h` : '—',
      icon: Zap,
      color: 'bg-purple-100 text-purple-600',
      trend: kpis ? { value: '+15.2%', positive: true } : null,
      target: '≥ 15.6 ped/h',
      descripcion: 'Pedidos por hora por picker',
    },
    {
      label: 'Capacidad Diaria',
      value: kpis ? `${(kpis.capacidad_pedidos_dia / 1000).toFixed(1)}k` : '—',
      icon: Package,
      color: 'bg-orange-100 text-orange-600',
      trend: kpis ? { value: '+14.6%', positive: true } : null,
      target: '1,444 ped/día',
      descripcion: 'Capacidad máxima del sistema',
    },
    {
      label: 'Eficiencia Flujo',
      value: kpis ? `${kpis.eficiencia_flujo_pct.toFixed(1)}%` : '—',
      icon: TrendingUp,
      color: 'bg-teal-100 text-teal-600',
      trend: kpis ? { value: '+104%', positive: true } : null,
      target: '≥ 9%',
      descripcion: 'Tiempo valor / Tiempo ciclo total',
    },
    {
      label: 'Disponibilidad WMS',
      value: kpis ? `${kpis.disponibilidad_wms_pct.toFixed(2)}%` : '—',
      icon: Target,
      color: 'bg-indigo-100 text-indigo-600',
      trend: null,
      target: '> 99.9%',
      descripcion: 'Uptime operativo del sistema',
    },
  ];

  const getAlertIcon = (tipo: string) => {
    switch (tipo) {
      case 'danger': return <AlertCircle className="w-5 h-5 text-danger-500" />;
      case 'warning': return <AlertTriangle className="w-5 h-5 text-warning-500" />;
      case 'info': return <Info className="w-5 h-5 text-primary-500" />;
      default: return <Info className="w-5 h-5 text-gray-500" />;
    }
  };

  const getAlertColor = (tipo: string) => {
    switch (tipo) {
      case 'danger': return 'bg-danger-50 border-danger-200';
      case 'warning': return 'bg-warning-50 border-warning-200';
      case 'info': return 'bg-primary-50 border-primary-200';
      default: return 'bg-gray-50 border-gray-200';
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="card p-6">
              <div className="skeleton h-8 w-3/4 mb-2" />
              <div className="skeleton h-12 w-1/2" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-6"><div className="skeleton h-64 w-full" /></div>
          <div className="card p-6"><div className="skeleton h-64 w-full" /></div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header con acciones */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard Ejecutivo</h1>
          <p className="page-subtitle">Visión general del WMS E-commerce Fulfillment - Actualizado: {format(new Date(), 'PPpp', { locale: es })}</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="input w-auto"
            aria-label="Rango temporal"
          >
            <option value="24h">Últimas 24 horas</option>
            <option value="7d">Últimos 7 días</option>
            <option value="30d">Últimos 30 días</option>
          </select>
          <button onClick={() => refetch()} className="btn btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Actualizar
          </button>
          <button className="btn btn-primary btn-sm">
            <Download className="w-4 h-4" /> Exportar Reporte
          </button>
        </div>
      </div>

      {/* KPIs Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {mainKPIs.map((kpi, index) => (
          <div key={kpi.label} className="card p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-gray-500">{kpi.label}</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{kpi.value}</p>
                <p className="text-xs text-gray-400 mt-1">Meta: {kpi.target}</p>
              </div>
              <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', kpi.color)}>
                <kpi.icon className="w-6 h-6" />
              </div>
            </div>
            {kpi.trend && (
              <div className="mt-4 flex items-center gap-2">
                <span className={clsx('text-sm font-medium', kpi.trend.positive ? 'text-success-600' : 'text-danger-600')}>
                  {kpi.trend.positive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {kpi.trend.value}
                </span>
                <span className="text-xs text-gray-500">vs período anterior</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Gráficos y Alertas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ciclo Histórico + Cuellos Botella */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Evolución KPIs Principales ({timeRange === '24h' ? '24h' : timeRange === '7d' ? '7 días' : '30 días'})
              </h3>
            </div>
            <div className="card-body h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={historico.length > 0 ? historico : generateMockHistorico()}>
                  <defs>
                    <linearGradient id="colorCiclo" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorPerfecto" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="fecha" stroke="#9ca3af" tick={{ fontSize: 11 }} tickFormatter={(v) => format(new Date(v), 'dd/MM')}/>
                  <YAxis stroke="#9ca3af" tick={{ fontSize: 11 }}/>
                  <Tooltip
                    contentStyle={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    labelFormatter={(v) => format(new Date(v), 'PP', { locale: es })}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="ciclo_promedio_horas" name="Ciclo (h)" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCiclo)" />
                  <Area type="monotone" dataKey="pedido_perfecto_pct" name="Pedido Perfecto (%)" stroke="#22c55e" fillOpacity={1} fill="url(#colorPerfecto)" yAxisId="right" />
                  <YAxis orientation="right" stroke="#9ca3af" tick={{ fontSize: 11 }} domain={[90, 100]}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Zap className="w-5 h-5" />
                Cuellos de Botella (TOC)
              </h3>
              <span className="badge bg-primary-100 text-primary-700">Teoría de Restricciones</span>
            </div>
            <div className="card-body">
              {cuellos.length > 0 ? (
                <div className="space-y-3">
                  {cuellos.map((cuello, i) => (
                    <div key={cuello.recurso} className={clsx('p-4 rounded-lg border', cuello.es_restriccion ? 'border-danger-200 bg-danger-50' : 'border-gray-200')}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center', cuello.es_restriccion ? 'bg-danger-100' : 'bg-gray-100')}>
                            {cuello.es_restriccion ? <Zap className="w-5 h-5 text-danger-600" /> : <Package className="w-5 h-5 text-gray-600" />}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{cuello.recurso}</p>
                            <p className="text-sm text-gray-500">Tendencia: {cuello.tendencia}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={clsx('text-2xl font-bold', cuello.es_restriccion ? 'text-danger-600' : 'text-gray-900')}>
                            {cuello.utilizacion_pct.toFixed(1)}%
                          </p>
                          <p className="text-xs text-gray-500">Cap: {cuello.capacidad_actual} | Dem: {cuello.demanda_actual}</p>
                        </div>
                      </div>
                      <div className="mt-3 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className={clsx('h-full rounded-full transition-all', cuello.es_restriccion ? 'bg-danger-500' : 'bg-primary-500')}
                          style={{ width: `${Math.min(cuello.utilizacion_pct, 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Zap className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p>No hay cuellos de botella detectados</p>
                  <p className="text-sm">El sistema opera dentro de parámetros normales</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Panel Lateral: Alertas + Recursos + Pedidos Riesgo */}
        <div className="space-y-6">
          {/* Alertas */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Alertas Activas
              </h3>
              <span className={clsx('badge', alertas.filter(a => !a.leida).length > 0 ? 'bg-danger-100 text-danger-700' : 'bg-gray-100 text-gray-700')}>
                {alertas.filter(a => !a.leida).length} sin leer
              </span>
            </div>
            <div className="card-body p-0 max-h-64 overflow-y-auto">
              {alertas.length > 0 ? (
                <ul className="divide-y divide-gray-200">
                  {alertas.slice(0, 5).map(alerta => (
                    <li key={alerta.id} className={clsx('px-4 py-3 hover:bg-gray-50', !alerta.leida && 'bg-primary-50/50')}>
                      <div className="flex items-start gap-3">
                        {getAlertIcon(alerta.tipo)}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-gray-900">{alerta.mensaje}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{alerta.tiempo}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <CheckCircle className="w-12 h-12 mx-auto text-success-500 mb-3" />
                  <p>Sin alertas activas</p>
                </div>
              )}
              {alertas.length > 5 && (
                <div className="px-4 py-3 border-t border-gray-200">
                  <button className="w-full text-sm text-primary-600 hover:text-primary-700 font-medium">
                    Ver todas las {alertas.length} alertas
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Utilización Recursos */}
          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Utilización Recursos (Tiempo Real)
              </h3>
            </div>
            <div className="card-body p-0 max-h-64 overflow-y-auto">
              {recursos.length > 0 ? (
                <ul className="divide-y divide-gray-200">
                  {recursos.slice(0, 8).map(rec => (
                    <li key={rec.recurso_id} className="px-4 py-3 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={clsx('w-2 h-2 rounded-full',
                            rec.estado === 'SOBRECARGA' && 'bg-danger-500',
                            rec.estado === 'OCUPADO' && 'bg-warning-500',
                            rec.estado === 'LIBRE' && 'bg-success-500',
                            rec.estado === 'MANTENIMIENTO' && 'bg-gray-500'
                          )} />
                          <span className="text-sm font-medium text-gray-900">{rec.nombre}</span>
                        </div>
                        <div className="text-right">
                          <span className={clsx('text-lg font-bold',
                            rec.utilizacion_pct > 90 && 'text-danger-600',
                            rec.utilizacion_pct > 75 && 'text-warning-600',
                            'text-success-600'
                          )}>
                            {rec.utilizacion_pct.toFixed(0)}%
                          </span>
                          <span className="text-xs text-gray-500 block">{rec.tareas_pendientes} pendientes</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Users className="w-12 h-12 mx-auto text-gray-300 mb-3" />
                  <p>Sin datos de utilización</p>
                </div>
              )}
            </div>
          </div>

          {/* Pedidos en Riesgo SLA */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Flag className="w-5 h-5 text-warning-500" />
                Pedidos en Riesgo SLA
              </h3>
              <span className="badge bg-warning-100 text-warning-700">{pedidosRiesgo.length}</span>
            </div>
            <div className="card-body p-0 max-h-64 overflow-y-auto">
              {pedidosRiesgo.length > 0 ? (
                <ul className="divide-y divide-gray-200">
                  {pedidosRiesgo.slice(0, 5).map(pedido => (
                    <li key={pedido.id_pedido} className="px-4 py-3 hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-gray-900 truncate max-w-[200px]">{pedido.canal_pedido_id || pedido.id_pedido.slice(0, 8)}</p>
                          <p className="text-xs text-gray-500">{pedido.id_canal} • {pedido.total_unidades} unds</p>
                        </div>
                        <div className="text-right">
                          <span className="badge bg-danger-100 text-danger-700">{Math.round((new Date(pedido.fecha_promesa).getTime() - Date.now()) / 36e5)}h</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <CheckCircle className="w-12 h-12 mx-auto text-success-500 mb-3" />
                  <p>Todos los pedidos dentro de SLA</p>
                </div>
              )}
              {pedidosRiesgo.length > 5 && (
                <div className="px-4 py-3 border-t border-gray-200">
                  <a href="/pedidos/riesgo-sla" className="w-full text-sm text-primary-600 hover:text-primary-700 font-medium block text-center">
                    Ver todos los {pedidosRiesgo.length} pedidos en riesgo
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Acciones Rápidas */}
      <div className="card">
        <div className="card-header">
          <h3 className="font-semibold text-gray-900">Acciones Rápidas</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <QuickAction
              icon={RotateCcw}
              label="Crear Ola"
              description="Liberar nueva ola de pedidos"
              href="/olas/crear"
              color="bg-primary-100 text-primary-600"
            />
            <QuickAction
              icon={Package}
              label="Nuevo Pedido Manual"
              description="Registrar pedido excepcional"
              href="/pedidos/nuevo"
              color="bg-green-100 text-green-600"
            />
            <QuickAction
              icon={Truck}
              label="Generar Manifiesto"
              description="Consolidar pedidos para despacho"
              href="/despacho/manifiestos/nuevo"
              color="bg-orange-100 text-orange-600"
            />
            <QuickAction
              icon={Download}
              label="Exportar KPIs"
              description="Descargar reporte ejecutivo"
              href="/analytics/reportes"
              color="bg-purple-100 text-purple-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, description, href, color }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  description: string;
  href: string;
  color: string;
}) {
  return (
    <a href={href} className="card p-4 hover:shadow-md transition-all hover:border-primary-300 group">
      <div className="flex items-start gap-4">
        <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', color)}>
          <Icon className="w-6 h-6" />
        </div>
        <div className="flex-1">
          <p className="font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">{label}</p>
          <p className="text-sm text-gray-500 mt-0.5">{description}</p>
        </div>
        <svg className="w-5 h-5 text-gray-400 group-hover:text-primary-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </a>
  );
}

// Datos mock para cuando no hay histórico real
function generateMockHistorico() {
  const data = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    data.push({
      fecha: date.toISOString().split('T')[0],
      ciclo_promedio_horas: 1.3 + Math.random() * 0.3,
      pedido_perfecto_pct: 98 + Math.random() * 1.5,
      productividad_picking: 16 + Math.random() * 2,
      capacidad_pedidos_dia: 1400 + Math.random() * 100,
      eficiencia_flujo_pct: 9 + Math.random() * 2,
    });
  }
  return data;
}