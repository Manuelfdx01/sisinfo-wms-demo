// ============================================================================
// OLAS / LIBERACIÓN - Creación, seguimiento y optimización por SLA
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  RotateCcw, Plus, Zap, Package, Clock, AlertTriangle, CheckCircle2,
  ChevronDown, ChevronUp, Users, Layers,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData, type OlaTipoSlaDemo } from '../context/WmsDataContext';
import type { Pedido, UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, PageHeader, PermissionNotice, StatCard, Tabs, formatDate, timeAgo,
} from '../components/ModuleUI';

const TIPO_SLA: Record<OlaTipoSlaDemo, { label: string; color: string; descripcion: string }> = {
  MISMO_DIA: { label: 'Mismo día', color: 'badge-danger', descripcion: 'Prioriza pedidos con promesa en las próximas horas.' },
  ESTANDAR: { label: 'Estándar', color: 'badge-warning', descripcion: 'Agrupa pedidos de prioridad normal.' },
  PROGRAMADA: { label: 'Programada', color: 'badge-primary', descripcion: 'Ola planificada para un corte futuro.' },
};

const cliente = (p: Pedido) => String(p.metadata_json.cliente ?? p.id_cliente);
const sku = (p: Pedido) => String(p.metadata_json.sku ?? '—');

