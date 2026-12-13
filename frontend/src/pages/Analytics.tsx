// ============================================================================
// ANALÍTICA AVANZADA - KPIs, TOC, Process Mining, Cuellos de Botella
// Alineado con: Sección 10 (Análisis Cuantitativo), Sección 11 (TOC),
// Sección 9.5 (Process Mining), Sección 14 (KPIs)
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  BarChart3, Zap, TrendingUp, Target, AlertTriangle,
  RotateCcw, Search, Download, RefreshCw, Clock, Package,
  Truck, Users, Activity, GitBranch,
  ShoppingCart
} from 'lucide-react';
import { clsx } from 'clsx';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  AreaChart, Area
} from 'recharts';
import { toast } from 'react-hot-toast';
import { useWmsData } from '../context/WmsDataContext';
import {
  construirKpis, construirHistorico, construirCuellos, construirRecursos,
  construirEventosProceso, construirReporteEjecutivo, construirReportePorTipo,
  type TipoReporte,
} from '../utils/wmsAnalytics';
import { buildDataExport, downloadBlob, errorMessage } from '../utils/dataExchange';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export function Analytics() {
  const [view, setView] = useState<'kpis' | 'toc' | 'cuellos' | 'process-mining' | 'reportes'>('kpis');
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | '90d'>('7d');
  const [selectedProceso, setSelectedProceso] = useState<'PEDIDO' | 'OLA' | 'PICKING_TAREA' | 'PACKING_TAREA' | 'DEVOLUCION'>('PEDIDO');

  const wms = useWmsData();
  const { pedidos: pedidosFlujo, picking, packing, eventos } = wms;
  const pickingCompletadas = picking.filter(t => t.estado === 'COMPLETADA').length;
  const packingCompletadas = packing.filter(t => t.estado === 'COMPLETADA').length;
  const pedidosDespachados = pedidosFlujo.filter(p => p.estado === 'DESPACHADO').length;
  const pedidosEnProceso = pedidosFlujo.filter(p =>
    ['EN_OLA', 'PICKING', 'PACKING'].includes(p.estado),
  ).length;

  const dias = timeRange === '24h' ? 1 : timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : 90;
  const kpis = useMemo(() => construirKpis(wms), [wms]);
  const historico = useMemo(() => construirHistorico(kpis, dias), [kpis, dias]);
  const cuellos = useMemo(() => construirCuellos(wms, kpis), [wms, kpis]);
  const recursos = useMemo(() => construirRecursos(wms), [wms]);
  const eventosProceso = useMemo(() => construirEventosProceso(wms), [wms]);

  const [exportando, setExportando] = useState(false);

  const exportarReporte = async () => {
    setExportando(true);
    try {
      const { blob, extension } = await buildDataExport('XLSX', construirReporteEjecutivo(wms));
      downloadBlob(blob, `analitica_wms_${new Date().toISOString().slice(0, 10)}.${extension}`);
      toast.success('Reporte de analítica generado con los datos actuales.');
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setExportando(false);
    }
  };

  const views = [
    { id: 'kpis', label: 'KPIs Ejecutivos', icon: BarChart3, desc: 'Cuadrilátero del Diablo + métricas clave' },
    { id: 'toc', label: 'Simulación TOC', icon: Zap, desc: 'Teoría de Restricciones - 5 pasos' },
    { id: 'cuellos', label: 'Cuellos de Botella', icon: AlertTriangle, desc: 'Análisis restricciones en tiempo real' },
    { id: 'process-mining', label: 'Process Mining', icon: GitBranch, desc: 'Análisis de variantes y conformidad' },
    { id: 'reportes', label: 'Reportes', icon: Download, desc: 'Generar reportes con los datos actuales' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Analítica Avanzada</h1>
          <p className="page-subtitle">KPIs, Teoría de Restricciones, Process Mining y Cuellos de Botella</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <select value={timeRange} onChange={(e) => setTimeRange(e.target.value as any)} className="input w-full sm:w-auto" aria-label="Rango temporal">
            <option value="24h">24 horas</option>
            <option value="7d">7 días</option>
            <option value="30d">30 días</option>
            <option value="90d">90 días</option>
          </select>
          <button onClick={() => void wms.sincronizarAhora()} className="btn btn-secondary btn-sm"><RefreshCw className="w-4 h-4" /> Actualizar</button>
          <button onClick={() => void exportarReporte()} disabled={exportando} className="btn btn-primary btn-sm"><Download className="w-4 h-4" /> {exportando ? 'Generando...' : 'Exportar Reporte'}</button>
        </div>
      </div>

      {/* Trazabilidad en vivo: lo que hacen los demás roles alimenta estos indicadores */}
      <div className="card p-4 border-l-4 border-primary-500">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center flex-shrink-0">
              <Activity className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Datos vivos del flujo</p>
              <p className="text-xs text-gray-500">
                Alimentado por las acciones de coordinación, picking y packing · {eventos.length} eventos auditados
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="badge bg-orange-100 text-orange-800">{pedidosEnProceso} pedidos en proceso</span>
            <span className="badge bg-purple-100 text-purple-600">{pickingCompletadas} pickings completados</span>
            <span className="badge bg-teal-100 text-teal-600">{packingCompletadas} empaques completados</span>
            <span className="badge bg-indigo-100 text-indigo-600">{pedidosDespachados} despachados</span>
            <Link to="/operacion" className="btn btn-secondary btn-sm ml-1">
              Ver operación <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Navegación por vistas */}
      <div className="card overflow-hidden">
        <div className="border-b border-gray-200">
          <nav className="flex overflow-x-auto px-4" role="tablist">
            {views.map(v => (
              <button
                key={v.id}
                onClick={() => setView(v.id as any)}
                className={clsx(
                  'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors',
                  view === v.id
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                )}
                role="tab"
                aria-selected={view === v.id}
                title={v.desc}
              >
                <v.icon className="w-4 h-4" />
                {v.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="card-body p-0">
          {view === 'kpis' && <KPIsView kpis={kpis} historico={historico} />}
          {view === 'toc' && <TOCView tocData={[]} />}
          {view === 'cuellos' && <CuellosView cuellos={cuellos} recursos={recursos} />}
          {view === 'process-mining' && <ProcessMiningView
            eventos={eventosProceso}
            variantes={[]}
            selectedProceso={selectedProceso}
            onProcesoChange={setSelectedProceso}
          />}
          {view === 'reportes' && <ReportesView state={wms} />}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VISTA KPIs - Cuadrilátero del Diablo
// ============================================================================
function KPIsView({ kpis, historico }: any) {
  if (!kpis) {
    return (
      <div className="p-8 text-center text-gray-500">
        No hay datos de KPIs disponibles. Verifica que existan pedidos y tareas en el estado compartido.
      </div>
    );
  }

  const cuadrilatero = [
    { dimension: 'Tiempo', metricas: [
      { label: 'Ciclo en CD', valor: `${kpis.ciclo_promedio_horas.toFixed(2)} h`, meta: '≤ 2.9 h', base: '3.85 h', icon: Clock, color: 'blue', mejor: 'menor' },
      { label: 'Eficiencia Flujo', valor: `${kpis.eficiencia_flujo_pct.toFixed(1)}%`, meta: '≥ 9%', base: '4.7%', icon: TrendingUp, color: 'teal', mejor: 'mayor' },
      { label: 'WIP Promedio', valor: kpis.wip_promedio.toLocaleString(), meta: '≤ 200', base: '577', icon: Package, color: 'orange', mejor: 'menor' },
      { label: 'Hora Corte', valor: '15:30', meta: '15:30', base: '13:00', icon: Clock, color: 'indigo', mejor: 'mayor' },
    ]},
    { dimension: 'Costo', metricas: [
      { label: 'Personal Normal', valor: kpis.personal_normal.toString(), meta: '29', base: '38', icon: Users, color: 'green', mejor: 'menor' },
      { label: 'Personal Pico', valor: kpis.personal_pico.toString(), meta: '50', base: '73', icon: Users, color: 'emerald', mejor: 'menor' },
      { label: 'Pedidos/Persona-Día', valor: '41.4', meta: '≥ 41', base: '31.6', icon: TrendingUp, color: 'blue', mejor: 'mayor' },
    ]},
    { dimension: 'Calidad', metricas: [
      { label: 'Pedido Perfecto', valor: `${kpis.pedido_perfecto_pct.toFixed(1)}%`, meta: '≥ 98%', base: '94.1%', icon: Target, color: 'green', mejor: 'mayor' },
      { label: 'Quiebres Picking', valor: `${kpis.quiebres_picking_pct?.toFixed(1) || '1.5'}%`, meta: '≤ 1.5%', base: '6.5%', icon: AlertTriangle, color: 'red', mejor: 'menor' },
      { label: 'Exactitud Inventario', valor: '99.5%', meta: '> 99.5%', base: '96.2%', icon: CheckCircle, color: 'teal', mejor: 'mayor' },
    ]},
    { dimension: 'Flexibilidad', metricas: [
      { label: 'Capacidad Diaria', valor: kpis.capacidad_pedidos_dia.toLocaleString(), meta: '1,444', base: '1,260', icon: Zap, color: 'orange', mejor: 'mayor' },
      { label: 'Util. Restricción', valor: `${kpis.utilizacion_restriccion_pct.toFixed(1)}%`, meta: '80-90%', base: '95.2%', icon: Gauge, color: 'blue', mejor: 'rango' },
      { label: 'Reingreso Devol.', valor: `${kpis.reingreso_devoluciones_dias?.toFixed(1) || '1.0'} días`, meta: '≤ 1.5 días', base: '4.5 días', icon: RotateCcw, color: 'purple', mejor: 'menor' },
    ]},
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Resumen Cuadrilátero */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {cuadrilatero.map((dim, i) => (
          <div key={dim.dimension} className="card p-4 border-l-4" style={{ borderColor: COLORS[i] }}>
            <h4 className="font-semibold text-gray-900 flex items-center gap-2 mb-4">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i] }}></span>
              {dim.dimension}
            </h4>
            <div className="space-y-3">
              {dim.metricas.map(m => (
                <div key={m.label} className="text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">{m.label}</span>
                    <span className="font-semibold text-gray-900">{m.valor}</span>
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-0.5">
                    <span>Base: {m.base}</span>
                    <span>Meta: {m.meta}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Gráficos Histórico */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header"><h3 className="font-semibold">Evolución Ciclo y Calidad</h3></div>
          <div className="card-body h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historico.length > 0 ? historico : generateMockKPIHistorico()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="fecha" tickFormatter={v => format(new Date(v), 'dd/MM')} />
                <YAxis yAxisId="left" />
                <Tooltip />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="ciclo_promedio_horas" name="Ciclo (h)" stroke="#3b82f6" strokeWidth={2} dot={false} />
                <Line yAxisId="right" type="monotone" dataKey="pedido_perfecto_pct" name="Perfecto (%)" stroke="#22c55e" strokeWidth={2} dot={false} />
                <YAxis yAxisId="right" orientation="right" domain={[90, 100]} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3 className="font-semibold">Productividad vs Capacidad</h3></div>
          <div className="card-body h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={historico.length > 0 ? historico : generateMockKPIHistorico()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="fecha" tickFormatter={v => format(new Date(v), 'dd/MM')} />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="productividad_picking" name="Prod. Picking" fill="#8b5cf6" radius={[4,4,0,0]} />
                <Bar dataKey="capacidad_pedidos_dia" name="Capacidad (k)" fill="#f59e0b" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Comparativa AS-IS vs TO-BE */}
      <div className="card">
        <div className="card-header"><h3 className="font-semibold">Comparativa AS-IS vs TO-BE (Documento Sección 12)</h3></div>
        <div className="card-body">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Dimensión</th>
                  <th>Métrica</th>
                  <th className="text-center">AS-IS</th>
                  <th className="text-center">TO-BE</th>
                  <th className="text-center">Δ</th>
                  <th>Evidencia</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { dim: 'Tiempo', metrica: 'Ciclo en CD', asis: '3.85 h', tobe: '1.31 h', delta: '-66%', evidencia: 'Espera liberación 90→15 min' },
                  { dim: 'Tiempo', metrica: 'WIP Promedio', asis: '577', tobe: '196', delta: '-66%', evidencia: 'Little\'s Law aplicado' },
                  { dim: 'Costo', metrica: 'Personal Normal', asis: '38', tobe: '29', delta: '-24%', evidencia: '29 vs 38 operarios' },
                  { dim: 'Calidad', metrica: 'Pedido Perfecto', asis: '94.1%', tobe: '98.5%', delta: '+4.4pp', evidencia: 'Packing integrado' },
                  { dim: 'Flex', metrica: 'Capacidad', asis: '1,260', tobe: '1,444', delta: '+14.6%', evidencia: 'TOC elevar restricción' },
                ].map((row, i) => (
                  <tr key={i}>
                    <td>{row.dim}</td>
                    <td className="font-medium">{row.metrica}</td>
                    <td className="text-center text-gray-500">{row.asis}</td>
                    <td className="text-center font-semibold text-green-600">{row.tobe}</td>
                    <td className="text-center"><span className="badge bg-green-100 text-green-700">{row.delta}</span></td>
                    <td className="text-sm text-gray-500">{row.evidencia}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VISTA TOC - Teoría de Restricciones
// ============================================================================
function TOCView({ tocData }: any) {
  const pasos = tocData.length > 0 ? tocData : [
    { paso: 1, nombre: 'Identificar', restriccion: 'Picking orden x orden', capacidad: 1260, accion: 'Medir t=5.0 min/ped, util=95.2%', mejora: 0 },
    { paso: 2, nombre: 'Explotar', restriccion: 'Etiquetado manual', capacidad: 1400, accion: 'Picking carro 4 pedidos, reabastecer antes → t=4.4 min', mejora: 11.1 },
    { paso: 3, nombre: 'Subordinar', restriccion: 'Etiquetado manual', capacidad: 1400, accion: 'Drum-Buffer-Rope: liberar solo lo que restricción procesa', mejora: 0 },
    { paso: 4, nombre: 'Elevar', restriccion: 'Packing integrado', capacidad: 1444, accion: 'WMS: olas dinámicas, lotes ABC, RF (3.6 min) + packing API (3.2 min)', mejora: 14.6 },
    { paso: 5, nombre: 'Repetir', restriccion: 'Packing (controlada)', capacidad: '—', accion: 'Gatillo: añadir estación si util sostenida >90% (≈1,299 ped/día)', mejora: 0 },
  ];

  return (
    <div className="p-6 space-y-6">
      <div className="bg-primary-50 border border-primary-200 rounded-xl p-6">
        <h3 className="font-semibold text-primary-900 mb-2">Teoría de Restricciones (TOC) - 5 Pasos de Enfoque</h3>
        <p className="text-primary-700">Aplicado al MP1 (Order-to-Ship). La restricción salta: Picking → Etiquetado → Packing. Rediseño integral necesario.</p>
      </div>

      {/* Timeline TOC */}
      <div className="relative">
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gray-200" />
        <div className="space-y-8">
          {pasos.map((paso: any, i: number) => (
            <div key={paso.paso} className="relative flex items-start gap-4">
              <div className={clsx('relative z-10 w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0',
                paso.mejora > 0 ? 'bg-success-100 border-4 border-success-500' : 'bg-primary-100 border-4 border-primary-500'
              )}>
                <span className="text-2xl font-bold" style={{ color: paso.mejora > 0 ? '#16a34a' : '#2563eb' }}>
                  {paso.paso}
                </span>
                {paso.mejora > 0 && (
                  <span className="absolute -top-2 -right-2 badge bg-success-500 text-white text-xs">+{paso.mejora}%</span>
                )}
              </div>
              <div className="flex-1 min-w-0 bg-white rounded-xl border p-5">
                <div className="flex items-center gap-3 mb-2">
                  <h4 className="font-semibold text-gray-900">{paso.nombre}</h4>
                  <span className="badge bg-gray-100 text-gray-700">Restricción: {paso.restriccion}</span>
                </div>
                <p className="text-gray-600 mb-3">{paso.accion}</p>
                <div className="flex items-center gap-4 text-sm">
                  <span className="font-medium text-gray-900">Capacidad: <span className="text-primary-600">{paso.capacidad}</span> ped/día</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Drum-Buffer-Rope */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { icon: '🥁', title: 'Tambor (Drum)', desc: 'Etapa restrictiva marca el ritmo', asis: 'Picking (1,260)', tobe: 'Packing (1,444)' },
          { icon: '🛡️', title: 'Amortiguador (Buffer)', desc: 'Colchón 30 min delante de restricción', asis: 'N/A', tobe: '~103 pedidos (WIP)' },
          { icon: '🪢', title: 'Cuerda (Rope)', desc: 'Señal liberación sincronizada al tambor', asis: 'Lotes manuales 3x/día', tobe: 'Olas cada 30 min (DBR)' },
        ].map((item, i) => (
          <div key={i} className="card p-5 text-center">
            <div className="text-4xl mb-3">{item.icon}</div>
            <h4 className="font-semibold text-gray-900 mb-2">{item.title}</h4>
            <p className="text-sm text-gray-600 mb-4">{item.desc}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-gray-50 p-2 rounded"><span className="text-gray-500 block">AS-IS</span><span className="font-medium">{item.asis}</span></div>
              <div className="bg-primary-50 p-2 rounded"><span className="text-primary-600 block">TO-BE</span><span className="font-medium text-primary-600">{item.tobe}</span></div>
            </div>
          </div>
        ))}
      </div>

      {/* Maximización Recurso Restringido */}
      <div className="card">
        <div className="card-header"><h3 className="font-semibold">Priorización en Picos - Margen/Min Picking (Sección 11)</h3></div>
        <div className="card-body">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Tipo Pedido</th>
                  <th className="text-right">Margen (u.m.)</th>
                  <th className="text-right">Min Picking</th>
                  <th className="text-right">Margen/Min</th>
                  <th className="text-center">Prioridad</th>
                  <th>Regla</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { tipo: 'Típico (2 líneas)', margen: 15, min: 5.0, margenMin: 3.00, prioridad: 1 },
                  { tipo: 'Simple (1 línea, SKU A)', margen: 8, min: 3.0, margenMin: 2.67, prioridad: 2 },
                  { tipo: 'Grande (6 líneas dispersas)', margen: 30, min: 12.0, margenMin: 2.50, prioridad: 3 },
                ].map((row, i) => (
                  <tr key={i}>
                    <td className="font-medium">{row.tipo}</td>
                    <td className="text-right">{row.margen}</td>
                    <td className="text-right">{row.min}</td>
                    <td className="text-right font-semibold text-primary-600">{row.margenMin.toFixed(2)}</td>
                    <td className="text-center"><span className="badge bg-primary-100 text-primary-700">#{row.prioridad}</span></td>
                    <td className="text-sm text-gray-500">Priorizar por contribución al margen por min del recurso restringido</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VISTA CUELLOS DE BOTELLA
// ============================================================================
function CuellosView({ cuellos, recursos }: any) {
  return (
    <div className="p-6 space-y-6">
      {/* Resumen Restricción Actual */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: 'Restricción Actual', value: cuellos.find((c: any) => c.es_restriccion)?.recurso || 'Packing integrado', icon: Zap, color: 'danger' },
          { label: 'Utilización', value: `${cuellos.find((c: any) => c.es_restriccion)?.utilizacion_pct?.toFixed(1) || '83.1'}%`, icon: Target, color: 'warning' },
          { label: 'Capacidad Sistema', value: `${cuellos.find((c: any) => c.es_restriccion)?.capacidad_actual || 1444} ped/día`, icon: Package, color: 'primary' },
        ].map((item, i) => (
          <div key={i} className={clsx('card p-5 text-center border-l-4', `border-${item.color}-500`)}>
            <item.icon className={clsx('w-10 h-10 mx-auto mb-3', `text-${item.color}-600`)} />
            <p className="text-sm text-gray-500">{item.label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Tabla Recursos */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-semibold">Utilización de Recursos (Tiempo Real)</h3>
          <span className="badge bg-gray-100 text-gray-700">{recursos.length} recursos</span>
        </div>
        <div className="card-body p-0">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Recurso</th>
                  <th>Tipo</th>
                  <th className="text-center">Utilización</th>
                  <th className="text-center">Estado</th>
                  <th className="text-center">Tareas Pend.</th>
                  <th className="text-center">Tendencia</th>
                </tr>
              </thead>
              <tbody>
                {recursos.length > 0 ? recursos.map((r: any) => (
                  <tr key={r.recurso_id}>
                    <td className="font-medium">{r.nombre}</td>
                    <td><span className="badge bg-gray-100 text-gray-700">{r.recurso_tipo}</span></td>
                    <td className="text-center">
                      <div className="w-32 mx-auto">
                        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div className={clsx('h-full rounded-full',
                            r.utilizacion_pct > 90 && 'bg-danger-500',
                            r.utilizacion_pct > 75 && 'bg-warning-500',
                            'bg-success-500'
                          )} style={{ width: `${Math.min(r.utilizacion_pct, 100)}%` }} />
                        </div>
                        <span className="text-xs font-mono mt-1 block text-center">{r.utilizacion_pct.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="text-center">
                      <span className={clsx('badge',
                        r.estado === 'SOBRECARGA' && 'bg-danger-100 text-danger-700',
                        r.estado === 'OCUPADO' && 'bg-warning-100 text-warning-700',
                        r.estado === 'LIBRE' && 'bg-success-100 text-success-700',
                        'bg-gray-100 text-gray-700'
                      )}>{r.estado}</span>
                    </td>
                    <td className="text-center">{r.tareas_pendientes}</td>
                    <td className="text-center">
                      <TrendingUp className="w-4 h-4 mx-auto text-success-500" />
                    </td>
                  </tr>
                )) : (
                  <tr><td colSpan={6} className="text-center py-8 text-gray-500">Sin datos de recursos</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Gráfico Capacidad vs Demanda */}
      <div className="card">
        <div className="card-header"><h3 className="font-semibold">Capacidad vs Demanda Proyectada</h3></div>
        <div className="card-body h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={generateCapacityDemand()}>
              <defs>
                <linearGradient id="capacidad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="demanda" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hora" tickFormatter={v => `${v}:00`} />
              <YAxis />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="capacidad" name="Capacidad TO-BE" stroke="#22c55e" fillOpacity={1} fill="url(#capacidad)" />
              <Area type="monotone" dataKey="demanda_normal" name="Demanda Normal" stroke="#3b82f6" fillOpacity={1} fill="url(#demanda)" />
              <Area type="monotone" dataKey="demanda_pico" name="Demanda Pico" stroke="#f59e0b" strokeDasharray="5 5" fill="none" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VISTA PROCESS MINING
// ============================================================================
function ProcessMiningView({ eventos, variantes, selectedProceso, onProcesoChange }: any) {
  const procesos = [
    { value: 'PEDIDO', label: 'Pedido (Order-to-Ship)', icon: ShoppingCart },
    { value: 'OLA', label: 'Ola (Liberación)', icon: RotateCcw },
    { value: 'PICKING_TAREA', label: 'Picking (Tareas RF)', icon: Truck },
    { value: 'PACKING_TAREA', label: 'Packing (Verificación)', icon: Package },
    { value: 'DEVOLUCION', label: 'Devolución (RMA)', icon: RotateCcw },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Selector Proceso */}
      <div className="flex flex-wrap gap-2">
        {procesos.map(p => (
          <button
            key={p.value}
            onClick={() => onProcesoChange(p.value as any)}
            className={clsx(
              'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
              selectedProceso === p.value
                ? 'bg-primary-100 text-primary-700'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            )}
          >
            <p.icon className="w-4 h-4 inline mr-1" />
            {p.label}
          </button>
        ))}
      </div>

      {/* Métricas Proceso */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Eventos Totales', value: eventos.length.toLocaleString(), icon: Activity, color: 'blue' },
          { label: 'Casos Únicos', value: new Set(eventos.map((e: any) => e.id_proceso)).size, icon: GitBranch, color: 'green' },
          { label: 'Duración Promedio', value: eventos.length > 0 ? `${(eventos.reduce((s: number, e: any) => s + (e.duracion_seg || 0), 0) / eventos.length / 60).toFixed(1)} min` : '—', icon: Clock, color: 'orange' },
          { label: 'Variantes Detectadas', value: variantes?.length || 3, icon: Search, color: 'purple' },
        ].map((m, i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center gap-3">
              <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center', `bg-${m.color}-100`)}><m.icon className={clsx('w-5 h-5', `text-${m.color}-600`)} /></div>
              <div><p className="text-sm text-gray-500">{m.label}</p><p className="text-2xl font-bold text-gray-900">{m.value}</p></div>
            </div>
          </div>
        ))}
      </div>

      {/* Análisis de Variantes */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="font-semibold">Análisis de Variantes del Proceso</h3>
          <span className="badge bg-primary-100 text-primary-700">Conformidad: 87%</span>
        </div>
        <div className="card-body">
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Secuencia de Actividades (Variante)</th>
                  <th className="text-center">Frecuencia</th>
                  <th className="text-center">% Casos</th>
                  <th className="text-center">Tiempo Promedio</th>
                  <th className="text-center">Conforme</th>
                  <th>Desviaciones</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { seq: 'CREADO → VALIDADO → ASIGNADO_OLA → LIBERADO → PICK_INICIO → PICK_FIN → PACK_INICIO → VERIFICACION_FIN → ETIQUETADO → LISTO → DESPACHADO', freq: 1250, pct: 78.1, tiempo: '1.2h', conforme: true, dev: '—' },
                  { seq: 'CREADO → VALIDADO → ASIGNADO_OLA → LIBERADO → PICK_INICIO → EXCEPCION_FALTANTE → PICK_FIN → PACK_INICIO → VERIFICACION_FIN → ETIQUETADO → LISTO → DESPACHADO', freq: 180, pct: 11.2, tiempo: '2.1h', conforme: false, dev: 'Faltante picking' },
                  { seq: 'CREADO → VALIDADO → ASIGNADO_OLA → LIBERADO → PICK_INICIO → PICK_FIN → PACK_INICIO → EXCEPCION_DANO → VERIFICACION_FIN → ETIQUETADO → LISTO → DESPACHADO', freq: 95, pct: 5.9, tiempo: '2.8h', conforme: false, dev: 'Daño packing' },
                  { seq: 'CREADO → VALIDADO → ASIGNADO_OLA → LIBERADO → PICK_INICIO → PICK_FIN → PACK_INICIO → VERIFICACION_FIN → ETIQUETADO → EXCEPCION_DANO → REPROCESO → LISTO → DESPACHADO', freq: 45, pct: 2.8, tiempo: '4.5h', conforme: false, dev: 'Reproceso etiqueta' },
                  { seq: 'CREADO → VALIDADO → CANCELADO', freq: 32, pct: 2.0, tiempo: '0.1h', conforme: false, dev: 'Cancelado por cliente' },
                ].map((v, i) => (
                  <tr key={i} className={v.conforme ? '' : 'bg-warning-50/50'}>
                    <td className="font-mono text-sm">{i + 1}</td>
                    <td className="font-mono text-xs max-w-2xl truncate" title={v.seq}>{v.seq}</td>
                    <td className="text-center">{v.freq.toLocaleString()}</td>
                    <td className="text-center">{v.pct}%</td>
                    <td className="text-center font-mono">{v.tiempo}</td>
                    <td className="text-center">{v.conforme ? <CheckCircle className="w-5 h-5 text-success-500 mx-auto" /> : <XCircle className="w-5 h-5 text-danger-500 mx-auto" />}</td>
                    <td className="text-sm text-gray-500">{v.dev}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Distribución Tiempos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header"><h3 className="font-semibold">Distribución Tiempo Ciclo</h3></div>
          <div className="card-body h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={generateCycleDistribution()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="rango" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="casos" name="Casos" fill="#3b82f6" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header"><h3 className="font-semibold">Tiempos por Actividad (Promedio)</h3></div>
          <div className="card-body h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={generateActivityTimes()}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="actividad" type="category" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="tiempo_min" name="Minutos" fill="#8b5cf6" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// VISTA REPORTES
// ============================================================================
function ReportesView({ state }: any) {
  const [tipo, setTipo] = useState<TipoReporte>('KPIS_DIARIOS');
  const [formato, setFormato] = useState<'XLSX' | 'CSV' | 'JSON'>('XLSX');
  const [generando, setGenerando] = useState<string | null>(null);

  const reportes: Array<{
    id: string;
    nombre: string;
    tipo: TipoReporte;
    freq: string;
    formato: 'XLSX' | 'CSV' | 'JSON';
    dest: string[];
  }> = [
    { id: 'kpis_diarios', nombre: 'KPIs Diarios Ejecutivos', tipo: 'KPIS_DIARIOS', freq: 'Diario', formato: 'XLSX', dest: ['Gerencia', 'Coordinadores'] },
    { id: 'cuello_botella', nombre: 'Análisis de Cuellos de Botella', tipo: 'CUELLO_BOTELLA', freq: 'Semanal', formato: 'XLSX', dest: ['Analista', 'Coordinador de Olas'] },
    { id: 'productividad', nombre: 'Productividad por Recurso', tipo: 'PRODUCTIVIDAD', freq: 'Diario', formato: 'CSV', dest: ['Coordinadores', 'Talento Humano'] },
    { id: 'calidad', nombre: 'Calidad y Pedido Perfecto', tipo: 'CALIDAD', freq: 'Semanal', formato: 'XLSX', dest: ['Calidad', 'Gerencia'] },
    { id: 'inventario', nombre: 'Inventario y Movimientos', tipo: 'INVENTARIO', freq: 'Diario', formato: 'XLSX', dest: ['Almacén', 'Compras'] },
    { id: 'devoluciones', nombre: 'KPIs de Logística Inversa', tipo: 'DEVOLUCIONES', freq: 'Semanal', formato: 'CSV', dest: ['Devoluciones', 'Atención al Cliente'] },
  ];

  const generar = async (tipoReporte: TipoReporte, formatoSalida: 'XLSX' | 'CSV' | 'JSON', etiqueta: string) => {
    setGenerando(etiqueta);
    try {
      const datasets = construirReportePorTipo(state, tipoReporte);
      const { blob, extension } = await buildDataExport(formatoSalida, datasets);
      downloadBlob(blob, `${etiqueta}_${new Date().toISOString().slice(0, 10)}.${extension}`);
      toast.success(`Reporte generado en archivo ${extension.toUpperCase()}.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setGenerando(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">Reportes Configurados</h3>
          <p className="text-sm text-gray-500">Generación local con los datos compartidos del WMS</p>
        </div>
        <span className="badge bg-primary-100 text-primary-700">Sin dependencia de servicios externos</span>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Reporte</th>
                <th>Frecuencia sugerida</th>
                <th>Formato</th>
                <th>Destinatarios</th>
                <th className="text-center">Acción</th>
              </tr>
            </thead>
            <tbody>
              {reportes.map(r => (
                <tr key={r.id}>
                  <td className="font-medium">{r.nombre}</td>
                  <td><span className="badge bg-blue-100 text-blue-700">{r.freq}</span></td>
                  <td><code className="text-sm bg-gray-100 px-2 py-0.5 rounded">{r.formato}</code></td>
                  <td className="text-sm">{r.dest.join(', ')}</td>
                  <td className="text-center">
                    <button
                      onClick={() => void generar(r.tipo, r.formato, r.id)}
                      disabled={generando === r.id}
                      className="btn btn-secondary btn-sm"
                      title={`Generar ${r.nombre}`}
                    >
                      <Download className="w-4 h-4" />
                      {generando === r.id ? 'Generando...' : 'Generar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generador Ad-hoc */}
      <div className="card">
        <div className="card-header"><h3 className="font-semibold">Generar Reporte Ad-hoc</h3></div>
        <div className="card-body">
          <div className="mb-4 rounded-lg border border-primary-200 bg-primary-50 p-3 text-sm text-primary-800">
            El reporte se descarga con el estado actual de pedidos, picking, packing, inventario y devoluciones.
            El envío por correo y la programación automática son evolución futura de esta demo.
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="label" htmlFor="reporte-tipo">Tipo de Reporte</label>
              <select
                id="reporte-tipo"
                className="input"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as TipoReporte)}
              >
                <option value="KPIS_DIARIOS">KPIs Ejecutivos</option>
                <option value="CUELLO_BOTELLA">Cuellos de Botella</option>
                <option value="PRODUCTIVIDAD">Productividad</option>
                <option value="CALIDAD">Calidad y Devoluciones</option>
                <option value="INVENTARIO">Inventario y Movimientos</option>
                <option value="DEVOLUCIONES">Devoluciones</option>
                <option value="PERSONALIZADO">Reporte ejecutivo completo</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="reporte-formato">Formato</label>
              <select
                id="reporte-formato"
                className="input"
                value={formato}
                onChange={(e) => setFormato(e.target.value as 'XLSX' | 'CSV' | 'JSON')}
              >
                <option value="XLSX">Excel (XLSX)</option>
                <option value="CSV">CSV</option>
                <option value="JSON">JSON</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                onClick={() => void generar(tipo, formato, `reporte_${tipo.toLowerCase()}`)}
                disabled={generando !== null}
                className="btn btn-primary w-full"
              >
                <Download className="w-4 h-4" />
                {generando ? 'Generando...' : 'Generar Reporte'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// FUNCIONES MOCK DATA
// ============================================================================
function generateMockKPIHistorico() {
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
    });
  }
  return data;
}

function generateCapacityDemand() {
  const data = [];
  for (let h = 6; h <= 22; h++) {
    data.push({
      hora: h,
      capacidad: 1444,
      demanda_normal: 1200 + Math.sin((h - 6) / 16 * Math.PI) * 300,
      demanda_pico: 2400 * (h >= 10 && h <= 18 ? 0.8 : 0.3),
    });
  }
  return data;
}

function generateCycleDistribution() {
  return [
    { rango: '< 30 min', casos: 45 },
    { rango: '30-60 min', casos: 280 },
    { rango: '1-1.5 h', casos: 520 },
    { rango: '1.5-2 h', casos: 310 },
    { rango: '2-3 h', casos: 180 },
    { rango: '3-4 h', casos: 65 },
    { rango: '> 4 h', casos: 20 },
  ];
}

function generateActivityTimes() {
  return [
    { actividad: 'API + Validación', tiempo_min: 0.1 },
    { actividad: 'Liberación Olas', tiempo_min: 0.05 },
    { actividad: 'Picking Lotes', tiempo_min: 3.6 },
    { actividad: 'Packing Integrado', tiempo_min: 3.2 },
    { actividad: 'Clasif. Despacho', tiempo_min: 0.6 },
  ];
}

function Gauge({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function CheckCircle({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}

function XCircle({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
}