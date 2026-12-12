// ============================================================================
// DEVOLUCIONES - RMA, triaje, reingreso y KPIs
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  RotateCcw, Plus, Search, Scale, Warehouse, BarChart3, Trash2,
  CheckCircle2, AlertTriangle, Recycle, XCircle, ClipboardList,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { DevolucionEstadoDemo, NuevaDevolucionDemo } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, Field, Modal, PageHeader, PermissionNotice, StatCard, Tabs,
  formatDate, timeAgo,
} from '../components/ModuleUI';

const ESTADO_COLOR: Record<DevolucionEstadoDemo, string> = {
  RECIBIDO: 'badge-primary',
  EN_INSPECCION: 'badge-warning',
  REINGRESADO: 'badge-success',
  REPROCESO: 'badge-gray',
  MERMA: 'badge-danger',
  DONACION: 'badge-gray',
};

const FORM_INICIAL: NuevaDevolucionDemo = {
  pedido_id: '',
  cliente: '',
  sku: 'SKU-1001',
  descripcion: '',
  cantidad: 1,
  motivo: 'Producto defectuoso',
};

export function Devoluciones() {
  const { user } = useAuth();
  const { devoluciones, pedidos, skus, crearDevolucion, triarDevolucion, eliminarDevolucion } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeGestionar = hasPermission(rol, 'devoluciones:manage');

  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [modalCrear, setModalCrear] = useState(false);
  const [form, setForm] = useState<NuevaDevolucionDemo>(FORM_INICIAL);
  const [triaje, setTriaje] = useState<{ id: string; decision: DevolucionEstadoDemo; reingresar: boolean } | null>(null);
  const [porEliminar, setPorEliminar] = useState<string | null>(null);

  const vista = location.pathname.includes('triaje')
    ? 'triaje'
    : location.pathname.includes('reingreso')
      ? 'reingreso'
      : location.pathname.includes('kpis')
        ? 'kpis'
        : 'rma';

  const base = vista === 'triaje'
    ? devoluciones.filter(d => d.estado === 'RECIBIDO' || d.estado === 'EN_INSPECCION')
    : vista === 'reingreso'
      ? devoluciones.filter(d => d.estado === 'REINGRESADO')
      : devoluciones;

  const filtradas = useMemo(() => base.filter(d => {
    const texto = `${d.id} ${d.pedido_id} ${d.cliente} ${d.sku} ${d.descripcion} ${d.motivo}`.toLowerCase();
    return (!busqueda || texto.includes(busqueda.toLowerCase())) && (!estado || d.estado === estado);
  }), [base, busqueda, estado]);

  const pendientes = devoluciones.filter(d => d.estado === 'RECIBIDO' || d.estado === 'EN_INSPECCION').length;
  const reingresadas = devoluciones.filter(d => d.estado === 'REINGRESADO').length;
  const mermas = devoluciones.filter(d => d.estado === 'MERMA').length;
  const unidadesReingresadas = devoluciones.reduce((a, d) => a + d.reingresada, 0);

  const abrirCrear = () => {
    const pedido = pedidos.find(p => ['DEVUELTO', 'ENTREGADO', 'DESPACHADO'].includes(p.estado)) ?? pedidos[0];
    setForm({
      ...FORM_INICIAL,
      pedido_id: pedido?.id_pedido ?? 'PED-2026-0001',
      cliente: pedido ? String(pedido.metadata_json.cliente ?? pedido.id_cliente) : '',
      sku: String(pedido?.metadata_json.sku ?? skus[0]?.sku ?? 'SKU-1001'),
      descripcion: String(pedido?.metadata_json.descripcion ?? skus[0]?.nombre ?? ''),
    });
    setModalCrear(true);
  };

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = crearDevolucion(form);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setModalCrear(false);
  };

  const aplicarTriaje = () => {
    if (!triaje) return;
    const resultado = triarDevolucion(
      triaje.id,
      triaje.decision === 'REINGRESADO' ? 'REINGRESADO' : triaje.decision as Exclude<DevolucionEstadoDemo, 'RECIBIDO' | 'EN_INSPECCION'>,
      triaje.reingresar,
    );
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setTriaje(null);
  };

  const confirmarEliminar = () => {
    if (!porEliminar) return;
    const resultado = eliminarDevolucion(porEliminar);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    setPorEliminar(null);
  };

  const registro = devoluciones.find(d => d.id === porEliminar);

  return (
    <div>
      <PageHeader
        title={vista === 'triaje' ? 'Pendientes de triaje' : vista === 'reingreso' ? 'Reingreso a stock' : vista === 'kpis' ? 'KPIs de devoluciones' : 'Gestión RMA'}
        description="Recepción, inspección y decisión sobre devoluciones. El reingreso actualiza inventario y genera movimiento trazable."
        icon={<RotateCcw className="h-6 w-6" />}
        actions={puedeGestionar && vista === 'rma' && (
          <button className="btn-primary" onClick={abrirCrear}><Plus className="h-4 w-4" /> Registrar devolución</button>
        )}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Gestión RMA', href: '/devoluciones' },
          { label: 'Pendientes triaje', href: '/devoluciones/triaje' },
          { label: 'Reingreso', href: '/devoluciones/reingreso' },
          { label: 'KPIs', href: '/devoluciones/kpis' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="RMA totales" value={devoluciones.length} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Pendientes triaje" value={pendientes} tone="warning" icon={<Scale className="h-5 w-5" />} />
        <StatCard label="Reingresadas" value={reingresadas} tone="success" icon={<Recycle className="h-5 w-5" />} />
        <StatCard label="Mermas" value={mermas} tone="danger" icon={<AlertTriangle className="h-5 w-5" />} />
      </div>

      {!puedeGestionar && (
        <div className="mb-5"><PermissionNotice message="Tu rol puede consultar devoluciones. Solo coordinación de devoluciones o administración puede registrarlas y triarlas." /></div>
      )}

      {(vista === 'rma' || vista === 'triaje' || vista === 'reingreso') && (
        <>
          {vista === 'rma' && (
            <div className="card mb-4 p-4">
              <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input className="input pl-9" placeholder="Buscar RMA, pedido, cliente o SKU…" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
                </div>
                <select className="input" value={estado} onChange={e => setEstado(e.target.value)}>
                  <option value="">Todos los estados</option>
                  {Object.keys(ESTADO_COLOR).map(e => <option key={e} value={e}>{e}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="card overflow-hidden">
            {filtradas.length === 0 ? (
              <EmptyState
                title={vista === 'triaje' ? 'Sin devoluciones pendientes de triaje' : vista === 'reingreso' ? 'Sin reingresos registrados' : 'Sin devoluciones'}
                description="Las devoluciones registradas aparecerán en esta vista."
                icon={<RotateCcw className="h-6 w-6" />}
              />
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr><th>RMA</th><th>Pedido</th><th>Cliente</th><th>Producto</th><th>Cant.</th><th>Motivo</th><th>Estado</th><th>Inspector</th><th>Fecha</th><th className="text-right">Acciones</th></tr>
                  </thead>
                  <tbody>
                    {filtradas.map(d => (
                      <tr key={d.id}>
                        <td className="font-medium text-gray-900">{d.id}</td>
                        <td>{d.pedido_id}</td>
                        <td>{d.cliente}</td>
                        <td>
                          <p className="text-sm text-gray-900">{d.descripcion}</p>
                          <p className="text-xs text-gray-500">{d.sku}</p>
                        </td>
                        <td>{d.cantidad}</td>
                        <td className="text-sm text-gray-600">{d.motivo}</td>
                        <td><span className={clsx('badge', ESTADO_COLOR[d.estado])}>{d.estado.replace('_', ' ')}</span></td>
                        <td className="text-sm text-gray-600">{d.inspector ?? '—'}</td>
                        <td className="text-xs text-gray-500">{timeAgo(d.fecha)}</td>
                        <td>
                          <div className="flex justify-end gap-1">
                            {puedeGestionar && d.estado !== 'REINGRESADO' && (
                              <button
                                className="btn-secondary btn-sm"
                                onClick={() => setTriaje({ id: d.id, decision: 'REINGRESADO', reingresar: true })}
                              >
                                <Scale className="h-3.5 w-3.5" /> Triar
                              </button>
                            )}
                            {puedeGestionar && (
                              <button className="btn-ghost p-2 text-danger-600" title="Eliminar" onClick={() => setPorEliminar(d.id)}>
                                <Trash2 className="h-4 w-4" />
                              </button>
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

      {vista === 'kpis' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <div className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-900"><BarChart3 className="h-5 w-5 text-primary-600" /> Distribución por decisión</h2>
            <div className="space-y-3">
              {(Object.keys(ESTADO_COLOR) as DevolucionEstadoDemo[]).map(e => {
                const total = devoluciones.filter(d => d.estado === e).length;
                const pct = devoluciones.length ? Math.round((total / devoluciones.length) * 100) : 0;
                return (
                  <div key={e}>
                    <div className="mb-1 flex justify-between text-sm"><span className="text-gray-600">{e.replace('_', ' ')}</span><span className="text-gray-500">{total} ({pct}%)</span></div>
                    <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-primary-500" style={{ width: `${pct}%` }} /></div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><Recycle className="h-5 w-5 text-success-600" /> Recuperación</h2>
              <p className="text-3xl font-bold text-gray-900">{devoluciones.length ? Math.round((reingresadas / devoluciones.length) * 100) : 0}%</p>
              <p className="text-sm text-gray-500">de las devoluciones volvieron a stock vendible.</p>
              <p className="mt-2 text-sm text-gray-500">{unidadesReingresadas} unidades reingresadas.</p>
            </div>
            <div className="card p-5">
              <h2 className="mb-2 flex items-center gap-2 font-semibold text-gray-900"><Warehouse className="h-5 w-5 text-primary-600" /> Tiempo de proceso</h2>
              <p className="text-sm text-gray-500">Las devoluciones se trian en la misma jornada para liberar inventario y evitar mermas.</p>
              {devoluciones.slice(0, 3).map(d => (
                <p key={d.id} className="mt-2 text-xs text-gray-500">{d.id} · {d.estado} · {formatDate(d.fecha)}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      <Modal
        open={modalCrear}
        title="Registrar devolución"
        description="Se crea la RMA en estado RECIBIDO para iniciar el triaje."
        onClose={() => setModalCrear(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModalCrear(false)}>Cancelar</button>
            <button className="btn-primary" onClick={guardar}>Registrar</button>
          </>
        }
      >
        <form onSubmit={guardar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Pedido" required>
              <input className="input" value={form.pedido_id} onChange={e => setForm({ ...form, pedido_id: e.target.value })} />
            </Field>
            <Field label="Cliente" required>
              <input className="input" value={form.cliente} onChange={e => setForm({ ...form, cliente: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="SKU" required>
              <select
                className="input"
                value={form.sku}
                onChange={e => {
                  const sku = skus.find(s => s.sku === e.target.value);
                  setForm({ ...form, sku: e.target.value, descripcion: sku?.nombre ?? form.descripcion });
                }}
              >
                {skus.map(s => <option key={s.id} value={s.sku}>{s.sku}</option>)}
              </select>
            </Field>
            <Field label="Cantidad" required>
              <input className="input" type="number" min={1} value={form.cantidad} onChange={e => setForm({ ...form, cantidad: Number(e.target.value) })} />
            </Field>
            <Field label="Descripción">
              <input className="input" value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
            </Field>
          </div>
          <Field label="Motivo">
            <select className="input" value={form.motivo} onChange={e => setForm({ ...form, motivo: e.target.value })}>
              {['Producto defectuoso', 'No era lo esperado', 'Empaque dañado', 'Producto incompleto', 'Falla de fábrica', 'Otro'].map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
        </form>
      </Modal>

      <Modal
        open={!!triaje}
        title="Triaje de devolución"
        description="Decide el destino del producto y si reingresa al inventario disponible."
        onClose={() => setTriaje(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setTriaje(null)}>Cancelar</button>
            <button className="btn-primary" onClick={aplicarTriaje}>Aplicar decisión</button>
          </>
        }
      >
        {triaje && (
          <div className="space-y-4">
            <Field label="Decisión">
              <select
                className="input"
                value={triaje.decision}
                onChange={e => setTriaje({ ...triaje, decision: e.target.value as DevolucionEstadoDemo })}
              >
                <option value="REINGRESADO">Reingresar a vendible</option>
                <option value="REPROCESO">Enviar a reproceso</option>
                <option value="MERMA">Declarar merma</option>
                <option value="DONACION">Donación</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-primary-600"
                checked={triaje.reingresar}
                onChange={e => setTriaje({ ...triaje, reingresar: e.target.checked })}
              />
              Sumar unidades al inventario disponible
            </label>
            {triaje.reingresar && (
              <p className="rounded-lg bg-success-50 p-3 text-xs text-success-700">
                <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" /> Se creará un movimiento de tipo REINGRESO y se actualizará el stock del SKU.
              </p>
            )}
            {!triaje.reingresar && (
              <p className="rounded-lg bg-danger-50 p-3 text-xs text-danger-700">
                <XCircle className="mr-1 inline h-3.5 w-3.5" /> El producto no volverá al inventario vendible.
              </p>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!porEliminar}
        title="Eliminar devolución"
        onClose={() => setPorEliminar(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPorEliminar(null)}>Cancelar</button>
            <button className="btn-danger" onClick={confirmarEliminar}>Eliminar</button>
          </>
        }
      >
        <p className="text-sm text-gray-600">¿Eliminar la RMA <strong>{registro?.id}</strong> de {registro?.cliente}?</p>
      </Modal>
    </div>
  );
}