function enRiesgo(p: Pedido): boolean {
  if (['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(p.estado)) return false;
  return new Date(p.fecha_promesa).getTime() - Date.now() < 4 * 3600_000;
}

export function Olas() {
  const { user } = useAuth();
  const { pedidos, olas, crearOla } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeCrear = hasPermission(rol, 'olas:manage') || hasPermission(rol, 'olas:create');

  const vista = location.pathname.endsWith('/crear')
    ? 'crear'
    : location.pathname.endsWith('/optimizar')
      ? 'optimizar'
      : 'lista';

  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [tipoSla, setTipoSla] = useState<OlaTipoSlaDemo>('MISMO_DIA');
  const [expandida, setExpandida] = useState<string | null>(null);

  const pendientes = useMemo(
    () => pedidos.filter(p => p.estado === 'NUEVO' || p.estado === 'VALIDADO'),
    [pedidos],
  );
  const riesgos = pendientes.filter(enRiesgo);
  const activas = olas.filter(o => o.estado !== 'COMPLETADA');
  const pedidosEnOlas = new Set(olas.flatMap(o => o.pedido_ids)).size;

  const toggle = (id: string) => {
    setSeleccion(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const seleccionarRiesgo = () => setSeleccion(riesgos.map(p => p.id_pedido));
  const seleccionarTodo = () => setSeleccion(pendientes.map(p => p.id_pedido));
  const limpiar = () => setSeleccion([]);

  const crear = () => {
    if (seleccion.length === 0) {
      toast.error('Selecciona al menos un pedido pendiente.');
      return;
    }
    const resultado = crearOla(seleccion, tipoSla);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setSeleccion([]);
  };

  const pedidosDeOla = (ids: string[]) => pedidos.filter(p => ids.includes(p.id_pedido));

  return (
    <div>
      <PageHeader
        title={vista === 'crear' ? 'Crear ola' : vista === 'optimizar' ? 'Optimizar olas' : 'Gestión de olas'}
        description={
          vista === 'crear'
            ? 'Selecciona pedidos validados o nuevos y libera una ola. Al crearla se generan tareas de picking para el equipo.'
            : vista === 'optimizar'
              ? 'Sugerencias de agrupación según riesgo SLA, prioridad y cantidad de unidades.'
              : 'Liberación dinámica por SLA. Cada ola genera tareas de picking visibles para los preparadores.'
        }
        icon={<RotateCcw className="h-6 w-6" />}
        actions={puedeCrear && vista === 'lista' && (
          <a href="/olas/crear" className="btn-primary"><Plus className="h-4 w-4" /> Crear ola</a>
        )}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Gestión de olas', href: '/olas' },
          { label: 'Crear ola', href: '/olas/crear' },
          { label: 'Optimizar', href: '/olas/optimizar' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Olas activas" value={activas.length} icon={<Layers className="h-5 w-5" />} />
        <StatCard label="Pedidos pendientes" value={pendientes.length} tone="warning" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="En riesgo SLA" value={riesgos.length} tone="danger" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Pedidos en olas" value={pedidosEnOlas} tone="success" icon={<Package className="h-5 w-5" />} />
      </div>

      {vista === 'lista' && (
        <div className="space-y-4">
          {olas.length === 0 ? (
            <div className="card"><EmptyState title="Aún no hay olas" description="Crea la primera ola desde el botón superior." /></div>
          ) : (
            olas.map(ola => {
              const items = pedidosDeOla(ola.pedido_ids);
              const abierta = expandida === ola.id;
              return (
                <div key={ola.id} className="card overflow-hidden">
                  <button
                    className="flex w-full flex-col gap-3 p-5 text-left sm:flex-row sm:items-center sm:justify-between"
                    onClick={() => setExpandida(abierta ? null : ola.id)}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600">
                        <RotateCcw className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-gray-900">{ola.id}</span>
                          <span className={clsx('badge', TIPO_SLA[ola.tipo_sla].color)}>{TIPO_SLA[ola.tipo_sla].label}</span>
                          <span className={clsx('badge', ola.estado === 'COMPLETADA' ? 'badge-success' : 'badge-gray')}>{ola.estado}</span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                          {ola.total_pedidos} pedido(s) · creada por {ola.creador} · {timeAgo(ola.creada)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-600">
                      <span>{items.filter(p => p.estado === 'PICKING' || p.estado === 'EN_OLA').length} activos</span>
                      <span>{items.filter(p => p.estado === 'PACKING').length} en packing</span>
                      {abierta ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </div>
                  </button>
                  {abierta && (
                    <div className="border-t border-gray-100">
                      {items.length === 0 ? (
                        <p className="p-5 text-sm text-gray-500">No se encontraron pedidos asociados.</p>
                      ) : (
                        <div className="table-container">
                          <table className="table">
                            <thead><tr><th>Pedido</th><th>Cliente</th><th>SKU</th><th>Unidades</th><th>Estado</th><th>Promesa</th></tr></thead>
                            <tbody>
                              {items.map(p => (
                                <tr key={p.id_pedido}>
                                  <td className="font-medium text-gray-900">{p.id_pedido}</td>
                                  <td>{cliente(p)}</td>
                                  <td>{sku(p)}</td>
                                  <td>{p.total_unidades}</td>
                                  <td><span className="badge badge-gray">{p.estado}</span></td>
                                  <td>{formatDate(p.fecha_promesa)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {(vista === 'crear' || vista === 'optimizar') && (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="card overflow-hidden">
            <div className="card-header flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-gray-900">Pedidos disponibles</h2>
                <p className="text-xs text-gray-500">{pendientes.length} pedidos nuevos o validados sin ola.</p>
              </div>
              <div className="flex gap-2">
                {vista === 'optimizar' && (
                  <button className="btn-secondary btn-sm" onClick={seleccionarRiesgo}>
                    <Zap className="h-3.5 w-3.5" /> Riesgo SLA ({riesgos.length})
                  </button>
                )}
                <button className="btn-secondary btn-sm" onClick={seleccionarTodo}>Seleccionar todo</button>
                <button className="btn-ghost btn-sm" onClick={limpiar}>Limpiar</button>
              </div>
            </div>
            {pendientes.length === 0 ? (
              <EmptyState title="No hay pedidos pendientes" description="Todos los pedidos ya están en una ola o fueron despachados." />
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr>
                      <th className="w-10"></th>
                      <th>Pedido</th><th>Cliente</th><th>SKU</th><th>Prioridad</th><th>SLA</th><th>Unidades</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendientes.map(p => {
                      const riesgo = enRiesgo(p);
                      return (
                        <tr key={p.id_pedido} className={clsx(seleccion.includes(p.id_pedido) && 'bg-primary-50/60')}>
                          <td>
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-gray-300 text-primary-600"
                              checked={seleccion.includes(p.id_pedido)}
                              onChange={() => toggle(p.id_pedido)}
                              aria-label={`Seleccionar ${p.id_pedido}`}
                            />
                          </td>
                          <td className="font-medium text-gray-900">{p.id_pedido}</td>
                          <td>{cliente(p)}</td>
                          <td>{sku(p)}</td>
                          <td><span className={clsx('badge', p.prioridad === 1 ? 'badge-danger' : 'badge-gray')}>P{p.prioridad}</span></td>
                          <td>
                            <span className={clsx('badge', riesgo ? 'badge-danger' : 'badge-gray')}>
                              {riesgo ? 'En riesgo' : `${p.sla_horas} h`}
                            </span>
                          </td>
                          <td>{p.total_unidades}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-900">
                <Layers className="h-5 w-5 text-primary-600" /> Configuración de la ola
              </h2>
              <div className="space-y-2">
                {(Object.keys(TIPO_SLA) as OlaTipoSlaDemo[]).map(tipo => (
                  <button
                    key={tipo}
                    onClick={() => setTipoSla(tipo)}
                    className={clsx(
                      'w-full rounded-lg border p-3 text-left transition-colors',
                      tipoSla === tipo ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:bg-gray-50',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-900">{TIPO_SLA[tipo].label}</span>
                      {tipoSla === tipo && <CheckCircle2 className="h-4 w-4 text-primary-600" />}
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500">{TIPO_SLA[tipo].descripcion}</p>
                  </button>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-gray-50 p-3 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Seleccionados</span><strong>{seleccion.length}</strong></div>
                <div className="flex justify-between"><span className="text-gray-500">Unidades</span><strong>{pedidos.filter(p => seleccion.includes(p.id_pedido)).reduce((a, p) => a + p.total_unidades, 0)}</strong></div>
                <div className="flex justify-between"><span className="text-gray-500">En riesgo</span><strong className="text-danger-600">{pedidos.filter(p => seleccion.includes(p.id_pedido) && enRiesgo(p)).length}</strong></div>
              </div>
              {puedeCrear ? (
                <button className="btn-primary mt-4 w-full" onClick={crear} disabled={seleccion.length === 0}>
                  <Plus className="h-4 w-4" /> Liberar ola
                </button>
              ) : (
                <div className="mt-4"><PermissionNotice message="Solo coordinación de olas o administración puede liberar olas." /></div>
              )}
            </div>

            {vista === 'optimizar' && (
              <div className="card p-5">
                <h2 className="mb-2 flex items-center gap-2 font-semibold text-gray-900">
                  <Zap className="h-5 w-5 text-warning-500" /> Sugerencia automática
                </h2>
                <p className="text-sm text-gray-500">
                  Se recomienda liberar primero los {riesgos.length} pedidos en riesgo SLA y completar la ola con pedidos de prioridad 1.
                </p>
                <button className="btn-warning mt-3 w-full" onClick={() => { setSeleccion(riesgos.map(p => p.id_pedido)); setTipoSla('MISMO_DIA'); toast.success('Pedidos en riesgo seleccionados.'); }}>
                  Aplicar sugerencia
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {vista === 'lista' && activas.length > 0 && (
        <div className="mt-5 flex items-center gap-2 text-xs text-gray-500">
          <Users className="h-4 w-4" /> Las tareas generadas ya están visibles en Picking para los preparadores.
        </div>
      )}
    </div>
  );
}
