// ============================================================================
// PICKING - Tareas, vista RF, rutas y productividad
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ClipboardList, Package, Play, CheckCircle2, Search, Truck, BarChart3,
  MapPin, Clock, User, ArrowRight,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, PageHeader, PermissionNotice, StatCard, Tabs, timeAgo,
} from '../components/ModuleUI';

const ESTADO_COLOR: Record<string, string> = {
  PENDIENTE: 'badge-gray',
  ASIGNADA: 'badge-primary',
  EN_PROGRESO: 'badge-warning',
  COMPLETADA: 'badge-success',
};

export function Picking() {
  const { user } = useAuth();
  const { picking, iniciarPicking, completarPicking } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeEjecutar = hasPermission(rol, 'picking:execute');

  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');

  const vista = location.pathname.includes('mis-tareas')
    ? 'mis-tareas'
    : location.pathname.includes('rutas')
      ? 'rutas'
      : location.pathname.includes('estadisticas')
        ? 'estadisticas'
        : 'tareas';

  const misTareas = useMemo(() => {
    if (rol === 'PICKER') {
      return picking.filter(t =>
        t.estado !== 'COMPLETADA' &&
        (!t.picker_id || t.picker_id === 'picker1' || t.picker_nombre === user?.nombre),
      );
    }
    return picking.filter(t => t.estado !== 'COMPLETADA');
  }, [picking, rol, user?.nombre]);

  const base = vista === 'mis-tareas' ? misTareas : picking;

  const filtradas = useMemo(() => base.filter(t => {
    const texto = `${t.id} ${t.pedido_id} ${t.cliente} ${t.sku} ${t.descripcion} ${t.ubicacion}`.toLowerCase();
    return (!busqueda || texto.includes(busqueda.toLowerCase())) && (!estado || t.estado === estado);
  }), [base, busqueda, estado]);

  const pendientes = picking.filter(t => t.estado === 'PENDIENTE' || t.estado === 'ASIGNADA').length;
  const enProgreso = picking.filter(t => t.estado === 'EN_PROGRESO').length;
  const completadas = picking.filter(t => t.estado === 'COMPLETADA').length;
  const unidades = picking.filter(t => t.estado !== 'COMPLETADA').reduce((a, t) => a + t.cantidad, 0);

  const ejecutar = (accion: () => void, mensaje: string) => {
    accion();
    toast.success(mensaje);
  };

  const rutas = useMemo(() => {
    const mapa = new Map<string, typeof picking>();
    picking.filter(t => t.estado !== 'COMPLETADA').forEach(t => {
      const zona = t.ubicacion.split('-')[0] || 'SIN ZONA';
      mapa.set(zona, [...(mapa.get(zona) ?? []), t]);
    });
    return Array.from(mapa.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [picking]);

  const productividad = useMemo(() => {
    const mapa = new Map<string, { total: number; unidades: number; pendientes: number }>();
    picking.forEach(t => {
      const nombre = t.picker_nombre || 'Sin asignar';
      const actual = mapa.get(nombre) ?? { total: 0, unidades: 0, pendientes: 0 };
      actual.total += t.estado === 'COMPLETADA' ? 1 : 0;
      actual.unidades += t.estado === 'COMPLETADA' ? t.cantidad : 0;
      actual.pendientes += t.estado !== 'COMPLETADA' ? 1 : 0;
      mapa.set(nombre, actual);
    });
    return Array.from(mapa.entries()).sort(([, a], [, b]) => b.total - a.total);
  }, [picking]);

  return (
    <div>
      <PageHeader
        title={vista === 'mis-tareas' ? 'Mis tareas (RF)' : vista === 'rutas' ? 'Rutas optimizadas' : vista === 'estadisticas' ? 'Estadísticas de picking' : 'Tareas de picking'}
        description="Preparación de pedidos generada por las olas. Al completar una tarea, el pedido pasa automáticamente a la cola de packing."
        icon={<ClipboardList className="h-6 w-6" />}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Tareas', href: '/picking/tareas' },
          { label: 'Mis tareas (RF)', href: '/picking/mis-tareas' },
          { label: 'Rutas', href: '/picking/rutas' },
          { label: 'Estadísticas', href: '/picking/estadisticas' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pendientes" value={pendientes} tone="warning" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="En progreso" value={enProgreso} icon={<Play className="h-5 w-5" />} />
        <StatCard label="Completadas" value={completadas} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Unidades por preparar" value={unidades} tone="gray" icon={<Package className="h-5 w-5" />} />
      </div>

      {!puedeEjecutar && (
        <div className="mb-5"><PermissionNotice message="Tu rol puede consultar las tareas, pero solo PICKER o administración puede iniciar y completar preparaciones." /></div>
      )}

      {(vista === 'tareas' || vista === 'mis-tareas') && (
        <>
          <div className="card mb-4 p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input className="input pl-9" placeholder="Buscar pedido, SKU, cliente o ubicación…" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
              </div>
              <select className="input" value={estado} onChange={e => setEstado(e.target.value)}>
                <option value="">Todos los estados</option>
                <option value="PENDIENTE">Pendiente</option>
                <option value="EN_PROGRESO">En progreso</option>
                <option value="COMPLETADA">Completada</option>
              </select>
            </div>
          </div>

          <div className="card overflow-hidden">
            {filtradas.length === 0 ? (
              <EmptyState title="Sin tareas" description={vista === 'mis-tareas' ? 'No tienes tareas pendientes asignadas. Revisa la vista general.' : 'No hay tareas con el filtro actual.'} />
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
                          <p className="text-xs text-gray-500">Ubicación</p>
                          <p className="mt-0.5 flex items-center gap-1 font-semibold text-gray-900"><MapPin className="h-4 w-4 text-primary-600" />{t.ubicacion}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Cantidad</p>
                          <p className="mt-0.5 text-lg font-bold text-gray-900">{t.cantidad} <span className="text-xs font-normal">unds</span></p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">Responsable: {t.picker_nombre ?? 'Sin asignar'}</p>
                      {puedeEjecutar && t.estado !== 'COMPLETADA' && (
                        t.estado === 'EN_PROGRESO' ? (
                          <button className="btn-success min-h-11 w-full" onClick={() => ejecutar(() => completarPicking(t.id), `${t.pedido_id} preparado y enviado a packing.`)}>
                            <CheckCircle2 className="h-5 w-5" /> Completar preparación
                          </button>
                        ) : (
                          <button className="btn-primary min-h-11 w-full" onClick={() => ejecutar(() => iniciarPicking(t.id), `Picking iniciado para ${t.pedido_id}.`)}>
                            <Play className="h-5 w-5" /> Iniciar preparación
                          </button>
                        )
                      )}
                    </article>
                  ))}
                </div>
                <div className="table-container hidden md:block">
                <table className="table">
                  <thead>
                    <tr><th>Tarea</th><th>Pedido / Cliente</th><th>Producto</th><th>Ubicación</th><th>Cant.</th><th>Estado</th><th>Responsable</th><th className="text-right">Acciones</th></tr>
                  </thead>
                  <tbody>
                    {filtradas.map(t => (
                      <tr key={t.id}>
                        <td className="font-mono text-xs text-gray-500">{t.id}</td>
                        <td>
                          <p className="font-medium text-gray-900">{t.pedido_id}</p>
                          <p className="text-xs text-gray-500">{t.cliente}</p>
                        </td>
                        <td>
                          <p className="text-sm text-gray-900">{t.descripcion}</p>
                          <p className="text-xs text-gray-500">{t.sku}</p>
                        </td>
                        <td><span className="inline-flex items-center gap-1 text-sm"><MapPin className="h-3.5 w-3.5 text-gray-400" />{t.ubicacion}</span></td>
                        <td>{t.cantidad}</td>
                        <td><span className={clsx('badge', ESTADO_COLOR[t.estado])}>{t.estado.replace('_', ' ')}</span></td>
                        <td className="text-sm text-gray-600">{t.picker_nombre ?? 'Sin asignar'}</td>
                        <td>
                          <div className="flex justify-end">
                            {puedeEjecutar && t.estado !== 'COMPLETADA' && (
                              t.estado === 'EN_PROGRESO' ? (
                                <button className="btn-success btn-sm" onClick={() => ejecutar(() => completarPicking(t.id), `${t.pedido_id} preparado y enviado a packing.`)}>
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Completar
                                </button>
                              ) : (
                                <button className="btn-primary btn-sm" onClick={() => ejecutar(() => iniciarPicking(t.id), `Picking iniciado para ${t.pedido_id}.`)}>
                                  <Play className="h-3.5 w-3.5" /> Iniciar
                                </button>
                              )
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

      {vista === 'rutas' && (
        <div className="grid gap-4 md:grid-cols-2">
          {rutas.length === 0 ? (
            <div className="card md:col-span-2"><EmptyState title="Sin rutas pendientes" description="Todas las tareas de picking están completadas." /></div>
          ) : (
            rutas.map(([zona, tareas]) => (
              <div key={zona} className="card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold text-gray-900"><MapPin className="h-5 w-5 text-primary-600" /> Zona {zona}</h2>
                  <span className="badge badge-primary">{tareas.length} paradas</span>
                </div>
                <ol className="space-y-2">
                  {tareas.sort((a, b) => a.ubicacion.localeCompare(b.ubicacion)).map((t, i) => (
                    <li key={t.id} className="flex items-center gap-3 rounded-lg border border-gray-100 p-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-600">{i + 1}</span>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">{t.ubicacion} · {t.sku}</p>
                        <p className="text-xs text-gray-500">{t.pedido_id} · {t.cliente}</p>
                      </div>
                      <span className="text-xs text-gray-500">{t.cantidad} unds</span>
                      <ArrowRight className="h-4 w-4 text-gray-300" />
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-gray-500">Secuencia sugerida por ubicación para minimizar recorrido.</p>
              </div>
            ))
          )}
        </div>
      )}

      {vista === 'estadisticas' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><BarChart3 className="h-5 w-5 text-primary-600" /> Productividad por picker</h2>
            <div className="space-y-3">
              {productividad.map(([nombre, datos]) => (
                <div key={nombre}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-gray-700"><User className="h-4 w-4 text-gray-400" />{nombre}</span>
                    <span className="text-gray-500">{datos.total} completadas · {datos.unidades} unds</span>
                  </div>
                  <div className="h-2 rounded-full bg-gray-100">
                    <div className="h-2 rounded-full bg-primary-500" style={{ width: `${Math.min(100, datos.unidades)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><Truck className="h-5 w-5 text-primary-600" /> Resumen operativo</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">Tareas totales</dt><dd className="font-semibold">{picking.length}</dd></div>
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">Completadas</dt><dd className="font-semibold text-success-600">{completadas}</dd></div>
              <div className="flex justify-between border-b border-gray-100 pb-2"><dt className="text-gray-500">En progreso</dt><dd className="font-semibold text-warning-600">{enProgreso}</dd></div>
              <div className="flex justify-between"><dt className="text-gray-500">Tasa de avance</dt><dd className="font-semibold">{picking.length ? Math.round((completadas / picking.length) * 100) : 0}%</dd></div>
            </dl>
            {picking.filter(t => t.completada).slice(0, 3).map(t => (
              <p key={t.id} className="mt-3 text-xs text-gray-500">Última: {t.pedido_id} por {t.picker_nombre} · {timeAgo(t.completada)}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
