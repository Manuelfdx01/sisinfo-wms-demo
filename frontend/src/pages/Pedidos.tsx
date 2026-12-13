// ============================================================================
// GESTIÓN DE PEDIDOS - Lista, detalle, riesgo SLA, bulk operations
// Alineado con: M1 (Gestión pedidos), Sección 7 (Selección procesos), Sección 12 (Rediseño)
// ============================================================================

import React, { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, Filter, Download, Upload, Eye, Edit, Trash2, Check, X,
  AlertTriangle, Clock, Truck, Package, RotateCcw, Flag,
  ChevronLeft, ChevronRight, Minus, Plus, Columns, Rows,
  MoreHorizontal, Calendar, User, MapPin, DollarSign
} from 'lucide-react';
import { clsx } from 'clsx';
import { pedidosService } from '../services/api';
import { useWmsData } from '../context/WmsDataContext';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../types';
import type { Pedido, PedidoEstado, LineaPedido } from '../types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { toast } from 'react-hot-toast';

const ESTADOS_PEDIDO: { value: PedidoEstado; label: string; color: string; icon: React.ReactNode }[] = [
  { value: 'NUEVO', label: 'Nuevo', color: 'bg-gray-100 text-gray-700', icon: <Package className="w-3 h-3" /> },
  { value: 'VALIDADO', label: 'Validado', color: 'bg-blue-100 text-blue-700', icon: <Check className="w-3 h-3" /> },
  { value: 'EN_OLA', label: 'En Ola', color: 'bg-purple-100 text-purple-700', icon: <RotateCcw className="w-3 h-3" /> },
  { value: 'PICKING', label: 'Picking', color: 'bg-orange-100 text-orange-700', icon: <Truck className="w-3 h-3" /> },
  { value: 'PACKING', label: 'Packing', color: 'bg-amber-100 text-amber-700', icon: <Package className="w-3 h-3" /> },
  { value: 'LISTO_DESPACHO', label: 'Listo Despacho', color: 'bg-teal-100 text-teal-700', icon: <Truck className="w-3 h-3" /> },
  { value: 'DESPACHADO', label: 'Despachado', color: 'bg-green-100 text-green-700', icon: <Check className="w-3 h-3" /> },
  { value: 'ENTREGADO', label: 'Entregado', color: 'bg-emerald-100 text-emerald-700', icon: <MapPin className="w-3 h-3" /> },
  { value: 'DEVUELTO', label: 'Devuelto', color: 'bg-red-100 text-red-700', icon: <RotateCcw className="w-3 h-3" /> },
  { value: 'CANCELADO', label: 'Cancelado', color: 'bg-gray-100 text-gray-500 line-through', icon: <X className="w-3 h-3" /> },
  { value: 'EXCEPCION', label: 'Excepción', color: 'bg-danger-100 text-danger-700', icon: <AlertTriangle className="w-3 h-3" /> },
];

const CANALES = ['mercado_libre', 'tienda_propia', 'amazon', 'linio'];

