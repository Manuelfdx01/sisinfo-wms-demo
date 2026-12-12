// ============================================================================
// INVENTARIO - Stock, ubicaciones, movimientos, conteo y reabastecimiento
// ============================================================================

import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Warehouse, Package, Plus, Search, Pencil, Trash2, ArrowUpDown,
  MapPin, ClipboardList, TrendingUp, AlertTriangle, RefreshCw, Layers,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { NuevoInventarioDemo } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, Field, Modal, PageHeader, PermissionNotice, StatCard, Tabs,
  formatMoney, formatNumber, timeAgo,
} from '../components/ModuleUI';

const CLASE_COLOR: Record<string, string> = {
  A: 'badge-success',
  B: 'badge-warning',
  C: 'badge-gray',
};

const FORM_INICIAL: NuevoInventarioDemo = {
  sku: 'SKU-1001',
  descripcion: '',
  ubicacion: '',
  lote: '',
  cantidad: 0,
  clase_abc: 'A',
};

export function Inventario() {
  const { user } = useAuth();
  const { inventario, movimientos, skus, crearInventario, ajustarInventario, eliminarInventario } = useWmsData();
  const location = useLocation();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeGestionar = hasPermission(rol, 'inventario:manage');

  const [busqueda, setBusqueda] = useState('');
  const [clase, setClase] = useState('');
  const [modalCrear, setModalCrear] = useState(false);
  const [form, setForm] = useState<NuevoInventarioDemo>(FORM_INICIAL);
  const [ajuste, setAjuste] = useState<{ id: string; sku: string; cantidad: number; motivo: string } | null>(null);
  const [porEliminar, setPorEliminar] = useState<string | null>(null);

  const vista = location.pathname.includes('ubicaciones')
    ? 'ubicaciones'
    : location.pathname.includes('movimientos')
      ? 'movimientos'
      : location.pathname.includes('conteo')
        ? 'conteo'
        : location.pathname.includes('reabastecimiento')
          ? 'reabastecimiento'
          : 'stock';

  const filtrado = useMemo(() => inventario.filter(i => {
    const texto = `${i.sku} ${i.descripcion} ${i.ubicacion} ${i.lote}`.toLowerCase();
    return (!busqueda || texto.includes(busqueda.toLowerCase())) && (!clase || i.clase_abc === clase);
  }), [inventario, busqueda, clase]);

  const totalUnidades = inventario.reduce((a, i) => a + i.cantidad_disponible, 0);
  const totalReservado = inventario.reduce((a, i) => a + i.cantidad_reservada, 0);
  const valorTotal = inventario.reduce((a, i) => {
    const precio = skus.find(s => s.sku === i.sku)?.valor_unitario ?? 0;
    return a + precio * i.cantidad_disponible;
  }, 0);
  const bajoMinimo = inventario.filter(i => i.cantidad_disponible <= 20);

  const abrirCrear = () => {
    setForm({ ...FORM_INICIAL, sku: skus[0]?.sku ?? 'SKU-1001', descripcion: skus[0]?.nombre ?? '', clase_abc: skus[0]?.clase_abc ?? 'A' });
    setModalCrear(true);
  };

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = crearInventario(form);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setModalCrear(false);
  };

  const guardarAjuste = () => {
    if (!ajuste) return;
    const resultado = ajustarInventario(ajuste.id, ajuste.cantidad, ajuste.motivo || 'Ajuste manual');
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    if (resultado.ok) setAjuste(null);
  };

  const confirmarEliminar = () => {
    if (!porEliminar) return;
    const resultado = eliminarInventario(porEliminar);
    resultado.ok ? toast.success(resultado.message) : toast.error(resultado.message);
    setPorEliminar(null);
  };

  const ubicaciones = useMemo(() => {
    const mapa = new Map<string, { unidades: number; skus: Set<string>; reservadas: number }>();
    inventario.forEach(i => {
      const actual = mapa.get(i.ubicacion) ?? { unidades: 0, skus: new Set<string>(), reservadas: 0 };
      actual.unidades += i.cantidad_disponible;
      actual.reservadas += i.cantidad_reservada;
      actual.skus.add(i.sku);
      mapa.set(i.ubicacion, actual);
    });
    return Array.from(mapa.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [inventario]);

  const registro = inventario.find(i => i.id === porEliminar);
  const skuSeleccionado = skus.find(s => s.sku === form.sku);

  return (
    <div>
      <PageHeader
        title={vista === 'ubicaciones' ? 'Ubicaciones' : vista === 'movimientos' ? 'Movimientos de inventario' : vista === 'conteo' ? 'Conteo cíclico' : vista === 'reabastecimiento' ? 'Reabastecimiento' : 'Stock actual'}
        description="Inventario por SKU, ubicación y lote. Los ajustes y reingresos actualizan stock y quedan en la bitácora."
        icon={<Warehouse className="h-6 w-6" />}
        actions={puedeGestionar && (vista === 'stock' || vista === 'conteo') && (
          <button className="btn-primary" onClick={abrirCrear}><Plus className="h-4 w-4" /> Registrar stock</button>
        )}
      />

      <Tabs
        active={location.pathname}
        items={[
          { label: 'Stock', href: '/inventario' },
          { label: 'Ubicaciones', href: '/inventario/ubicaciones' },
          { label: 'Movimientos', href: '/inventario/movimientos' },
          { label: 'Conteo', href: '/inventario/conteo' },
          { label: 'Reabastecimiento', href: '/inventario/reabastecimiento' },
        ]}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Unidades disponibles" value={formatNumber(totalUnidades)} icon={<Package className="h-5 w-5" />} />
        <StatCard label="Unidades reservadas" value={formatNumber(totalReservado)} tone="warning" icon={<ArrowUpDown className="h-5 w-5" />} />
        <StatCard label="Valor estimado" value={formatMoney(valorTotal)} tone="success" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard label="Bajo mínimo" value={bajoMinimo.length} tone="danger" icon={<AlertTriangle className="h-5 w-5" />} />
      </div>

      {!puedeGestionar && (
        <div className="mb-5"><PermissionNotice message="Tu rol tiene acceso de consulta. Solo almacenamiento, inbound o administración puede modificar el inventario." /></div>
      )}

      {vista === 'stock' && (
        <>
          <div className="card mb-4 p-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input className="input pl-9" placeholder="Buscar SKU, descripción, ubicación o lote…" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
              </div>
              <select className="input" value={clase} onChange={e => setClase(e.target.value)}>
                <option value="">Todas las clases</option>
                <option value="A">Clase A</option>
                <option value="B">Clase B</option>
                <option value="C">Clase C</option>
              </select>
            </div>
          </div>

          <div className="card overflow-hidden">
            {filtrado.length === 0 ? (
              <EmptyState title="Sin registros de inventario" description="Registra stock para tus SKUs o ajusta el filtro." icon={<Warehouse className="h-6 w-6" />} />
            ) : (
              <div className="table-container">
                <table className="table">
                  <thead>
                    <tr><th>SKU</th><th>Producto</th><th>Ubicación</th><th>Lote</th><th>Disponible</th><th>Reservado</th><th>Bloqueado</th><th>Clase</th><th>Actualizado</th><th className="text-right">Acciones</th></tr>
                  </thead>
                  <tbody>
                    {filtrado.map(i => (
                      <tr key={i.id}>
                        <td className="font-medium text-gray-900">{i.sku}</td>
                        <td className="text-sm text-gray-600">{i.descripcion}</td>
                        <td><span className="inline-flex items-center gap-1 text-sm"><MapPin className="h-3.5 w-3.5 text-gray-400" />{i.ubicacion}</span></td>
                        <td className="font-mono text-xs text-gray-500">{i.lote}</td>
                        <td>
                          <span className={clsx('font-semibold', i.cantidad_disponible <= 20 ? 'text-danger-600' : 'text-gray-900')}>
                            {i.cantidad_disponible}
                          </span>
                        </td>
                        <td>{i.cantidad_reservada}</td>
                        <td>{i.cantidad_bloqueada}</td>
                        <td><span className={clsx('badge', CLASE_COLOR[i.clase_abc])}>{i.clase_abc}</span></td>
                        <td className="text-xs text-gray-500">{timeAgo(i.actualizado)}</td>
                        <td>
                          <div className="flex justify-end gap-1">
                            {puedeGestionar && (
                              <>
                                <button className="btn-ghost p-2" title="Ajustar" onClick={() => setAjuste({ id: i.id, sku: i.sku, cantidad: 1, motivo: 'Ajuste manual' })}>
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button className="btn-ghost p-2 text-danger-600" title="Eliminar" onClick={() => setPorEliminar(i.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </button>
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

      {vista === 'ubicaciones' && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ubicaciones.map(([ubicacion, datos]) => {
            const capacidad = 500;
            const ocupacion = Math.min(100, Math.round((datos.unidades / capacidad) * 100));
            return (
              <div key={ubicacion} className="card p-5">
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-semibold text-gray-900"><MapPin className="h-4 w-4 text-primary-600" /> {ubicacion}</h2>
                  <span className={clsx('badge', ocupacion >= 80 ? 'badge-danger' : ocupacion >= 50 ? 'badge-warning' : 'badge-success')}>{ocupacion}%</span>
                </div>
                <p className="text-xs text-gray-500">Zona {ubicacion.split('-')[0]} · {datos.skus.size} SKU(s)</p>
                <div className="mt-3 h-2 rounded-full bg-gray-100">
                  <div className={clsx('h-2 rounded-full', ocupacion >= 80 ? 'bg-danger-500' : ocupacion >= 50 ? 'bg-warning-500' : 'bg-success-500')} style={{ width: `${ocupacion}%` }} />
                </div>
                <div className="mt-3 flex justify-between text-sm">
                  <span className="text-gray-500">{formatNumber(datos.unidades)} unidades</span>
                  <span className="text-gray-500">{formatNumber(datos.reservadas)} reservadas</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {vista === 'movimientos' && (
        <div className="card overflow-hidden">
          {movimientos.length === 0 ? (
            <EmptyState title="Sin movimientos" description="Los ajustes, entradas y reingresos aparecerán aquí." />
          ) : (
            <div className="table-container">
              <table className="table">
                <thead><tr><th>Fecha</th><th>SKU</th><th>Ubicación</th><th>Tipo</th><th>Cantidad</th><th>Motivo</th><th>Usuario</th></tr></thead>
                <tbody>
                  {movimientos.map(m => (
                    <tr key={m.id}>
                      <td className="text-xs text-gray-500">{timeAgo(m.fecha)}</td>
                      <td className="font-medium text-gray-900">{m.sku}</td>
                      <td>{m.ubicacion}</td>
                      <td>
                        <span className={clsx('badge', m.tipo === 'ENTRADA' || m.tipo === 'REINGRESO' ? 'badge-success' : m.tipo === 'SALIDA' ? 'badge-danger' : 'badge-warning')}>
                          {m.tipo}
                        </span>
                      </td>
                      <td className="font-semibold">{m.tipo === 'SALIDA' ? '-' : '+'}{m.cantidad}</td>
                      <td className="text-sm text-gray-600">{m.motivo}</td>
                      <td className="text-sm text-gray-600">{m.usuario}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {vista === 'conteo' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
          <div className="card overflow-hidden">
            <div className="card-header">
              <h2 className="flex items-center gap-2 font-semibold text-gray-900"><ClipboardList className="h-5 w-5 text-primary-600" /> Conteo cíclico sugerido</h2>
              <p className="text-xs text-gray-500">Registros ordenados por clase ABC y última actualización.</p>
            </div>
            <div className="table-container">
              <table className="table">
                <thead><tr><th>SKU</th><th>Ubicación</th><th>Lote</th><th>Sistema</th><th>Clase</th><th className="text-right">Ajuste</th></tr></thead>
                <tbody>
                  {[...inventario].sort((a, b) => a.clase_abc.localeCompare(b.clase_abc)).map(i => (
                    <tr key={i.id}>
                      <td className="font-medium text-gray-900">{i.sku}</td>
                      <td>{i.ubicacion}</td>
                      <td className="font-mono text-xs text-gray-500">{i.lote}</td>
                      <td>{i.cantidad_disponible}</td>
                      <td><span className={clsx('badge', CLASE_COLOR[i.clase_abc])}>{i.clase_abc}</span></td>
                      <td>
                        <div className="flex justify-end">
                          {puedeGestionar && (
                            <button className="btn-secondary btn-sm" onClick={() => setAjuste({ id: i.id, sku: i.sku, cantidad: 0, motivo: 'Conteo cíclico' })}>
                              <Pencil className="h-3.5 w-3.5" /> Ajustar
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
          <div className="card p-5">
            <h2 className="mb-2 flex items-center gap-2 font-semibold text-gray-900"><Layers className="h-5 w-5 text-primary-600" /> Recomendación</h2>
            <p className="text-sm text-gray-600">
              Realiza conteo primero en los SKU clase A ({inventario.filter(i => i.clase_abc === 'A').length} registros) por su mayor rotación y valor.
            </p>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-gray-500">Clase A</span><strong>{inventario.filter(i => i.clase_abc === 'A').length}</strong></div>
              <div className="flex justify-between"><span className="text-gray-500">Clase B</span><strong>{inventario.filter(i => i.clase_abc === 'B').length}</strong></div>
              <div className="flex justify-between"><span className="text-gray-500">Clase C</span><strong>{inventario.filter(i => i.clase_abc === 'C').length}</strong></div>
            </div>
          </div>
        </div>
      )}

      {vista === 'reabastecimiento' && (
        <div className="space-y-4">
          {bajoMinimo.length === 0 ? (
            <div className="card"><EmptyState title="Sin alertas de reabastecimiento" description="Todos los SKU están por encima del mínimo de 20 unidades." icon={<RefreshCw className="h-6 w-6" />} /></div>
          ) : (
            bajoMinimo.map(i => (
              <div key={i.id} className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-900">{i.sku}</span>
                    <span className="badge badge-danger">{i.cantidad_disponible} unds</span>
                    <span className={clsx('badge', CLASE_COLOR[i.clase_abc])}>Clase {i.clase_abc}</span>
                  </div>
                  <p className="mt-1 text-sm text-gray-500">{i.descripcion} · {i.ubicacion} · lote {i.lote}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-500">Sugerido: <strong className="text-gray-900">+{Math.max(50, 100 - i.cantidad_disponible)}</strong></span>
                  {puedeGestionar && (
                    <button
                      className="btn-primary btn-sm"
                      onClick={() => setAjuste({ id: i.id, sku: i.sku, cantidad: Math.max(50, 100 - i.cantidad_disponible), motivo: 'Reabastecimiento sugerido' })}
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Reabastecer
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        open={modalCrear}
        title="Registrar stock"
        description="Agrega un SKU a una ubicación y lote. Se crea el movimiento de entrada automáticamente."
        onClose={() => setModalCrear(false)}
        footer={
          <>
            <button className="btn-secondary" onClick={() => setModalCrear(false)}>Cancelar</button>
            <button className="btn-primary" onClick={guardar}>Guardar</button>
          </>
        }
      >
        <form onSubmit={guardar} className="space-y-4">
          <Field label="SKU" required>
            <select
              className="input"
              value={form.sku}
              onChange={e => {
                const sku = skus.find(s => s.sku === e.target.value);
                setForm({ ...form, sku: e.target.value, descripcion: sku?.nombre ?? form.descripcion, clase_abc: sku?.clase_abc ?? form.clase_abc });
              }}
            >
              {skus.map(s => <option key={s.id} value={s.sku}>{s.sku} · {s.nombre}</option>)}
            </select>
          </Field>
          <Field label="Descripción">
            <input className="input" value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ubicación" required>
              <input className="input" placeholder="Ej. A-01-03" value={form.ubicacion} onChange={e => setForm({ ...form, ubicacion: e.target.value })} />
            </Field>
            <Field label="Lote" hint="Si lo dejas vacío se genera uno automático.">
              <input className="input" placeholder="L-2026-100" value={form.lote} onChange={e => setForm({ ...form, lote: e.target.value })} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Cantidad" required>
              <input className="input" type="number" min={0} value={form.cantidad} onChange={e => setForm({ ...form, cantidad: Number(e.target.value) })} />
            </Field>
            <Field label="Clase ABC">
              <select className="input" value={form.clase_abc} onChange={e => setForm({ ...form, clase_abc: e.target.value as 'A' | 'B' | 'C' })}>
                <option value="A">A</option><option value="B">B</option><option value="C">C</option>
              </select>
            </Field>
          </div>
          <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
            Producto: {skuSeleccionado?.nombre ?? form.sku} · valor unitario {formatMoney(skuSeleccionado?.valor_unitario ?? 0)}.
          </p>
        </form>
      </Modal>

      <Modal
        open={!!ajuste}
        title="Ajustar inventario"
        description={ajuste ? `${ajuste.sku} · usa valores positivos para entrada o negativos para salida.` : ''}
        onClose={() => setAjuste(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setAjuste(null)}>Cancelar</button>
            <button className="btn-primary" onClick={guardarAjuste}>Aplicar ajuste</button>
          </>
        }
      >
        {ajuste && (
          <div className="space-y-4">
            <Field label="Cantidad (+/-)" required>
              <input className="input" type="number" value={ajuste.cantidad} onChange={e => setAjuste({ ...ajuste, cantidad: Number(e.target.value) })} />
            </Field>
            <Field label="Motivo">
              <input className="input" value={ajuste.motivo} onChange={e => setAjuste({ ...ajuste, motivo: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal
        open={!!porEliminar}
        title="Eliminar registro de inventario"
        onClose={() => setPorEliminar(null)}
        size="sm"
        footer={
          <>
            <button className="btn-secondary" onClick={() => setPorEliminar(null)}>Cancelar</button>
            <button className="btn-danger" onClick={confirmarEliminar}>Eliminar</button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          ¿Eliminar <strong>{registro?.sku}</strong> de la ubicación <strong>{registro?.ubicacion}</strong> (lote {registro?.lote})?
        </p>
      </Modal>
    </div>
  );
}
