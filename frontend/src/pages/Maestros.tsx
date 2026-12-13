// ============================================================================
// MAESTROS - SKUs, canales, transportadoras y reglas de calidad
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from 'react-router-dom';
import {
  Settings, Package, ShoppingCart, Truck, Scale, Plus, Search, Pencil,
  Trash2, CheckCircle2, XCircle, ArrowRight, Database,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { NuevoSKUDemo, NuevoCanalDemo, NuevoTransportadoraDemo } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, Field, Modal, PageHeader, PermissionNotice, StatCard, Tabs,
  formatMoney, formatDate, timeAgo,
} from '../components/ModuleUI';

type ModalState =
  | { tipo: 'sku'; id?: string }
  | { tipo: 'canal'; id?: string }
  | { tipo: 'transportadora'; id?: string }
  | null;

const SKU_INICIAL: NuevoSKUDemo = { sku: '', nombre: '', clase_abc: 'A', peso_kg: 0.1, valor_unitario: 0, activo: true };
const CANAL_INICIAL: NuevoCanalDemo = { nombre: '', tipo: 'MARKETPLACE', activo: true };
const TRANSPORTADORA_INICIAL: NuevoTransportadoraDemo = { nombre: '', servicios: ['ESTANDAR_48H'], activo: true };

export function Maestros() {
  const { user } = useAuth();
  const {
    skus, canales, transportadoras, inventario, config,
    crearSKU, actualizarSKU, eliminarSKU,
    crearCanal, actualizarCanal, eliminarCanal,
    crearTransportadora, actualizarTransportadora, eliminarTransportadora,
    actualizarConfig,
  } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;

  const puedeSKU = hasPermission(rol, 'skus:read');
  const puedeCatalogo = hasPermission(rol, 'skus:manage');
  const puedeCanales = hasPermission(rol, 'canales:manage');
  const puedeTransportadoras = hasPermission(rol, 'transportadoras:manage');
  const puedeReglas = hasPermission(rol, 'reglas_calidad:manage');
  const esAdmin = hasPermission(rol, 'usuarios:manage');

  const vista = location.pathname.includes('/skus')
    ? 'skus'
    : location.pathname.includes('/canales')
      ? 'canales'
      : location.pathname.includes('/transportadoras')
        ? 'transportadoras'
        : location.pathname.includes('/reglas-calidad')
          ? 'reglas'
          : 'index';

  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState<ModalState>(null);
  const [skuForm, setSkuForm] = useState<NuevoSKUDemo>(SKU_INICIAL);
  const [canalForm, setCanalForm] = useState<NuevoCanalDemo>(CANAL_INICIAL);
  const [transForm, setTransForm] = useState<NuevoTransportadoraDemo>(TRANSPORTADORA_INICIAL);
  const [porEliminar, setPorEliminar] = useState<{ tipo: 'sku' | 'canal' | 'transportadora'; id: string; nombre: string } | null>(null);

  const skusFiltrados = useMemo(() => skus.filter(s => {
    const texto = `${s.sku} ${s.nombre}`.toLowerCase();
    return !busqueda || texto.includes(busqueda.toLowerCase());
  }), [skus, busqueda]);

  const abrirSKU = (id?: string) => {
    const objetivo = id ? skus.find(s => s.id === id) : undefined;
    setSkuForm(objetivo
      ? { sku: objetivo.sku, nombre: objetivo.nombre, clase_abc: objetivo.clase_abc, peso_kg: objetivo.peso_kg, valor_unitario: objetivo.valor_unitario, activo: objetivo.activo }
      : SKU_INICIAL);
    setModal({ tipo: 'sku', id });
  };

  const abrirCanal = (id?: string) => {
    const objetivo = id ? canales.find(c => c.id === id) : undefined;
    setCanalForm(objetivo ? { nombre: objetivo.nombre, tipo: objetivo.tipo, activo: objetivo.activo } : CANAL_INICIAL);
    setModal({ tipo: 'canal', id });
  };

  const abrirTrans = (id?: string) => {
    const objetivo = id ? transportadoras.find(t => t.id === id) : undefined;
    setTransForm(objetivo ? { nombre: objetivo.nombre, servicios: objetivo.servicios, activo: objetivo.activo } : TRANSPORTADORA_INICIAL);
    setModal({ tipo: 'transportadora', id });
  };

  const guardar = () => {
    if (!modal) return;
    let resultado;
    if (modal.tipo === 'sku') {
      resultado = modal.id ? actualizarSKU(modal.id, skuForm) : crearSKU(skuForm);
    } else if (modal.tipo === 'canal') {
      resultado = modal.id ? actualizarCanal(modal.id, canalForm) : crearCanal(canalForm);
    } else {
      resultado = modal.id ? actualizarTransportadora(modal.id, transForm) : crearTransportadora(transForm);
    }
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setModal(null);
  };

  const confirmarEliminar = () => {
    if (!porEliminar) return;
    const resultado = porEliminar.tipo === 'sku'
      ? eliminarSKU(porEliminar.id)
      : porEliminar.tipo === 'canal'
        ? eliminarCanal(porEliminar.id)
        : eliminarTransportadora(porEliminar.id);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    setPorEliminar(null);
  };

  const tabs = [
    { label: 'SKUs', href: '/maestros/skus' },
    { label: 'Canales', href: '/maestros/canales' },
    { label: 'Transportadoras', href: '/maestros/transportadoras' },
    { label: 'Reglas de calidad', href: '/maestros/reglas-calidad' },
    { label: 'Usuarios', href: '/maestros/usuarios' },
  ];

  if (vista === 'index') {
    const cards = [
      { href: '/maestros/skus', label: 'SKUs / Productos', description: 'Clase ABC, peso, valor y estado.', icon: <Package className="h-6 w-6" />, count: skus.length },
      { href: '/maestros/canales', label: 'Canales', description: 'Marketplaces y tienda propia.', icon: <ShoppingCart className="h-6 w-6" />, count: canales.length },
      { href: '/maestros/transportadoras', label: 'Transportadoras', description: 'Servicios y APIs de despacho.', icon: <Truck className="h-6 w-6" />, count: transportadoras.length },
      { href: '/maestros/reglas-calidad', label: 'Reglas de calidad', description: 'Validaciones automáticas de datos.', icon: <Scale className="h-6 w-6" />, count: Object.values(config.reglas_activas).filter(Boolean).length },
      { href: '/maestros/usuarios', label: 'Usuarios y RBAC', description: 'Roles, zonas y permisos.', icon: <Settings className="h-6 w-6" />, count: 0 },
    ];
    return (
      <div>
        <PageHeader title="Maestros" description="Datos base del WMS: productos, canales, transportadoras, reglas y usuarios." icon={<Database className="h-6 w-6" />} />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(c => (
            <Link key={c.href} to={c.href} className="card group flex items-start gap-4 p-5 transition-shadow hover:shadow-md">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-50 text-primary-600">{c.icon}</div>
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{c.label}</p>
                <p className="mt-0.5 text-sm text-gray-500">{c.description}</p>
                {c.count > 0 && <p className="mt-1 text-xs text-gray-400">{c.count} registro(s)</p>}
              </div>
              <ArrowRight className="h-5 w-5 text-gray-300 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={vista === 'skus' ? 'SKUs / Productos' : vista === 'canales' ? 'Canales' : vista === 'transportadoras' ? 'Transportadoras' : 'Reglas de calidad'}
        description="Maestros persistidos en la demo. Los cambios impactan pedidos, inventario y despacho."
        icon={<Settings className="h-6 w-6" />}
        actions={
          vista === 'skus' && puedeCatalogo ? (
            <button className="btn-primary" onClick={() => abrirSKU()}><Plus className="h-4 w-4" /> Nuevo SKU</button>
          ) : vista === 'canales' && puedeCanales ? (
            <button className="btn-primary" onClick={() => abrirCanal()}><Plus className="h-4 w-4" /> Nuevo canal</button>
          ) : vista === 'transportadoras' && puedeTransportadoras ? (
            <button className="btn-primary" onClick={() => abrirTrans()}><Plus className="h-4 w-4" /> Nueva transportadora</button>
          ) : undefined
        }
      />

      <Tabs active={location.pathname} items={tabs} />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="SKUs" value={skus.length} icon={<Package className="h-5 w-5" />} />
        <StatCard label="Canales" value={canales.length} tone="gray" icon={<ShoppingCart className="h-5 w-5" />} />
        <StatCard label="Transportadoras" value={transportadoras.length} tone="warning" icon={<Truck className="h-5 w-5" />} />
        <StatCard label="Registros inventario" value={inventario.length} tone="success" icon={<Database className="h-5 w-5" />} />
      </div>

      {vista === 'skus' && (
        <>
          {!puedeCatalogo && <div className="mb-4"><PermissionNotice message="Tu rol no puede modificar el maestro de SKUs." /></div>}
          <div className="card mb-4 p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input className="input pl-9" placeholder="Buscar SKU o nombre…" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
            </div>
          </div>
          <div className="card overflow-hidden">
            {skusFiltrados.length === 0 ? (
              <EmptyState title="Sin SKUs" description="Crea el primer producto del catálogo." icon={<Package className="h-6 w-6" />} />
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead><tr><th>SKU</th><th>Nombre</th><th>Clase</th><th>Peso</th><th>Valor unitario</th><th>Estado</th><th>Actualizado</th><th className="text-right">Acciones</th></tr></thead>
                  <tbody>
                    {skusFiltrados.map(s => (
                      <tr key={s.id}>
                        <td className="font-medium text-gray-900">{s.sku}</td>
                        <td>{s.nombre}</td>
                        <td><span className={clsx('badge', s.clase_abc === 'A' ? 'badge-success' : s.clase_abc === 'B' ? 'badge-warning' : 'badge-gray')}>{s.clase_abc}</span></td>
                        <td>{s.peso_kg} kg</td>
                        <td>{formatMoney(s.valor_unitario)}</td>
                        <td><span className={clsx('badge', s.activo ? 'badge-success' : 'badge-danger')}>{s.activo ? 'Activo' : 'Inactivo'}</span></td>
                        <td className="text-xs text-gray-500">{timeAgo(s.updated_at)}</td>
                        <td>
                          <div className="flex justify-end gap-1">
                            {puedeCatalogo && (
                              <>
                                <button className="btn-ghost p-2" title="Editar" onClick={() => abrirSKU(s.id)}><Pencil className="h-4 w-4" /></button>
                                <button className="btn-ghost p-2 text-danger-600" title="Eliminar" onClick={() => setPorEliminar({ tipo: 'sku', id: s.id, nombre: s.sku })}><Trash2 className="h-4 w-4" /></button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {vista === 'canales' && (
        <>
          {!puedeCanales && <div className="mb-4"><PermissionNotice message="Solo un administrador puede modificar canales." /></div>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {canales.map(c => (
              <div key={c.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600"><ShoppingCart className="h-5 w-5" /></div>
                    <div>
                      <p className="font-semibold text-gray-900">{c.nombre}</p>
                      <p className="text-xs text-gray-500">{c.tipo.replace('_', ' ')}</p>
                    </div>
                  </div>
                  <span className={clsx('badge', c.activo ? 'badge-success' : 'badge-gray')}>{c.activo ? 'Activo' : 'Inactivo'}</span>
                </div>
                <p className="mt-3 text-xs text-gray-500">Creado {formatDate(c.created_at)}</p>
                {puedeCanales && (
                  <div className="mt-3 flex gap-1">
                    <button className="btn-secondary btn-sm" onClick={() => abrirCanal(c.id)}><Pencil className="h-3.5 w-3.5" /> Editar</button>
                    <button className="btn-ghost btn-sm text-danger-600" onClick={() => setPorEliminar({ tipo: 'canal', id: c.id, nombre: c.nombre })}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {vista === 'transportadoras' && (
        <>
          {!puedeTransportadoras && <div className="mb-4"><PermissionNotice message="Solo coordinación outbound o administración puede modificar transportadoras." /></div>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {transportadoras.map(t => (
              <div key={t.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-600"><Truck className="h-5 w-5" /></div>
                    <div>
                      <p className="font-semibold text-gray-900">{t.nombre}</p>
                      <span className={clsx('badge', t.activo ? 'badge-success' : 'badge-gray')}>{t.activo ? 'Activa' : 'Inactiva'}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.servicios.map(s => <span key={s} className="badge badge-gray">{s}</span>)}
                </div>
                {puedeTransportadoras && (
                  <div className="mt-3 flex gap-1">
                    <button className="btn-secondary btn-sm" onClick={() => abrirTrans(t.id)}><Pencil className="h-3.5 w-3.5" /> Editar</button>
                    <button className="btn-ghost btn-sm text-danger-600" onClick={() => setPorEliminar({ tipo: 'transportadora', id: t.id, nombre: t.nombre })}><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {vista === 'reglas' && (
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <div className="card overflow-hidden">
            <div className="card-header">
              <h2 className="flex items-center gap-2 font-semibold text-gray-900"><Scale className="h-5 w-5 text-primary-600" /> Validaciones automáticas</h2>
              <p className="text-xs text-gray-500">Se ejecutan al importar datos y al crear pedidos.</p>
            </div>
            <div className="divide-y divide-gray-100">
              {Object.entries(config.reglas_activas).map(([regla, activa]) => (
                <div key={regla} className="flex items-center justify-between px-5 py-4">
                  <div>
                    <p className="font-medium text-gray-900">{regla.replace(/_/g, ' ')}</p>
                    <p className="text-xs text-gray-500">Validación de integridad de datos maestros.</p>
                  </div>
                  <button
                    className={clsx('badge', activa ? 'badge-success' : 'badge-gray', puedeReglas && 'cursor-pointer')}
                    onClick={() => {
                      if (!puedeReglas) return;
                      actualizarConfig({ reglas_activas: { ...config.reglas_activas, [regla]: !activa } });
                      toast.success(`Regla ${regla} ${activa ? 'desactivada' : 'activada'}.`);
                    }}
                    disabled={!puedeReglas}
                  >
                    {activa ? <><CheckCircle2 className="mr-1 h-3 w-3" /> Activa</> : <><XCircle className="mr-1 h-3 w-3" /> Inactiva</>}
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="mb-2 font-semibold text-gray-900">Resumen</h2>
            <p className="text-sm text-gray-500">
              {Object.values(config.reglas_activas).filter(Boolean).length} de {Object.keys(config.reglas_activas).length} reglas activas.
              {!puedeReglas && ' Tu rol puede consultarlas, pero no modificarlas.'}
            </p>
            {!esAdmin && <div className="mt-3"><PermissionNotice message="Inicia sesión como admin.wms@empresa.com para administrar todas las reglas." /></div>}
          </div>
        </div>
      )}

      <Modal
        open={!!modal}
        title={modal?.id ? 'Editar registro' : 'Nuevo registro'}
        onClose={() => setModal(null)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModal(null)}>Cancelar</button>
            <button className="btn-primary" onClick={guardar}>Guardar</button>
          </>
        }
      >
        {modal?.tipo === 'sku' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="SKU" required><input className="input" value={skuForm.sku} onChange={e => setSkuForm({ ...skuForm, sku: e.target.value })} /></Field>
              <Field label="Nombre" required><input className="input" value={skuForm.nombre} onChange={e => setSkuForm({ ...skuForm, nombre: e.target.value })} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Clase ABC">
                <select className="input" value={skuForm.clase_abc} onChange={e => setSkuForm({ ...skuForm, clase_abc: e.target.value as 'A' | 'B' | 'C' })}>
                  <option value="A">A</option><option value="B">B</option><option value="C">C</option>
                </select>
              </Field>
              <Field label="Peso (kg)"><input className="input" type="number" step="0.01" value={skuForm.peso_kg} onChange={e => setSkuForm({ ...skuForm, peso_kg: Number(e.target.value) })} /></Field>
              <Field label="Valor unitario"><input className="input" type="number" value={skuForm.valor_unitario} onChange={e => setSkuForm({ ...skuForm, valor_unitario: Number(e.target.value) })} /></Field>
            </div>
            <Field label="Estado">
              <select className="input" value={skuForm.activo ? 'ACTIVO' : 'INACTIVO'} onChange={e => setSkuForm({ ...skuForm, activo: e.target.value === 'ACTIVO' })}>
                <option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option>
              </select>
            </Field>
          </div>
        )}
        {modal?.tipo === 'canal' && (
          <div className="space-y-4">
            <Field label="Nombre" required><input className="input" value={canalForm.nombre} onChange={e => setCanalForm({ ...canalForm, nombre: e.target.value })} /></Field>
            <Field label="Tipo">
              <select className="input" value={canalForm.tipo} onChange={e => setCanalForm({ ...canalForm, tipo: e.target.value as NuevoCanalDemo['tipo'] })}>
                <option value="MARKETPLACE">Marketplace</option>
                <option value="TIENDA_PROPIA">Tienda propia</option>
                <option value="OMS">OMS</option>
                <option value="ERP">ERP</option>
              </select>
            </Field>
            <Field label="Estado">
              <select className="input" value={canalForm.activo ? 'ACTIVO' : 'INACTIVO'} onChange={e => setCanalForm({ ...canalForm, activo: e.target.value === 'ACTIVO' })}>
                <option value="ACTIVO">Activo</option><option value="INACTIVO">Inactivo</option>
              </select>
            </Field>
          </div>
        )}
        {modal?.tipo === 'transportadora' && (
          <div className="space-y-4">
            <Field label="Nombre" required><input className="input" value={transForm.nombre} onChange={e => setTransForm({ ...transForm, nombre: e.target.value })} /></Field>
            <Field label="Servicios" hint="Sepáralos con coma.">
              <input
                className="input"
                value={transForm.servicios.join(', ')}
                onChange={e => setTransForm({ ...transForm, servicios: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
              />
            </Field>
            <Field label="Estado">
              <select className="input" value={transForm.activo ? 'ACTIVO' : 'INACTIVO'} onChange={e => setTransForm({ ...transForm, activo: e.target.value === 'ACTIVO' })}>
                <option value="ACTIVO">Activa</option><option value="INACTIVO">Inactiva</option>
              </select>
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={!!porEliminar}
        title="Eliminar registro"
        onClose={() => setPorEliminar(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPorEliminar(null)}>Cancelar</button>
            <button className="btn-danger" onClick={confirmarEliminar}>Eliminar</button>
          </>
        }
      >
        <p className="text-sm text-gray-600">¿Eliminar <strong>{porEliminar?.nombre}</strong>? Esta acción no se puede deshacer.</p>
      </Modal>
    </div>
  );
}
