// ============================================================================
// CONFIGURACIÓN - Parámetros, integraciones, notificaciones y auditoría
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Settings, Globe, Bell, FileText, Save, Link as LinkIcon, ShieldCheck,
  CheckCircle2, Info, Activity,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { ConfigDemo } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import {
  Field, PageHeader, PermissionNotice, StatCard, Tabs, formatDate,
} from '../components/ModuleUI';

const TIPO_EVENTO: Record<string, string> = {
  SUCCESS: 'badge-success',
  WARNING: 'badge-warning',
  DANGER: 'badge-danger',
  INFO: 'badge-primary',
};

export function Configuracion() {
  const { user } = useAuth();
  const { config, canales, transportadoras, eventos, actualizarConfig } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const esAdmin = rol === 'ADMIN_WMS' || rol === 'ADMIN_SISTEMA';

  const vista = location.pathname.includes('integraciones')
    ? 'integraciones'
    : location.pathname.includes('notificaciones')
      ? 'notificaciones'
      : location.pathname.includes('auditoria')
        ? 'auditoria'
        : 'general';

  const [form, setForm] = useState<ConfigDemo>(config);

  const eventosOrdenados = useMemo(
    () => [...eventos].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    [eventos],
  );

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!esAdmin) {
      toast.error('Solo administración puede guardar la configuración.');
      return;
    }
    actualizarConfig(form);
    toast.success('Configuración guardada.');
  };

  const toggle = (clave: keyof Pick<ConfigDemo, 'autoOlas' | 'notificacionesEmail' | 'modoMantenimiento'>) => {
    const siguiente = { ...form, [clave]: !form[clave] } as ConfigDemo;
    setForm(siguiente);
    if (esAdmin) actualizarConfig({ [clave]: siguiente[clave] });
  };

  return (
    <div>
      <PageHeader
        title={vista === 'integraciones' ? 'Integraciones' : vista === 'notificaciones' ? 'Notificaciones' : vista === 'auditoria' ? 'Auditoría' : 'Configuración general'}
        description="Parámetros del WMS, integraciones externas y trazabilidad de cambios sobre la demo."
        icon={<Settings className="h-6 w-6" />}
        actions={vista === 'general' && (
          <button className="btn-primary" onClick={guardar} disabled={!esAdmin}><Save className="h-4 w-4" /> Guardar cambios</button>
        )}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'General', href: '/configuracion/general' },
          { label: 'Integraciones', href: '/configuracion/integraciones' },
          { label: 'Notificaciones', href: '/configuracion/notificaciones' },
          { label: 'Auditoría', href: '/configuracion/auditoria' },
        ]}
      />

      {!esAdmin && (
        <div className="mb-5"><PermissionNotice message="Esta sección es de solo lectura. Inicia sesión como admin.wms@empresa.com o admin.sistema@empresa.com para modificar la configuración." /></div>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Eventos registrados" value={eventos.length} icon={<Activity className="h-5 w-5" />} />
        <StatCard label="Canales conectados" value={canales.filter(c => c.activo).length} tone="success" icon={<Globe className="h-5 w-5" />} />
        <StatCard label="Transportadoras" value={transportadoras.filter(t => t.activo).length} tone="warning" icon={<LinkIcon className="h-5 w-5" />} />
        <StatCard label="Reglas activas" value={Object.values(config.reglas_activas).filter(Boolean).length} tone="gray" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      {vista === 'general' && (
        <form onSubmit={guardar} className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="card p-6">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><Settings className="h-5 w-5 text-primary-600" /> Parámetros operativos</h2>
            <div className="space-y-4">
              <Field label="Nombre de la empresa">
                <input className="input" value={form.empresa} onChange={e => setForm({ ...form, empresa: e.target.value })} disabled={!esAdmin} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Umbral SLA (horas)" hint="Pedidos por debajo de este umbral se marcan en riesgo.">
                  <input className="input" type="number" min={1} value={form.umbralSlaHoras} onChange={e => setForm({ ...form, umbralSlaHoras: Number(e.target.value) })} disabled={!esAdmin} />
                </Field>
                <Field label="Umbral de utilización (%)" hint="Alerta cuando un recurso supera este porcentaje.">
                  <input className="input" type="number" min={1} max={100} value={form.umbralUtilizacion} onChange={e => setForm({ ...form, umbralUtilizacion: Number(e.target.value) })} disabled={!esAdmin} />
                </Field>
              </div>
              <div className="space-y-2">
                {([
                  ['autoOlas', 'Liberación automática de olas', 'Genera olas cuando hay pedidos pendientes y recursos disponibles.'],
                  ['notificacionesEmail', 'Notificaciones por email', 'Envía alertas de SLA, manifiestos y devoluciones.'],
                  ['modoMantenimiento', 'Modo mantenimiento', 'Bloquea nuevas operaciones de escritura en la demo.'],
                ] as const).map(([clave, titulo, descripcion]) => (
                  <button
                    key={clave}
                    type="button"
                    onClick={() => toggle(clave)}
                    disabled={!esAdmin}
                    className="flex w-full items-center justify-between rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50 disabled:opacity-70"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">{titulo}</p>
                      <p className="text-xs text-gray-500">{descripcion}</p>
                    </div>
                    <span className={clsx('relative h-6 w-11 rounded-full transition-colors', form[clave] ? 'bg-primary-600' : 'bg-gray-300')}>
                      <span className={clsx('absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform', form[clave] ? 'translate-x-5' : 'translate-x-0.5')} />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="mb-3 font-semibold text-gray-900">Reglas de negocio activas</h2>
              <ul className="space-y-2 text-sm">
                {Object.entries(form.reglas_activas).map(([regla, activa]) => (
                  <li key={regla} className="flex items-center justify-between">
                    <span className="text-gray-600">{regla.replace(/_/g, ' ')}</span>
                    <span className={clsx('badge', activa ? 'badge-success' : 'badge-gray')}>{activa ? 'Activa' : 'Inactiva'}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-5 text-sm text-gray-500">
              <Info className="mb-2 h-5 w-5 text-gray-400" />
              La configuración se guarda en <code>localStorage</code> y se mantiene entre sesiones y roles.
            </div>
          </div>
        </form>
      )}

      {vista === 'integraciones' && (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card overflow-hidden">
            <div className="card-header"><h2 className="flex items-center gap-2 font-semibold text-gray-900"><Globe className="h-5 w-5 text-primary-600" /> Canales</h2></div>
            <div className="divide-y divide-gray-100">
              {canales.map(c => (
                <div key={c.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{c.nombre}</p>
                    <p className="text-xs text-gray-500">{c.tipo} · API REST / webhook</p>
                  </div>
                  <span className={clsx('badge', c.activo ? 'badge-success' : 'badge-gray')}>{c.activo ? 'Conectado' : 'Inactivo'}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="card-header"><h2 className="flex items-center gap-2 font-semibold text-gray-900"><LinkIcon className="h-5 w-5 text-primary-600" /> Transportadoras</h2></div>
            <div className="divide-y divide-gray-100">
              {transportadoras.map(t => (
                <div key={t.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{t.nombre}</p>
                    <p className="text-xs text-gray-500">{t.servicios.join(' · ')}</p>
                  </div>
                  <span className={clsx('badge', t.activo ? 'badge-success' : 'badge-gray')}>{t.activo ? 'Conectada' : 'Inactiva'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {vista === 'notificaciones' && (
        <div className="card p-6">
          <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><Bell className="h-5 w-5 text-primary-600" /> Preferencias de notificación</h2>
          <div className="space-y-3">
            {[
              ['notificacionesEmail', 'Correo electrónico', 'Alertas de pedidos en riesgo SLA y manifiestos generados.'],
              ['autoOlas', 'Avisos de liberación automática', 'Notifica cuando se crea una ola automáticamente.'],
            ].map(([clave, titulo, descripcion]) => {
              const activo = Boolean(form[clave as 'notificacionesEmail' | 'autoOlas']);
              return (
                <div key={clave} className="flex items-center justify-between rounded-lg border border-gray-200 p-4">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{titulo}</p>
                    <p className="text-xs text-gray-500">{descripcion}</p>
                  </div>
                  <span className={clsx('badge', activo ? 'badge-success' : 'badge-gray')}>
                    {activo ? <><CheckCircle2 className="mr-1 h-3 w-3" /> Activo</> : 'Inactivo'}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-gray-500">Las notificaciones son simuladas en la demo; no se envían correos reales.</p>
        </div>
      )}

      {vista === 'auditoria' && (
        <div className="card overflow-hidden">
          <div className="card-header">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900"><FileText className="h-5 w-5 text-primary-600" /> Bitácora de eventos</h2>
            <p className="text-xs text-gray-500">{eventosOrdenados.length} eventos de todos los roles.</p>
          </div>
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Fecha</th><th>Tipo</th><th>Evento</th><th>Detalle</th><th>Usuario</th><th>Rol</th></tr></thead>
              <tbody>
                {eventosOrdenados.map(e => (
                  <tr key={e.id}>
                    <td className="text-xs text-gray-500">{formatDate(e.fecha)}</td>
                    <td><span className={clsx('badge', TIPO_EVENTO[e.tipo] ?? 'badge-gray')}>{e.tipo}</span></td>
                    <td className="font-medium text-gray-900">{e.accion}</td>
                    <td className="text-sm text-gray-600">{e.detalle}</td>
                    <td className="text-sm text-gray-600">{e.usuario}</td>
                    <td className="text-xs text-gray-500">{e.rol}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