export function Pedidos() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { pedidos: pedidosDemo, crearOla, cancelarPedidos } = useWmsData();
  const puedeCrear = user ? hasPermission(user.rol, 'pedidos:create') : false;
  const puedeGestionar = user ? hasPermission(user.rol, 'pedidos:manage') : false;
  const puedeCrearOlas = user ? hasPermission(user.rol, 'olas:manage') : false;
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [filters, setFilters] = useState({
    search: '',
    estado: '',
    id_canal: '',
    fecha_desde: '',
    fecha_hasta: '',
    sla_riesgo: false,
  });
  const [sort, setSort] = useState<{ campo: string; direccion: 'asc' | 'desc' }>({ campo: 'fecha_creacion', direccion: 'desc' });
  const [selectedPedidos, setSelectedPedidos] = useState<string[]>([]);
  const [showDetail, setShowDetail] = useState<Pedido | null>(null);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Fetch pedidos
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['pedidos', page, pageSize, filters, sort],
    queryFn: () => pedidosService.list({ ...filters, page, page_size: pageSize, ordenar_por: sort.campo, orden: sort.direccion }),
    placeholderData: (previous) => previous,
    retry: 1,
  });

  // Si el backend no responde, mostramos los pedidos del flujo demo compartido
  const pedidosDemoFiltrados = useMemo(() => pedidosDemo.filter(pedido => {
    const texto = `${pedido.id_pedido} ${pedido.id_canal} ${pedido.id_cliente} ${String(pedido.metadata_json.cliente ?? '')}`.toLowerCase();
    const coincideBusqueda = !filters.search || texto.includes(filters.search.toLowerCase());
    const coincideEstado = !filters.estado || pedido.estado === filters.estado;
    const coincideCanal = !filters.id_canal || pedido.id_canal === filters.id_canal;
    const enRiesgo = (new Date(pedido.fecha_promesa).getTime() - Date.now()) < 4 * 3600_000
      && !['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(pedido.estado);
    const coincideSla = !filters.sla_riesgo || enRiesgo;
    return coincideBusqueda && coincideEstado && coincideCanal && coincideSla;
  }), [pedidosDemo, filters]);

  const pedidosApi = data?.data ?? [];
  const pedidos: Pedido[] = pedidosApi.length > 0 ? pedidosApi : pedidosDemoFiltrados;
  const total = pedidosApi.length > 0 ? (data?.total ?? 0) : pedidosDemoFiltrados.length;
  const totalPages = pedidosApi.length > 0 ? (data?.total_pages ?? 1) : 1;

  // Mutations
  const cancelMutation = useMutation({
    mutationFn: ({ id, motivo }: { id: string; motivo: string }) => pedidosService.cancelar(id, motivo),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pedidos'] }); toast.success('Pedido cancelado'); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Error al cancelar'),
  });

  const validarMutation = useMutation({
    mutationFn: (id: string) => pedidosService.validar(id),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pedidos'] }); toast.success('Pedido validado'); },
  });

  const asignarOlaMutation = useMutation({
    mutationFn: ({ id, id_ola }: { id: string; id_ola: string }) => pedidosService.asignarOla(id, id_ola),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pedidos'] }); toast.success('Asignado a ola'); },
  });

  const bulkCancelMutation = useMutation({
    mutationFn: ({ ids, motivo }: { ids: string[]; motivo: string }) => pedidosService.bulkCancel(ids, motivo),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pedidos'] }); setSelectedPedidos([]); toast.success('Pedidos cancelados'); },
  });

  const bulkAssignOlaMutation = useMutation({
    mutationFn: ({ ids, id_ola }: { ids: string[]; id_ola: string }) => pedidosService.bulkAssignOla(ids, id_ola),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['pedidos'] }); setSelectedPedidos([]); toast.success('Asignados a ola'); },
  });

  // Handlers
  const handleSort = (campo: string) => {
    setSort(prev => ({ campo, direccion: prev.campo === campo && prev.direccion === 'asc' ? 'desc' : 'asc' }));
  };

  const toggleSelect = (id: string) => {
    setSelectedPedidos(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const toggleSelectAll = () => {
    if (selectedPedidos.length === pedidos.length) {
      setSelectedPedidos([]);
    } else {
      setSelectedPedidos(pedidos.map(p => p.id_pedido));
    }
  };

  const getEstadoInfo = (estado: PedidoEstado) => ESTADOS_PEDIDO.find(e => e.value === estado) || ESTADOS_PEDIDO[0];

  const isSlaRiesgo = (pedido: Pedido) => {
    const horasRestantes = (new Date(pedido.fecha_promesa).getTime() - Date.now()) / 36e5;
    return horasRestantes < 4 && !['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(pedido.estado);
  };

  const exportarPedidos = () => {
    const encabezados = ['id_pedido', 'cliente', 'canal', 'sku', 'unidades', 'estado', 'fecha_promesa'];
    const filas = pedidos.map(p => [
      p.id_pedido,
      String(p.metadata_json.cliente ?? p.id_cliente),
      p.id_canal,
      String(p.metadata_json.sku ?? ''),
      p.total_unidades,
      p.estado,
      p.fecha_promesa,
    ]);
    const csv = [encabezados, ...filas]
      .map(fila => fila.map(valor => `"${String(valor).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `pedidos_${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    URL.revokeObjectURL(url);
    toast.success(`${filas.length} pedido(s) exportados.`);
  };

  return (
    <div className="space-y-6">
      {/* Header + Filtros */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Gestión de Pedidos</h1>
          <p className="page-subtitle">{total.toLocaleString()} pedidos • {pedidos.filter(isSlaRiesgo).length} en riesgo SLA</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-secondary btn-sm" onClick={exportarPedidos}><Download className="w-4 h-4" /> Exportar</button>
          {puedeCrear && <button className="btn btn-secondary btn-sm" onClick={() => navigate('/pedidos/importar')}><Upload className="w-4 h-4" /> Importar</button>}
          {puedeCrear && <button className="btn btn-primary btn-sm" onClick={() => navigate('/pedidos/nuevo')}><Plus className="w-4 h-4" /> Nuevo Pedido</button>}
        </div>
      </div>

      {/* Filtros */}
      <div className="card p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 mb-4">
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="search"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Buscar por ID, canal, cliente, SKU..."
              className="input pl-10"
            />
          </div>
          <select value={filters.estado} onChange={(e) => setFilters({ ...filters, estado: e.target.value })} className="input">
            <option value="">Todos los estados</option>
            {ESTADOS_PEDIDO.map(e => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
          <select value={filters.id_canal} onChange={(e) => setFilters({ ...filters, id_canal: e.target.value })} className="input">
            <option value="">Todos los canales</option>
            {CANALES.map(c => <option key={c} value={c}>{c.replace('_', ' ')}</option>)}
          </select>
          <input type="date" value={filters.fecha_desde} onChange={(e) => setFilters({ ...filters, fecha_desde: e.target.value })} className="input" placeholder="Fecha desde" />
          <input type="date" value={filters.fecha_hasta} onChange={(e) => setFilters({ ...filters, fecha_hasta: e.target.value })} className="input" placeholder="Fecha hasta" />
        </div>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={filters.sla_riesgo} onChange={(e) => setFilters({ ...filters, sla_riesgo: e.target.checked })} className="w-4 h-4 text-primary-600 border-gray-300 rounded" />
            Solo pedidos en riesgo SLA ({'<4h'})
          </label>
          <button onClick={() => setFilters({ search: '', estado: '', id_canal: '', fecha_desde: '', fecha_hasta: '', sla_riesgo: false })} className="btn btn-ghost btn-sm">
            <X className="w-4 h-4" /> Limpiar
          </button>
        </div>
      </div>

      {/* Toolbar Acciones Bulk */}
      {selectedPedidos.length > 0 && (
        <div className="card p-4 bg-primary-50 border-primary-200">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-primary-700">{selectedPedidos.length} pedidos seleccionados</span>
            <div className="flex flex-wrap items-center gap-2">
              {puedeCrearOlas && <button onClick={() => { const res = crearOla(selectedPedidos); if (res.ok) { toast.success(res.message); setSelectedPedidos([]); } else { toast.error(res.message); } }} className="btn btn-primary btn-sm">
                <RotateCcw className="w-4 h-4" /> Liberar en nueva ola
              </button>}
              {puedeGestionar && <button onClick={() => { const res = cancelarPedidos(selectedPedidos); if (res.ok) { toast.success(res.message); setSelectedPedidos([]); } else { toast.error(res.message); } }} className="btn btn-danger btn-sm">
                <X className="w-4 h-4" /> Cancelar
              </button>}
              <button onClick={() => setSelectedPedidos([])} className="btn btn-ghost btn-sm">Deseleccionar</button>
            </div>
          </div>
        </div>
      )}

      {/* Tabla / Cards */}
      <div className="card overflow-hidden">
        {/* Header tabla */}
        <div className="flex flex-col gap-3 border-b border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button onClick={toggleSelectAll} className="p-1 rounded hover:bg-gray-100" aria-label={selectedPedidos.length === pedidos.length && pedidos.length > 0 ? 'Deseleccionar todo' : 'Seleccionar todo'}>
              {selectedPedidos.length === pedidos.length && pedidos.length > 0 ? <Check className="w-5 h-5 text-primary-600" /> : <Minus className="w-5 h-5 text-gray-400" />}
            </button>
            <span className="text-sm text-gray-500">Mostrando {((page - 1) * pageSize) + 1} - {Math.min(page * pageSize, total)} de {total.toLocaleString()}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setViewMode('table')} className={clsx('p-2 rounded', viewMode === 'table' ? 'bg-primary-100 text-primary-600' : 'text-gray-400 hover:text-gray-600')}>
              <Rows className="w-5 h-5" />
            </button>
            <button onClick={() => setViewMode('cards')} className={clsx('p-2 rounded', viewMode === 'cards' ? 'bg-primary-100 text-primary-600' : 'text-gray-400 hover:text-gray-600')}>
              <Columns className="w-5 h-5" />
            </button>
            <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} className="input w-auto text-sm py-1">
              <option value="10">10 por página</option>
              <option value="20">20 por página</option>
              <option value="50">50 por página</option>
              <option value="100">100 por página</option>
            </select>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="table-container">
            <table className="table">
              <thead className="sticky top-0 bg-gray-50">
                <tr>
                  <th className="w-12"><input type="checkbox" checked={selectedPedidos.length === pedidos.length && pedidos.length > 0} onChange={toggleSelectAll} className="w-4 h-4 text-primary-600 border-gray-300 rounded" /></th>
                  <th onClick={() => handleSort('canal_pedido_id')} className="cursor-pointer">Pedido / Canal <ChevronLeft className="w-4 h-4 inline" /></th>
                  <th onClick={() => handleSort('estado')} className="cursor-pointer">Estado <ChevronLeft className="w-4 h-4 inline" /></th>
                  <th onClick={() => handleSort('fecha_creacion')} className="cursor-pointer">Creación <ChevronLeft className="w-4 h-4 inline" /></th>
                  <th onClick={() => handleSort('fecha_promesa')} className="cursor-pointer">Promesa SLA <ChevronLeft className="w-4 h-4 inline" /></th>
                  <th className="text-center">Líneas / Unds</th>
                  <th className="text-right">Valor</th>
                  <th className="text-center">Riesgo</th>
                  <th className="w-12"></th>
                </tr>
              </thead>
              <tbody>
                {isLoading && pedidos.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-12"><div className="flex items-center justify-center gap-2"><svg className="animate-spin h-6 w-6 text-primary-600" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg><span>Cargando...</span></div></td></tr>
                ) : pedidos.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-12 text-gray-500">No se encontraron pedidos</td></tr>
                ) : (
                  pedidos.map(pedido => (
                    <tr key={pedido.id_pedido} className={clsx(isSlaRiesgo(pedido) && 'bg-danger-50/50')}>
                      <td><input type="checkbox" checked={selectedPedidos.includes(pedido.id_pedido)} onChange={() => toggleSelect(pedido.id_pedido)} className="w-4 h-4 text-primary-600 border-gray-300 rounded" /></td>
                      <td>
                        <div>
                          <p className="font-mono text-sm font-medium text-gray-900">{pedido.canal_pedido_id || pedido.id_pedido.slice(0, 8)}</p>
                          <p className="text-xs text-gray-500">{pedido.id_canal}</p>
                        </div>
                      </td>
                      <td>
                        <span className={clsx('badge', getEstadoInfo(pedido.estado).color)}>
                          {getEstadoInfo(pedido.estado).icon} {getEstadoInfo(pedido.estado).label}
                        </span>
                      </td>
                      <td className="text-sm whitespace-nowrap">{format(new Date(pedido.fecha_creacion), 'dd/MM/yyyy HH:mm', { locale: es })}</td>
                      <td className={clsx('text-sm whitespace-nowrap', isSlaRiesgo(pedido) ? 'text-danger-600 font-medium' : 'text-gray-500')}>
                        {format(new Date(pedido.fecha_promesa), 'dd/MM/yyyy HH:mm', { locale: es })}
                      </td>
                      <td className="text-center text-sm">{pedido.total_lineas} / {pedido.total_unidades}</td>
                      <td className="text-right font-mono text-sm">${pedido.valor_total.toLocaleString()}</td>
                      <td className="text-center">
                        {isSlaRiesgo(pedido) && (
                          <span className="badge bg-danger-100 text-danger-700 flex items-center gap-1 justify-center">
                            <Flag className="w-3 h-3" />
                            <span className="hidden sm:inline">{Math.round((new Date(pedido.fecha_promesa).getTime() - Date.now()) / 36e5)}h</span>
                          </span>
                        )}
                      </td>
                      <td>
                        <button onClick={() => setShowDetail(pedido)} className="p-1 text-gray-400 hover:text-gray-600" aria-label="Ver detalle">
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[600px] overflow-y-auto">
            {pedidos.map(pedido => (
              <div key={pedido.id_pedido} className={clsx('card p-4 border', isSlaRiesgo(pedido) && 'border-danger-200 bg-danger-50/50', selectedPedidos.includes(pedido.id_pedido) && 'ring-2 ring-primary-500')}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={selectedPedidos.includes(pedido.id_pedido)} onChange={() => toggleSelect(pedido.id_pedido)} className="w-4 h-4 text-primary-600 border-gray-300 rounded mt-0.5" />
                    <span className={clsx('badge', getEstadoInfo(pedido.estado).color)}>{getEstadoInfo(pedido.estado).label}</span>
                    {isSlaRiesgo(pedido) && <span className="badge bg-danger-100 text-danger-700"><Flag className="w-3 h-3" /> Riesgo SLA</span>}
                  </div>
                  <button onClick={() => setShowDetail(pedido)} className="p-1 text-gray-400 hover:text-gray-600"><Eye className="w-4 h-4" /></button>
                </div>
                <p className="font-mono text-sm font-medium text-gray-900 mb-1">{pedido.canal_pedido_id || pedido.id_pedido.slice(0, 8)}</p>
                <p className="text-xs text-gray-500 mb-2">{pedido.id_canal}</p>
                <div className="grid grid-cols-3 gap-2 text-xs mb-3">
                  <div><span className="text-gray-500">Creado:</span> <span className="block font-medium">{format(new Date(pedido.fecha_creacion), 'dd/MM HH:mm', { locale: es })}</span></div>
                  <div><span className="text-gray-500">Promesa:</span> <span className={clsx('block font-medium', isSlaRiesgo(pedido) ? 'text-danger-600' : '')}>{format(new Date(pedido.fecha_promesa), 'dd/MM HH:mm', { locale: es })}</span></div>
                  <div><span className="text-gray-500">Valor:</span> <span className="block font-medium">${pedido.valor_total.toLocaleString()}</span></div>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{pedido.total_lineas} líneas · {pedido.total_unidades} unds</span>
                  <span>Prioridad: {pedido.prioridad}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-gray-500">Página {page} de {totalPages}</span>
            <div className="flex flex-wrap items-center gap-1">
              <button onClick={() => setPage(1)} disabled={page === 1} className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"><ChevronLeft className="w-5 h-5" /><ChevronLeft className="w-5 h-5" /></button>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"><ChevronLeft className="w-5 h-5" /></button>
              {[...Array(Math.min(5, totalPages))].map((_, i) => {
                let p: number;
                if (totalPages <= 5) p = i + 1;
                else if (page <= 3) p = i + 1;
                else if (page >= totalPages - 2) p = totalPages - 4 + i;
                else p = page - 2 + i;
                return <button key={p} onClick={() => setPage(p)} className={clsx('w-8 h-8 rounded font-medium', page === p ? 'bg-primary-600 text-white' : 'text-gray-600 hover:bg-gray-100')}>{p}</button>;
              })}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"><ChevronRight className="w-5 h-5" /></button>
              <button onClick={() => setPage(totalPages)} disabled={page === totalPages} className="p-2 rounded hover:bg-gray-100 disabled:opacity-50"><ChevronRight className="w-5 h-5" /><ChevronRight className="w-5 h-5" /></button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}