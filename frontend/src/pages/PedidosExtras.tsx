// ============================================================================
// PEDIDOS - Vistas complementarias: riesgo SLA, nuevo pedido, importación CSV
// ============================================================================

import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Clock, Package, Plus, Upload, Download, CheckCircle2,
  FileText, ArrowRight, User, MapPin,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData } from '../context/WmsDataContext';
import type { UserRole } from '../types';
import { hasPermission } from '../types';
import {
  EmptyState, Field, PageHeader, PermissionNotice, StatCard, formatDate, timeAgo,
} from '../components/ModuleUI';

const cliente = (p: { metadata_json: Record<string, unknown>; id_cliente: string }) =>
  String(p.metadata_json.cliente ?? p.id_cliente);

function enRiesgo(fechaPromesa: string, estado: string): boolean {
  if (['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(estado)) return false;
  return new Date(fechaPromesa).getTime() - Date.now() < 4 * 3600_000;
}

// ─── RIESGO SLA ───────────────────────────────────────────────────────────

export function PedidosRiesgo() {
  const { pedidos } = useWmsData();
  const riesgos = useMemo(
    () => pedidos.filter(p => enRiesgo(p.fecha_promesa, p.estado))
      .sort((a, b) => new Date(a.fecha_promesa).getTime() - new Date(b.fecha_promesa).getTime()),
    [pedidos],
  );
  const criticos = riesgos.filter(p => new Date(p.fecha_promesa).getTime() - Date.now() < 2 * 3600_000);

  return (
    <div>
      <PageHeader
        title="Pedidos en riesgo SLA"
        description="Pedidos con menos de 4 horas para incumplir la promesa de entrega. Priorízalos en la próxima ola."
        icon={<AlertTriangle className="h-6 w-6" />}
        actions={<a href="/olas/crear" className="btn-primary"><Plus className="h-4 w-4" /> Liberar ola prioritaria</a>}
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <StatCard label="En riesgo" value={riesgos.length} tone="danger" icon={<AlertTriangle className="h-5 w-5" />} />
        <StatCard label="Críticos (<2 h)" value={criticos.length} tone="warning" icon={<Clock className="h-5 w-5" />} />
        <StatCard label="Unidades comprometidas" value={riesgos.reduce((a, p) => a + p.total_unidades, 0)} icon={<Package className="h-5 w-5" />} />
      </div>

      <div className="card overflow-hidden">
        {riesgos.length === 0 ? (
          <EmptyState title="Sin pedidos en riesgo" description="Todos los pedidos tienen margen suficiente para cumplir el SLA." icon={<CheckCircle2 className="h-6 w-6" />} />
        ) : (
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Pedido</th><th>Cliente</th><th>Canal</th><th>SKU</th><th>Unidades</th><th>Estado</th><th>Promesa</th><th>Tiempo restante</th></tr></thead>
              <tbody>
                {riesgos.map(p => {
                  const minutos = Math.round((new Date(p.fecha_promesa).getTime() - Date.now()) / 60000);
                  const critico = minutos < 120;
                  return (
                    <tr key={p.id_pedido} className={critico ? 'bg-danger-50/50' : undefined}>
                      <td className="font-medium text-gray-900">{p.id_pedido}</td>
                      <td>{cliente(p)}</td>
                      <td className="text-sm text-gray-600">{p.id_canal}</td>
                      <td>{String(p.metadata_json.sku ?? '—')}</td>
                      <td>{p.total_unidades}</td>
                      <td><span className="badge badge-gray">{p.estado}</span></td>
                      <td className="text-xs text-gray-500">{formatDate(p.fecha_promesa)}</td>
                      <td>
                        <span className={clsx('badge', critico ? 'badge-danger' : 'badge-warning')}>
                          {Math.max(0, Math.round(minutos / 60))} h {Math.max(0, minutos % 60)} min
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── NUEVO PEDIDO ─────────────────────────────────────────────────────────

export function NuevoPedido() {
  const { user } = useAuth();
  const { canales, skus, crearPedido } = useWmsData();
  const navigate = useNavigate();
  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const puedeCrear = hasPermission(rol, 'pedidos:create');

  const [form, setForm] = useState({
    cliente: '',
    canal: canales[0]?.id ?? 'mercado_libre',
    sku: skus[0]?.sku ?? 'SKU-1001',
    descripcion: skus[0]?.nombre ?? '',
    cantidad: 1,
    prioridad: 2,
    sla_horas: 24,
  });

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = crearPedido(form);
    if (resultado.ok) {
      toast.success(resultado.message);
      navigate('/pedidos');
    } else {
      toast.error(resultado.message);
    }
  };

  const skuSeleccionado = skus.find(s => s.sku === form.sku);

  return (
    <div>
      <PageHeader
        title="Nuevo pedido manual"
        description="Crea pedidos excepcionales que no llegaron por un canal integrado. Entran en estado NUEVO y quedan disponibles para olas."
        icon={<Plus className="h-6 w-6" />}
      />
      {!puedeCrear ? (
        <PermissionNotice message="Tu rol no tiene permiso para crear pedidos." />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <form className="card p-6" onSubmit={guardar}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Cliente" required>
                <input className="input" placeholder="Nombre del cliente" value={form.cliente} onChange={e => setForm({ ...form, cliente: e.target.value })} />
              </Field>
              <Field label="Canal" required>
                <select className="input" value={form.canal} onChange={e => setForm({ ...form, canal: e.target.value })}>
                  {canales.filter(c => c.activo).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </Field>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="SKU" required>
                <select
                  className="input"
                  value={form.sku}
                  onChange={e => {
                    const sku = skus.find(s => s.sku === e.target.value);
                    setForm({ ...form, sku: e.target.value, descripcion: sku?.nombre ?? form.descripcion });
                  }}
                >
                  {skus.filter(s => s.activo).map(s => <option key={s.id} value={s.sku}>{s.sku} · {s.nombre}</option>)}
                </select>
              </Field>
              <Field label="Cantidad" required>
                <input className="input" type="number" min={1} value={form.cantidad} onChange={e => setForm({ ...form, cantidad: Number(e.target.value) })} />
              </Field>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Prioridad">
                <select className="input" value={form.prioridad} onChange={e => setForm({ ...form, prioridad: Number(e.target.value) })}>
                  <option value={1}>1 · Urgente</option>
                  <option value={2}>2 · Normal</option>
                  <option value={3}>3 · Baja</option>
                </select>
              </Field>
              <Field label="SLA (horas)">
                <input className="input" type="number" min={1} value={form.sla_horas} onChange={e => setForm({ ...form, sla_horas: Number(e.target.value) })} />
              </Field>
            </div>
            <Field label="Descripción">
              <input className="input" value={form.descripcion} onChange={e => setForm({ ...form, descripcion: e.target.value })} />
            </Field>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => navigate('/pedidos')}>Cancelar</button>
              <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Crear pedido</button>
            </div>
          </form>

          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="mb-2 font-semibold text-gray-900">Resumen</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-gray-500">Cliente</dt><dd className="font-medium text-gray-900">{form.cliente || '—'}</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">SKU</dt><dd className="font-medium text-gray-900">{form.sku}</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">Unidades</dt><dd className="font-medium text-gray-900">{form.cantidad}</dd></div>
                <div className="flex justify-between"><dt className="text-gray-500">Valor estimado</dt><dd className="font-medium text-gray-900">${(form.cantidad * (skuSeleccionado?.valor_unitario ?? 0)).toLocaleString('es-CO')}</dd></div>
              </dl>
            </div>
            <div className="card p-5 text-sm text-gray-500">
              <MapPin className="mb-2 h-5 w-5 text-gray-400" />
              El pedido se asigna a la ubicación del inventario disponible del SKU y aparece de inmediato en la lista de pedidos.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── IMPORTAR PEDIDOS ─────────────────────────────────────────────────────

const EJEMPLO_CSV = `cliente,canal,sku,descripcion,cantidad,prioridad,sla_horas
María González,tienda_propia,SKU-1001,Audífonos Bluetooth Pro,2,1,6
Andrés Pérez,mercado_libre,SKU-1003,Mouse inalámbrico ergonómico,1,2,24
Camila Rojas,amazon,SKU-1005,Cargador USB-C 65W,3,2,48`;

export function ImportarPedidos() {
  const { user } = useAuth();
  const { canales, crearPedido } = useWmsData();
  const puedeImportar = hasPermission((user?.rol ?? 'ANALISTA_DATOS') as UserRole, 'pedidos:create');
  const inputRef = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<Array<{ ok: boolean; message: string }>>([]);

  const importar = () => {
    if (!puedeImportar) {
      toast.error('Tu rol no tiene permiso para importar pedidos.');
      return;
    }
    const lineas = texto.split('\n').map(l => l.trim()).filter(Boolean);
    if (lineas.length < 2) {
      toast.error('Pega un CSV con encabezado y al menos una fila.');
      return;
    }
    const cabecera = lineas[0].toLowerCase();
    if (!cabecera.includes('cliente') || !cabecera.includes('sku')) {
      toast.error('El CSV debe incluir las columnas cliente y sku.');
      return;
    }
    const resultadosImport: Array<{ ok: boolean; message: string }> = [];
    lineas.slice(1).forEach(linea => {
      const [nombre, canal, sku, descripcion, cantidad, prioridad, sla] = linea.split(',').map(c => c.trim());
      const canalMatch = canales.find(c => c.id === canal || c.nombre.toLowerCase() === (canal ?? '').toLowerCase());
      resultadosImport.push(crearPedido({
        cliente: nombre ?? '',
        canal: canalMatch?.id ?? canales[0]?.id ?? 'tienda_propia',
        sku: sku ?? 'SKU-1001',
        descripcion: descripcion ?? '',
        cantidad: Number(cantidad) || 1,
        prioridad: Number(prioridad) || 2,
        sla_horas: Number(sla) || 24,
      }));
    });
    setResultados(resultadosImport);
    const ok = resultadosImport.filter(r => r.ok).length;
    ok > 0 ? toast.success(`${ok} pedido(s) importados.`) : toast.error('No se pudo importar ningún pedido.');
  };

  const leerArchivo = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setTexto(String(reader.result ?? ''));
    reader.readAsText(file);
  };

  const descargarPlantilla = () => {
    const blob = new Blob([EJEMPLO_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_pedidos.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Importar pedidos"
        description="Carga masiva de pedidos desde CSV. La demo procesa el archivo en el navegador y crea los pedidos en el flujo compartido."
        icon={<Upload className="h-6 w-6" />}
        actions={<button className="btn-secondary" onClick={descargarPlantilla}><Download className="h-4 w-4" /> Descargar plantilla</button>}
      />

      {!puedeImportar && <div className="mb-5"><PermissionNotice message="Tu rol puede consultar esta vista, pero solo coordinación de olas o administración puede importar pedidos." /></div>}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="card p-6">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <button className="btn-secondary" onClick={() => inputRef.current?.click()}><FileText className="h-4 w-4" /> Seleccionar archivo CSV</button>
            <button className="btn-ghost" onClick={() => setTexto(EJEMPLO_CSV)}>Cargar ejemplo</button>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={e => leerArchivo(e.target.files?.[0])} />
          </div>
          <label className="label">Contenido del CSV</label>
          <textarea
            className="input min-h-56 font-mono text-xs"
            value={texto}
            onChange={e => setTexto(e.target.value)}
            placeholder="cliente,canal,sku,descripcion,cantidad,prioridad,sla_horas"
          />
          <div className="mt-4 flex justify-end">
            <button className="btn-primary" onClick={importar}><Upload className="h-4 w-4" /> Importar pedidos</button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="mb-2 font-semibold text-gray-900">Formato esperado</h2>
            <pre className="overflow-x-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100">{EJEMPLO_CSV}</pre>
            <p className="mt-2 text-xs text-gray-500">Columnas: cliente, canal, sku, descripcion, cantidad, prioridad, sla_horas.</p>
          </div>
          {resultados.length > 0 && (
            <div className="card p-5">
              <h2 className="mb-3 font-semibold text-gray-900">Resultado</h2>
              <ul className="space-y-2">
                {resultados.map((r, i) => (
                  <li key={i} className={clsx('flex items-start gap-2 text-sm', r.ok ? 'text-success-700' : 'text-danger-700')}>
                    {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />}
                    {r.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <a href="/pedidos" className="card flex items-center justify-between p-4 text-sm font-medium text-primary-600 hover:bg-primary-50">
            Ver lista de pedidos <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
