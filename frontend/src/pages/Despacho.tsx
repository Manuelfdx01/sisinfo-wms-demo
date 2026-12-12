// ============================================================================
// DESPACHO - Manifiestos, pedidos listos y transportadoras
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Truck, FileText, Package, CheckCircle2, Clock, MapPin, Plus,
  ChevronDown, ChevronUp, Building2, AlertTriangle,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, PageHeader, PermissionNotice, StatCard, Tabs, formatDate, timeAgo,
} from '../components/ModuleUI';

const cliente = (p: { metadata_json: Record<string, unknown>; id_cliente: string }) =>
  String(p.metadata_json.cliente ?? p.id_cliente);

export function Despacho() {
  const { user } = useAuth();
  const { manifiestos, pedidos, transportadoras, crearManifiesto } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeDespachar = hasPermission(rol, 'despacho:manage') || hasPermission(rol, 'manifiestos:manage');

  const vista = location.pathname.includes('listos')
    ? 'listos'
    : location.pathname.includes('transportadoras')
      ? 'transportadoras'
      : 'manifiestos';

  const listos = useMemo(() => pedidos.filter(p => p.estado === 'LISTO_DESPACHO'), [pedidos]);
  const despachados = pedidos.filter(p => p.estado === 'DESPACHADO').length;
  const [transportadora, setTransportadora] = useState(
    transportadoras.find(t => t.activo)?.nombre ?? 'Servientrega',
  );
  const [expandido, setExpandido] = useState<string | null>(null);

  const generar = () => {
    const resultado = crearManifiesto(transportadora);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
  };

  const activas = transportadoras.filter(t => t.activo).length;

  return (
    <div>
      <PageHeader
        title={vista === 'listos' ? 'Pedidos listos para despacho' : vista === 'transportadoras' ? 'Transportadoras' : 'Manifiestos de despacho'}
        description="Consolida pedidos empacados en manifiestos y entrega a la transportadora. Cada despacho cierra el ciclo del pedido."
        icon={<Truck className="h-6 w-6" />}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Manifiestos', href: '/despacho/manifiestos' },
          { label: 'Pedidos listos', href: '/despacho/listos' },
          { label: 'Transportadoras', href: '/despacho/transportadoras' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Listos para despacho" value={listos.length} tone="warning" icon={<Package className="h-5 w-5" />} />
        <StatCard label="Manifiestos" value={manifiestos.length} icon={<FileText className="h-5 w-5" />} />
        <StatCard label="Pedidos despachados" value={despachados} tone="success" icon={<CheckCircle2 className="h-5 w-5" />} />
        <StatCard label="Transportadoras activas" value={activas} tone="gray" icon={<Building2 className="h-5 w-5" />} />
      </div>

      {!puedeDespachar && (
        <div className="mb-5"><PermissionNotice message="Tu rol puede ver el despacho. Solo coordinación outbound o administración puede generar manifiestos." /></div>
      )}

      {vista === 'manifiestos' && (
        <div className="space-y-4">
          <div className="card p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex-1">
                <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Plus className="h-5 w-5 text-primary-600" /> Generar manifiesto</h2>
                <p className="mt-0.5 text-sm text-gray-500">
                  Se incluirán los {listos.length} pedido(s) en estado <span className="font-medium">LISTO_DESPACHO</span>.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <select className="input sm:w-52" value={transportadora} onChange={e => setTransportadora(e.target.value)}>
                  {transportadoras.filter(t => t.activo).map(t => <option key={t.id} value={t.nombre}>{t.nombre}</option>)}
                </select>
                <button className="btn-primary" onClick={generar} disabled={!puedeDespachar || listos.length === 0}>
                  <Truck className="h-4 w-4" /> Despachar
                </button>
              </div>
            </div>
            {listos.length === 0 && (
              <p className="mt-3 flex items-center gap-2 text-xs text-warning-700">
                <AlertTriangle className="h-3.5 w-3.5" /> No hay pedidos listos. Completa empaques en el módulo de Packing.
              </p>
            )}
          </div>

          {manifiestos.length === 0 ? (
            <div className="card"><EmptyState title="Sin manifiestos" description="Genera el primero cuando tengas pedidos empacados." icon={<FileText className="h-6 w-6" />} /></div>
          ) : (
            manifiestos.map(m => {
              const abierto = expandido === m.id;
              const items = pedidos.filter(p => m.pedido_ids.includes(p.id_pedido));
              return (
                <div key={m.id} className="card overflow-hidden">
                  <button className="flex w-full flex-col gap-3 p-5 text-left sm:flex-row sm:items-center sm:justify-between" onClick={() => setExpandido(abierto ? null : m.id)}>
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600"><Truck className="h-5 w-5" /></div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-gray-900">{m.id}</span>
                          <span className={clsx('badge', m.estado === 'DESPACHADO' ? 'badge-success' : 'badge-warning')}>{m.estado}</span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">{m.transportadora} · {m.pedido_ids.length} pedido(s) · {m.creador} · {timeAgo(m.creado)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span>{formatDate(m.creado)}</span>
                      {abierto ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                    </div>
                  </button>
                  {abierto && (
                    <div className="border-t border-gray-100">
                      {items.length === 0 ? (
                        <p className="p-5 text-sm text-gray-500">No se encontraron pedidos para este manifiesto.</p>
                      ) : (
                        <div className="table-container">
                          <table className="table">
                            <thead><tr><th>Pedido</th><th>Cliente</th><th>SKU</th><th>Unidades</th><th>Estado</th></tr></thead>
                            <tbody>
                              {items.map(p => (
                                <tr key={p.id_pedido}>
                                  <td className="font-medium text-gray-900">{p.id_pedido}</td>
                                  <td>{cliente(p)}</td>
                                  <td>{String(p.metadata_json.sku ?? '—')}</td>
                                  <td>{p.total_unidades}</td>
                                  <td><span className="badge badge-success">{p.estado}</span></td>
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

      {vista === 'listos' && (
        <div className="card overflow-hidden">
          {listos.length === 0 ? (
            <EmptyState title="No hay pedidos listos para despacho" description="Cuando packing complete los pedidos aparecerán aquí automáticamente." icon={<Package className="h-6 w-6" />} />
          ) : (
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Pedido</th><th>Cliente</th><th>SKU</th><th>Unidades</th><th>Valor</th><th>Promesa</th><th>Estado</th></tr></thead>
                <tbody>
                  {listos.map(p => (
                    <tr key={p.id_pedido}>
                      <td className="font-medium text-gray-900">{p.id_pedido}</td>
                      <td>{cliente(p)}</td>
                      <td>{String(p.metadata_json.sku ?? '—')}</td>
                      <td>{p.total_unidades}</td>
                      <td>${p.valor_total.toLocaleString('es-CO')}</td>
                      <td className="text-xs text-gray-500">{formatDate(p.fecha_promesa)}</td>
                      <td><span className="badge badge-warning">Listo despacho</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {vista === 'transportadoras' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {transportadoras.map(t => (
            <div key={t.id} className="card p-5">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Building2 className="h-5 w-5 text-primary-600" /> {t.nombre}</h2>
                <span className={clsx('badge', t.activo ? 'badge-success' : 'badge-gray')}>{t.activo ? 'Activa' : 'Inactiva'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.servicios.map(s => <span key={s} className="badge badge-gray">{s}</span>)}
              </div>
              <p className="mt-3 flex items-center gap-1 text-xs text-gray-500"><MapPin className="h-3.5 w-3.5" /> {manifiestos.filter(m => m.transportadora === t.nombre).length} manifiesto(s)</p>
            </div>
          ))}
          <div className="card flex flex-col justify-center p-5 text-sm text-gray-500">
            <Clock className="mb-2 h-5 w-5 text-gray-400" />
            La configuración de APIs y servicios se administra desde Maestros → Transportadoras.
          </div>
        </div>
      )}
    </div>
  );
}
