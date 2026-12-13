// ============================================================================
// PACKING - Tareas, estaciones, cola y productividad
// ============================================================================

import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Package, CheckCircle2, Warehouse, ShoppingCart, BarChart3, Clock,
  Search, User, Boxes, Printer,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, PageHeader, PermissionNotice, StatCard, Tabs, timeAgo,
} from '../components/ModuleUI';

const ESTADO_COLOR: Record<string, string> = {
  PENDIENTE: 'badge-gray',
  EN_PROGRESO: 'badge-warning',
  COMPLETADA: 'badge-success',
};

export function Packing() {
  const { user } = useAuth();
  const { packing, completarPacking } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeEjecutar = hasPermission(rol, 'packing:execute');
  const [busqueda, setBusqueda] = useState('');

  const vista = location.pathname.includes('estaciones')
    ? 'estaciones'
    : location.pathname.includes('cola')
      ? 'cola'
      : location.pathname.includes('estadisticas')
        ? 'estadisticas'
        : 'tareas';

  const filtradas = useMemo(() => packing.filter(t => {
    const texto = `${t.id} ${t.pedido_id} ${t.cliente} ${t.sku} ${t.descripcion} ${t.estacion}`.toLowerCase();
    return !busqueda || texto.includes(busqueda.toLowerCase());
  }), [packing, busqueda]);

  const pendientes = packing.filter(t => t.estado !== 'COMPLETADA');
  const completadas = packing.filter(t => t.estado === 'COMPLETADA').length;
  const unidades = pendientes.reduce((a, t) => a + t.cantidad, 0);
  const estaciones = Array.from(new Set(packing.map(t => t.estacion))).sort();

  const completar = (id: string, pedido: string) => {
    completarPacking(id);
    toast.success(`${pedido} empacado y listo para despacho.`);
  };

  const productividad = useMemo(() => {
    const mapa = new Map<string, { total: number; unidades: number }>();
    packing.filter(t => t.estado === 'COMPLETADA').forEach(t => {
      const nombre = t.packer_nombre || 'Sin asignar';
      const actual = mapa.get(nombre) ?? { total: 0, unidades: 0 };
      actual.total += 1;
      actual.unidades += t.cantidad;
      mapa.set(nombre, actual);
    });
    return Array.from(mapa.entries()).sort(([, a], [, b]) => b.total - a.total);
  }, [packing]);

  const porEstacion = (estacion: string) => packing.filter(t => t.estacion === estacion);

  return (
    <div>
      <PageHeader
        title={vista === 'estaciones' ? 'Estaciones de packing' : vista === 'cola' ? 'Cola por estación' : vista === 'estadisticas' ? 'Estadísticas de packing' : 'Tareas de packing'}
        description="Verificación, empaque y cierre. Al completar el empaque, el pedido queda listo para el manifiesto de despacho."
        icon={<Package className="h-6 w-6" />}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Tareas', href: '/packing/tareas' },
          { label: 'Estaciones', href: '/packing/estaciones' },
          { label: 'Cola', href: '/packing/cola' },
          { label: 'Estadísticas', href: '/packing/estadisticas' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="En cola" value={pendientes.filter(t => t.estado === 'PENDIENTE').length} tone="warning" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="En progreso" value={pendientes.filter(t => t.estado === 'EN_PROGRESO').length} icon={<Package className="h-5 w-5" />} />
        <StatCard label="Empacadas" value={completadas} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Unidades pendientes" value={unidades} tone="gray" icon={<Boxes className="h-5 w-5" />} />
      </div>

      {!puedeEjecutar && (
        <div className="mb-5"><PermissionNotice message="Tu rol puede ver la cola de empaque. Solo PACKER o administración puede completar tareas." /></div>
      )}

      {(vista === 'tareas' || vista === 'cola') && (
        <>
          {vista === 'tareas' && (
            <div className="card mb-4 p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input className="input pl-9" placeholder="Buscar pedido, cliente, SKU o estación…" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            {filtradas.length === 0 ? (
              <EmptyState title="Sin tareas de packing" description="Los pedidos aparecen aquí cuando picking los completa." icon={<Package className="h-6 w-6" />} />
            ) : (
              <div>
                <div className="divide-y divide-gray-100 md:hidden">
                  {filtradas.map(t => (
                    <article key={t.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-gray-500">{t.id} · {t.pedido_id}</p>
                          <h2 className="mt-0.5 font-semibold text-gray-900">{t.descripcion}</h2>
                          <p className="text-xs text-gray-500">{t.sku} · {t.cliente}</p>
                        </div>
                        <span className={clsx('badge flex-shrink-0', ESTADO_COLOR[t.estado])}>{t.estado.replace('_', ' ')}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3">
                        <div>
                          <p className="text-xs text-gray-500">Estación</p>
                          <p className="mt-0.5 flex items-center gap-1 font-semibold text-gray-900"><Warehouse className="h-4 w-4 text-primary-600" />{t.estacion}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Cantidad</p>
                          <p className="mt-0.5 text-lg font-bold text-gray-900">{t.cantidad} <span className="text-xs font-normal">unds</span></p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">Packer: {t.packer_nombre ?? 'Sin asignar'}</p>
                      {puedeEjecutar && t.estado !== 'COMPLETADA' && (
                        <button className="btn-success min-h-11 w-full" onClick={() => completar(t.id, t.pedido_id)}>
                          <CheckCircle2 className="h-5 w-5" /> Completar empaque
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                <div className="table-container hidden md:block">
                <table className="table">
                  <thead>
                    <tr><th>Tarea</th><th>Pedido</th><th>Cliente</th><th>Producto</th><th>Estación</th><th>Estado</th><th>Packer</th><th className="text-right">Acción</th></tr>
                  </thead>
                  <tbody>
                    {filtradas.map(t => (
                      <tr key={t.id}>
                        <td className="font-mono text-xs text-gray-500">{t.id}</td>
                        <td className="font-medium text-gray-900">{t.pedido_id}</td>
                        <td>{t.cliente}</td>
                        <td>
                          <p className="text-sm text-gray-900">{t.descripcion}</p>
                          <p className="text-xs text-gray-500">{t.sku} · {t.cantidad} unds</p>
                        </td>
                        <td><span className="badge badge-gray">{t.estacion}</span></td>
                        <td><span className={clsx('badge', ESTADO_COLOR[t.estado])}>{t.estado.replace('_', ' ')}</span></td>
                        <td className="text-sm text-gray-600">{t.packer_nombre ?? 'Sin asignar'}</td>
                        <td>
                          <div className="flex justify-end">
                            {puedeEjecutar && t.estado !== 'COMPLETADA' && (
                              <button className="btn-success btn-sm" onClick={() => completar(t.id, t.pedido_id)}>
                                <CheckCircle2 className="h-3.5 w-3.5" /> Completar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {vista === 'estaciones' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {estaciones.map(estacion => {
            const tareas = porEstacion(estacion);
            const pendientesEstacion = tareas.filter(t => t.estado !== 'COMPLETADA');
            return (
              <div key={estacion} className="card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Warehouse className="h-5 w-5 text-primary-600" /> {estacion}</h2>
                  <span className={clsx('badge', pendientesEstacion.length ? 'badge-warning' : 'badge-success')}>
                    {pendientesEstacion.length} en cola
                  </span>
                </div>
                <div className="mb-3 flex items-center justify-between text-xs text-gray-500">
                  <span className="flex items-center gap-1"><Printer className="h-3.5 w-3.5" /> Balanza + impresora</span>
                  <span>{tareas.length} total</span>
                </div>
                <div className="space-y-2">
                  {tareas.length === 0 && <p className="text-sm text-gray-500">Sin pedidos asignados.</p>}
                  {tareas.slice(0, 4).map(t => (
                    <div key={t.id} className="rounded-lg border border-gray-100 p-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-900">{t.pedido_id}</span>
                        <span className={clsx('badge', ESTADO_COLOR[t.estado])}>{t.estado}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">{t.cliente} · {t.cantidad} unds</p>
                      {puedeEjecutar && t.estado !== 'COMPLETADA' && (
                        <button className="btn-success btn-sm mt-2 w-full" onClick={() => completar(t.id, t.pedido_id)}>
                          Completar
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {vista === 'estadisticas' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><BarChart3 className="h-5 w-5 text-primary-600" /> Productividad por packer</h2>
            {productividad.length === 0 ? (
              <p className="text-sm text-gray-500">Aún no hay empaques completados.</p>
            ) : (
              <div className="space-y-3">
                {productividad.map(([nombre, datos]) => (
                  <div key={nombre}>
                    <div className="mb-1 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-gray-700"><User className="h-4 w-4 text-gray-400" />{nombre}</span>
                      <span className="text-gray-500">{datos.total} pedidos · {datos.unidades} unds</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100">
                      <div className="h-2 rounded-full bg-success-500" style={{ width: `${Math.min(100, datos.unidades)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><ShoppingCart className="h-5 w-5 text-primary-600" /> Estado de la operación</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">Tareas totales</dt><dd className="font-semibold">{packing.length}</dd></div>
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">Completadas</dt><dd className="font-semibold text-success-600">{completadas}</dd></div>
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">Estaciones activas</dt><dd className="font-semibold">{estaciones.length}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Tasa de cierre</dt><dd className="font-semibold">{packing.length ? Math.round((completadas / packing.length) * 100) : 0}%</dd></div>
            </dl>
            {packing.filter(t => t.completada).slice(0, 3).map(t => (
              <p key={t.id} className="mt-3 text-xs text-gray-500">Última: {t.pedido_id} por {t.packer_nombre} · {timeAgo(t.completada)}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
