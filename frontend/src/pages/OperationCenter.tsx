// ============================================================================
// CENTRO DE OPERACIONES EN VIVO
// Cada rol ve su trabajo y el impacto de lo que hacen los demás roles.
// Cadena: Coordinador crea ola -> Picker prepara -> Packer empaca ->
// Coordinador despacha. Todo queda en una bitácora compartida.
// ============================================================================

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, CheckCircle2, ClipboardList, Clock, Download,
  Package, Play, RefreshCw, RotateCcw, ShoppingCart, Truck, User,
  Users, Warehouse, Zap, AlertTriangle, Info, MapPin, Layers,
} from 'lucide-react';
import { clsx } from 'clsx';
import { toast } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useWmsData, TRANSPORTADORAS_DEMO } from '../context/WmsDataContext';
import type { PickingTareaDemo, PackingTareaDemo } from '../context/WmsDataContext';
import type { Pedido, PedidoEstado, UserRole } from '../types';
import { getRoleColor, getRoleDisplayName } from '../types';

// ─── UTILIDADES ───────────────────────────────────────────────────────────

const ESTADO_INFO: Record<PedidoEstado, { label: string; color: string; responsable: string }> = {
  NUEVO: { label: 'Nuevo', color: 'bg-gray-100 text-gray-700', responsable: 'Coordinador de Olas' },
  VALIDADO: { label: 'Validado', color: 'bg-blue-100 text-blue-800', responsable: 'Coordinador de Olas' },
  EN_OLA: { label: 'En ola', color: 'bg-orange-100 text-orange-800', responsable: 'Picker' },
  PICKING: { label: 'En picking', color: 'bg-purple-100 text-purple-800', responsable: 'Picker' },
  PACKING: { label: 'En packing', color: 'bg-teal-100 text-teal-600', responsable: 'Packer' },
  LISTO_DESPACHO: { label: 'Listo despacho', color: 'bg-success-100 text-success-600', responsable: 'Coordinador (manifiesto)' },
  DESPACHADO: { label: 'Despachado', color: 'bg-indigo-100 text-indigo-600', responsable: 'Transportadora' },
  ENTREGADO: { label: 'Entregado', color: 'bg-success-100 text-success-600', responsable: 'Cerrado' },
  DEVUELTO: { label: 'Devuelto', color: 'bg-danger-100 text-danger-700', responsable: 'Coordinador Devoluciones' },
  CANCELADO: { label: 'Cancelado', color: 'bg-danger-100 text-danger-700', responsable: 'Cerrado' },
  EXCEPCION: { label: 'Excepción', color: 'bg-danger-100 text-danger-700', responsable: 'Coordinador' },
};

const ROL_INFO: Partial<Record<UserRole, { titulo: string; descripcion: string; foco: string }>> = {  COORDINADOR_OLAS: {
    titulo: 'Coordinación de Olas',
    descripcion: 'Liberas olas y generas manifiestos. Lo que liberas aparece de inmediato en la cola de los pickers; cuando packing termina, te aparece listo para despachar.',
    foco: 'Pedidos pendientes, olas activas y manifiestos.',
  },
  PICKER: {
    titulo: 'Preparación (Picking)',
    descripcion: 'Tus tareas provienen de las olas del coordinador. Al completar una preparación, el pedido entra automáticamente a la cola de packing.',
    foco: 'Tareas asignadas y su avance en tiempo real.',
  },
  PACKER: {
    titulo: 'Empaque (Packing)',
    descripcion: 'Recibes pedidos ya pickeados. Al completar el empaque, el coordinador ve el pedido como listo para manifiesto y despacho.',
    foco: 'Cola de empaque y pedidos listos para despacho.',
  },
  ANALISTA_DATOS: {
    titulo: 'Analítica y Trazabilidad',
    descripcion: 'Tienes visibilidad completa y de solo lectura: ves lo que hizo cada rol, cómo avanzó cada pedido y el impacto en los indicadores.',
    foco: 'Bitácora, tiempos y distribución del flujo.',
  },
  ADMIN_WMS: {
    titulo: 'Administración WMS',
    descripcion: 'Puedes operar cualquier etapa del flujo y auditar la bitácora completa entre roles.',
    foco: 'Control total del flujo y los datos demo.',
  },
  ADMIN_SISTEMA: {
    titulo: 'Administración del Sistema',
    descripcion: 'Puedes operar cualquier etapa del flujo y auditar la bitácora completa entre roles.',
    foco: 'Control total del flujo y los datos demo.',
  },
};

// Usuarios demo disponibles para cambiar de perfil sin volver a iniciar sesión
const ROLES_DEMO: Array<{ email: string; rol: UserRole; persona: string }> = [
  { email: 'coord.operaciones@empresa.com', rol: 'COORDINADOR_OLAS', persona: 'Carlos' },
  { email: 'picker1@empresa.com', rol: 'PICKER', persona: 'Juan' },
  { email: 'packer1@empresa.com', rol: 'PACKER', persona: 'Pedro' },
  { email: 'analista.datos@empresa.com', rol: 'ANALISTA_DATOS', persona: 'Ana' },
];

function tiempoRelativo(fecha: string): string {
  const diff = Math.max(0, Date.now() - new Date(fecha).getTime());
  const minutos = Math.floor(diff / 60000);
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  return `hace ${Math.floor(horas / 24)} d`;
}

function esRiesgoSla(pedido: Pedido): boolean {
  if (['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(pedido.estado)) return false;
  return new Date(pedido.fecha_promesa).getTime() - Date.now() < 4 * 3600_000;
}

function nombreCliente(pedido: Pedido): string {
  return String(pedido.metadata_json.cliente ?? pedido.id_cliente);
}

// ─── COMPONENTE ───────────────────────────────────────────────────────────

export function OperationCenter() {
  const { user, loginAsDemo } = useAuth();
  const {
    pedidos, picking, packing, olas, manifiestos, eventos,
    crearOla, iniciarPicking, completarPicking, completarPacking,
    crearManifiesto, resetDemo,
  } = useWmsData();

  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [transportadora, setTransportadora] = useState(TRANSPORTADORAS_DEMO[0]);

  const rol = (user?.rol ?? 'ANALISTA_DATOS') as UserRole;
  const esCoordinador = ['COORDINADOR_OLAS', 'ADMIN_WMS', 'ADMIN_SISTEMA'].includes(rol);
  const esPicker = rol === 'PICKER';
  const esPacker = rol === 'PACKER';
  const esAnalista = rol === 'ANALISTA_DATOS';

  const infoRol = ROL_INFO[rol] ?? {
    titulo: 'Operación WMS',
    descripcion: 'Participas en el flujo logístico. Abajo ves tu trabajo y la actividad del resto de roles.',
    foco: 'Flujo completo y trazabilidad.',
  };

  const conteo = useMemo(() => ({
    pendientes: pedidos.filter(p => p.estado === 'NUEVO' || p.estado === 'VALIDADO').length,
    enOla: pedidos.filter(p => p.estado === 'EN_OLA').length,
    picking: pedidos.filter(p => p.estado === 'PICKING').length,
    packing: pedidos.filter(p => p.estado === 'PACKING').length,
    listos: pedidos.filter(p => p.estado === 'LISTO_DESPACHO').length,
    despachados: pedidos.filter(p => p.estado === 'DESPACHADO').length,
    cancelados: pedidos.filter(p => p.estado === 'CANCELADO').length,
  }), [pedidos]);

  const pendientes = useMemo(
    () => pedidos.filter(p => p.estado === 'NUEVO' || p.estado === 'VALIDADO'),
    [pedidos],
  );

  const tareasPicker = useMemo(
    () => picking.filter(t =>
      t.estado !== 'COMPLETADA' &&
      pedidos.some(p => p.id_pedido === t.pedido_id && ['EN_OLA', 'PICKING'].includes(p.estado)),
    ),
    [picking, pedidos],
  );

  const tareasPacker = useMemo(
    () => packing.filter(t =>
      t.estado !== 'COMPLETADA' &&
      pedidos.some(p => p.id_pedido === t.pedido_id && p.estado === 'PACKING'),
    ),
    [packing, pedidos],
  );

  const listosDespacho = useMemo(
    () => pedidos.filter(p => p.estado === 'LISTO_DESPACHO'),
    [pedidos],
  );

  const enRiesgo = useMemo(() => pedidos.filter(esRiesgoSla), [pedidos]);

  const tareasCompletadasPicker = picking.filter(t => t.estado === 'COMPLETADA').length;
  const tareasCompletadasPacker = packing.filter(t => t.estado === 'COMPLETADA').length;
  const unidadesPickeadas = picking
    .filter(t => t.estado === 'COMPLETADA')
    .reduce((total, tarea) => total + tarea.cantidad, 0);

  const alternarSeleccion = (id: string) => {
    setSeleccion(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleCrearOla = () => {
    const resultado = crearOla(seleccion);
    if (resultado.ok) {
      toast.success(resultado.message);
      setSeleccion([]);
    } else {
      toast.error(resultado.message);
    }
  };

  const handleManifiesto = () => {
    const resultado = crearManifiesto(transportadora);
    if (resultado.ok) toast.success(resultado.message);
    else toast.error(resultado.message);
  };

  const descargarSnapshot = () => {
    const contenido = JSON.stringify({ generado: new Date().toISOString(), rol, pedidos, picking, packing, olas, manifiestos, eventos }, null, 2);
    const url = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `wms_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
    toast.success('Snapshot JSON descargado');
  };

  const pickerDe = (pedidoId: string) =>
    picking.find(t => t.pedido_id === pedidoId && t.picker_nombre)?.picker_nombre ?? '—';

  const packerDe = (pedidoId: string) =>
    packing.find(t => t.pedido_id === pedidoId && t.packer_nombre)?.packer_nombre ?? '—';

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="page-header">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <Activity className="w-6 h-6 text-primary-600" /> Centro de Operaciones en Vivo
          </h1>
          <p className="page-subtitle">
            Flujo compartido entre roles · {pedidos.length} pedidos · {eventos.length} eventos registrados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={descargarSnapshot} className="btn btn-secondary btn-sm">
            <Download className="w-4 h-4" /> Snapshot JSON
          </button>
          <button onClick={() => window.location.reload()} className="btn btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Actualizar
          </button>
          {['COORDINADOR_OLAS', 'ADMIN_WMS', 'ADMIN_SISTEMA'].includes(rol) && (
            <button
              onClick={() => {
                if (window.confirm('¿Regenerar todos los datos demo? Se perderán los cambios de esta sesión.')) {
                  resetDemo();
                  toast.success('Datos demo regenerados');
                }
              }}
              className="btn btn-danger btn-sm"
            >
              <RotateCcw className="w-4 h-4" /> Reiniciar demo
            </button>
          )}
        </div>
      </div>

      {/* QUIÉN SOY / QUÉ HAGO */}
      <div className="card p-5 border-l-4 border-primary-500">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
              <User className="w-6 h-6 text-primary-600" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold text-gray-900">{infoRol.titulo}</h2>
                <span className={clsx('badge', getRoleColor(rol))}>{getRoleDisplayName(rol)}</span>
                <span className="text-xs text-gray-500">· {user?.nombre}</span>
              </div>
              <p className="text-sm text-gray-600 mt-1 max-w-3xl">{infoRol.descripcion}</p>
              <p className="text-xs text-primary-600 mt-1 font-medium">Tu foco: {infoRol.foco}</p>
            </div>
          </div>
          <Link to="/dashboard" className="btn btn-secondary btn-sm flex-shrink-0">
            Ir al Dashboard <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* CAMBIO RÁPIDO DE ROL (DEMO) */}
      <div className="card p-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary-600" /> Probar como otro rol
            </p>
            <p className="text-xs text-gray-500">
              Cambia de perfil sin cerrar sesión. El estado del flujo se conserva para que veas el impacto de cada rol.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ROLES_DEMO.map(({ email, rol: rolDemo, persona }) => (
              <button
                key={email}
                onClick={async () => {
                  if (await loginAsDemo(email)) {
                    toast.success(`Ahora ves el sistema como ${getRoleDisplayName(rolDemo)} (${persona})`);
                  } else {
                    toast.error('No fue posible iniciar sesión con ese usuario.');
                  }
                }}
                className={clsx(
                  'btn btn-sm',
                  rolDemo === rol ? 'btn-primary' : 'btn-secondary',
                )}
                title={email}
              >
                {persona} · {getRoleDisplayName(rolDemo)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPIs DEL FLUJO */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Pendientes', value: conteo.pendientes, icon: ShoppingCart, color: 'bg-gray-100 text-gray-700' },
          { label: 'En ola', value: conteo.enOla, icon: Layers, color: 'bg-orange-100 text-orange-600' },
          { label: 'En picking', value: conteo.picking, icon: Warehouse, color: 'bg-purple-100 text-purple-600' },
          { label: 'En packing', value: conteo.packing, icon: Package, color: 'bg-teal-100 text-teal-600' },
          { label: 'Listos despacho', value: conteo.listos, icon: Truck, color: 'bg-success-100 text-success-600' },
          { label: 'Despachados', value: conteo.despachados, icon: CheckCircle2, color: 'bg-indigo-100 text-indigo-600' },
        ].map(kpi => (
          <div key={kpi.label} className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">{kpi.label}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{kpi.value}</p>
              </div>
              <div className={clsx('w-10 h-10 rounded-lg flex items-center justify-center', kpi.color)}>
                <kpi.icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* PANEL PRINCIPAL POR ROL */}
        <div className="xl:col-span-2 space-y-6">
          {esCoordinador && (
            <>
              <div className="card">
                <div className="card-header flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5" /> Pedidos pendientes de liberar
                  </h3>
                  <span className="badge bg-primary-100 text-primary-700">{pendientes.length} disponibles</span>
                </div>
                <div className="card-body p-0">
                  {pendientes.length === 0 ? (
                    <p className="p-6 text-sm text-gray-500 text-center">No hay pedidos pendientes. Los pedidos nuevos de los canales aparecerán aquí.</p>
                  ) : (
                    <div className="divide-y divide-gray-200 max-h-80 overflow-y-auto">
                      {pendientes.map(pedido => (
                        <label key={pedido.id_pedido} className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={seleccion.includes(pedido.id_pedido)}
                            onChange={() => alternarSeleccion(pedido.id_pedido)}
                            className="w-4 h-4 text-primary-600 border-gray-300 rounded"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-900">{pedido.id_pedido} · {nombreCliente(pedido)}</p>
                            <p className="text-xs text-gray-500">
                              {String(pedido.metadata_json.canal_label ?? pedido.id_canal)} · {pedido.total_unidades} unds · prioridad {pedido.prioridad}
                            </p>
                          </div>
                          {esRiesgoSla(pedido) && (
                            <span className="badge bg-danger-100 text-danger-700">
                              <AlertTriangle className="w-3 h-3 mr-1" /> SLA
                            </span>
                          )}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="card-footer flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <p className="text-xs text-gray-500">
                    Al liberar la ola, los pickers reciben sus tareas automáticamente.
                  </p>
                  <button onClick={handleCrearOla} disabled={seleccion.length === 0} className="btn btn-primary btn-sm">
                    <Play className="w-4 h-4" /> Crear ola con {seleccion.length} pedido(s)
                  </button>
                </div>
              </div>

              <div className="card">
                <div className="card-header flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <Layers className="w-5 h-5" /> Olas activas
                  </h3>
                  <span className="badge bg-gray-100 text-gray-700">{olas.length}</span>
                </div>
                <div className="card-body space-y-3">
                  {olas.slice(0, 5).map(ola => {
                    const total = ola.pedido_ids.length || 1;
                    const completados = pedidos.filter(p =>
                      ola.pedido_ids.includes(p.id_pedido) && ['LISTO_DESPACHO', 'DESPACHADO'].includes(p.estado),
                    ).length;
                    const pct = Math.round((completados / total) * 100);
                    return (
                      <div key={ola.id} className="rounded-lg border border-gray-200 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="font-medium text-gray-900">{ola.id}</p>
                            <p className="text-xs text-gray-500">
                              {ola.tipo_sla.replace('_', ' ')} · {ola.total_pedidos} pedidos · creada por {ola.creador}
                            </p>
                          </div>
                          <span className={clsx('badge',
                            ola.estado === 'COMPLETADA' ? 'bg-success-100 text-success-600' :
                            ola.estado === 'EN_PROCESO' ? 'bg-primary-100 text-primary-700' :
                            'bg-orange-100 text-orange-800')}>
                            {ola.estado}
                          </span>
                        </div>
                        <div className="mt-3 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="text-xs text-gray-500 mt-1">{completados} de {total} pedidos listos o despachados ({pct}%)</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <div className="card-header flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <Truck className="w-5 h-5" /> Despacho · pedidos listos
                  </h3>
                  <span className="badge bg-success-100 text-success-600">{listosDespacho.length}</span>
                </div>
                <div className="card-body">
                  {listosDespacho.length === 0 ? (
                    <p className="text-sm text-gray-500">No hay pedidos listos. Aparecerán cuando packing complete el empaque.</p>
                  ) : (
                    <>
                      <ul className="divide-y divide-gray-200 mb-4 -mx-6 -mt-6">
                        {listosDespacho.map(pedido => (
                          <li key={pedido.id_pedido} className="px-6 py-3 flex items-center justify-between">
                            <div>
                              <p className="text-sm font-medium text-gray-900">{pedido.id_pedido} · {nombreCliente(pedido)}</p>
                              <p className="text-xs text-gray-500">Empacado por {packerDe(pedido.id_pedido)}</p>
                            </div>
                            <span className="badge bg-success-100 text-success-600">Listo</span>
                          </li>
                        ))}
                      </ul>
                      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                        <select value={transportadora} onChange={e => setTransportadora(e.target.value)} className="input w-full sm:w-auto" aria-label="Transportadora">
                          {TRANSPORTADORAS_DEMO.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <button onClick={handleManifiesto} className="btn btn-primary w-full sm:w-auto">
                          <Truck className="w-4 h-4" /> Generar manifiesto
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          {esPicker && (
            <div className="card">
              <div className="card-header flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Warehouse className="w-5 h-5" /> Mis tareas de picking
                </h3>
                <span className="badge bg-primary-100 text-primary-700">{tareasPicker.length} activas</span>
              </div>
              <div className="card-body space-y-3">
                {tareasPicker.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-12 h-12 mx-auto text-success-500 mb-3" />
                    <p className="font-medium text-gray-900">¡Sin tareas pendientes!</p>
                    <p className="text-sm text-gray-500">Cuando el coordinador libere una nueva ola, aparecerá aquí.</p>
                  </div>
                ) : (
                  tareasPicker.map(tarea => (
                    <TareaPickingCard
                      key={tarea.id}
                      tarea={tarea}
                      onIniciar={() => { iniciarPicking(tarea.id); toast.success(`${tarea.pedido_id}: picking iniciado`); }}
                      onCompletar={() => { completarPicking(tarea.id); toast.success(`${tarea.pedido_id} enviado a Packing`); }}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {esPacker && (
            <div className="card">
              <div className="card-header flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Package className="w-5 h-5" /> Cola de packing
                </h3>
                <span className="badge bg-primary-100 text-primary-700">{tareasPacker.length} pendientes</span>
              </div>
              <div className="card-body space-y-3">
                {tareasPacker.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle2 className="w-12 h-12 mx-auto text-success-500 mb-3" />
                    <p className="font-medium text-gray-900">Cola vacía</p>
                    <p className="text-sm text-gray-500">Los pedidos aparecen aquí cuando un picker completa la preparación.</p>
                  </div>
                ) : (
                  tareasPacker.map(tarea => (
                    <TareaPackingCard
                      key={tarea.id}
                      tarea={tarea}
                      onCompletar={() => { completarPacking(tarea.id); toast.success(`${tarea.pedido_id} listo para despacho`); }}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {esAnalista && (
            <div className="card">
              <div className="card-header flex items-center justify-between">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Activity className="w-5 h-5" /> Observación del flujo (solo lectura)
                </h3>
                <span className="badge bg-teal-100 text-teal-600">Analista</span>
              </div>
              <div className="card-body">
                <p className="text-sm text-gray-600 mb-4">
                  Como analista no ejecutas tareas operativas: observas y mides el efecto de las acciones de coordinación, picking y packing.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <MiniStat label="Tareas picking completadas" value={tareasCompletadasPicker} />
                  <MiniStat label="Empaques completados" value={tareasCompletadasPacker} />
                  <MiniStat label="Unidades pickeadas" value={unidadesPickeadas} />
                  <MiniStat label="Pedidos en riesgo SLA" value={enRiesgo.length} alerta />
                </div>
                <div className="mt-4 rounded-lg bg-primary-50 border border-primary-200 p-4 text-sm text-primary-700">
                  <Info className="w-4 h-4 inline mr-1" />
                  Esta bitácora es la misma que alimenta el módulo de Process Mining y los KPIs del dashboard.
                </div>
              </div>
            </div>
          )}

          {!esCoordinador && !esPicker && !esPacker && !esAnalista && (
            <div className="card p-6">
              <h3 className="font-semibold text-gray-900 mb-2">Flujo general</h3>
              <p className="text-sm text-gray-600">
                Tu rol no tiene una cola operativa específica en esta demo, pero puedes ver el avance completo y la actividad del resto de roles.
              </p>
            </div>
          )}

          {/* TRAZABILIDAD DE PEDIDOS */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Layers className="w-5 h-5" /> Trazabilidad por pedido
              </h3>
              <span className="text-xs text-gray-500">Quién lo tiene y quién sigue</span>
            </div>
            <div className="overflow-x-auto max-h-96">
              <table className="table">
                <thead className="sticky top-0">
                  <tr>
                    <th>Pedido</th>
                    <th>Cliente / Canal</th>
                    <th>Estado</th>
                    <th>Responsable actual</th>
                    <th>Picker</th>
                    <th>Packer</th>
                    <th>Ola</th>
                  </tr>
                </thead>
                <tbody>
                  {pedidos.map(pedido => {
                    const estado = ESTADO_INFO[pedido.estado] ?? ESTADO_INFO.NUEVO;
                    return (
                      <tr key={pedido.id_pedido}>
                        <td className="font-mono text-xs font-medium">{pedido.id_pedido}</td>
                        <td>
                          <p className="text-sm">{nombreCliente(pedido)}</p>
                          <p className="text-xs text-gray-500">{String(pedido.metadata_json.canal_label ?? pedido.id_canal)}</p>
                        </td>
                        <td><span className={clsx('badge', estado.color)}>{estado.label}</span></td>
                        <td className="text-xs">{estado.responsable}</td>
                        <td className="text-xs">{pickerDe(pedido.id_pedido)}</td>
                        <td className="text-xs">{packerDe(pedido.id_pedido)}</td>
                        <td className="font-mono text-xs">{pedido.ola_id ?? '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA: ACTIVIDAD + IMPACTO */}
        <div className="space-y-6">
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Zap className="w-5 h-5" /> Actividad de todos los roles
              </h3>
              <span className="badge bg-gray-100 text-gray-700">{eventos.length}</span>
            </div>
            <div className="max-h-[480px] overflow-y-auto divide-y divide-gray-200">
              {eventos.slice(0, 20).map(evento => (
                <div key={evento.id} className="px-4 py-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={clsx('badge text-[10px]', getRoleColor(evento.rol))}>
                      {getRoleDisplayName(evento.rol)}
                    </span>
                    <span className="text-[11px] text-gray-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {tiempoRelativo(evento.fecha)}
                    </span>
                  </div>
                  <p className={clsx('text-sm font-medium',
                    evento.tipo === 'SUCCESS' ? 'text-success-600' :
                    evento.tipo === 'WARNING' ? 'text-warning-600' :
                    evento.tipo === 'DANGER' ? 'text-danger-600' : 'text-gray-900')}>
                    {evento.accion}
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">{evento.detalle}</p>
                  <p className="text-[11px] text-gray-400 mt-1">{evento.usuario}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5" /> Impacto entre roles
              </h3>
            </div>
            <div className="card-body space-y-3">
              <PasoFlujo
                numero="1"
                titulo="Coordinador crea ola"
                detalle={`${olas.length} olas y ${conteo.pendientes} pedidos pendientes`}
                color="bg-orange-100 text-orange-600"
              />
              <PasoFlujo
                numero="2"
                titulo="Picker prepara"
                detalle={`${tareasPicker.length} tareas activas · ${tareasCompletadasPicker} completadas`}
                color="bg-purple-100 text-purple-600"
              />
              <PasoFlujo
                numero="3"
                titulo="Packer empaca"
                detalle={`${tareasPacker.length} en cola · ${tareasCompletadasPacker} completadas`}
                color="bg-teal-100 text-teal-600"
              />
              <PasoFlujo
                numero="4"
                titulo="Coordinador despacha"
                detalle={`${conteo.listos} listos · ${manifiestos.length} manifiestos`}
                color="bg-success-100 text-success-600"
              />
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <MapPin className="w-5 h-5" /> Registros por rol
              </h3>
            </div>
            <div className="card-body space-y-2 text-sm">
              <RegistroRol rol="COORDINADOR_OLAS" valor={`${olas.length} olas · ${manifiestos.length} manifiestos`} />
              <RegistroRol rol="PICKER" valor={`${tareasCompletadasPicker} tareas · ${unidadesPickeadas} unds`} />
              <RegistroRol rol="PACKER" valor={`${tareasCompletadasPacker} empaques completados`} />
              <RegistroRol rol="ANALISTA_DATOS" valor={`${eventos.length} eventos auditados`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── SUBCOMPONENTES ───────────────────────────────────────────────────────

function TareaPickingCard({ tarea, onIniciar, onCompletar }: {
  tarea: PickingTareaDemo;
  onIniciar: () => void;
  onCompletar: () => void;
}) {
  return (
    <div className="rounded-xl border border-gray-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-gray-900">{tarea.descripcion}</p>
          <p className="text-xs text-gray-500">{tarea.sku} · {tarea.pedido_id} · {tarea.cliente}</p>
        </div>
        <span className={clsx('badge',
          tarea.estado === 'EN_PROGRESO' ? 'bg-warning-100 text-warning-600' : 'bg-gray-100 text-gray-700')}>
          {tarea.estado === 'EN_PROGRESO' ? 'En progreso' : 'Pendiente'}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-xs text-gray-600">
        <span><MapPin className="w-3 h-3 inline mr-1" />{tarea.ubicacion}</span>
        <span>{tarea.cantidad} unidades</span>
        <span>{tarea.ola_id ?? 'Sin ola'}</span>
      </div>
      {tarea.picker_nombre && (
        <p className="text-xs text-gray-500 mt-2">Asignada a: {tarea.picker_nombre}</p>
      )}
      <div className="mt-3 flex justify-end">
        {tarea.estado === 'EN_PROGRESO' ? (
          <button onClick={onCompletar} className="btn btn-success min-h-11 w-full whitespace-normal sm:w-auto">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> Completar y enviar a Packing
          </button>
        ) : (
          <button onClick={onIniciar} className="btn btn-primary min-h-11 w-full sm:w-auto">
            <Play className="w-4 h-4" /> Iniciar picking
          </button>
        )}
      </div>
    </div>
  );
}

function TareaPackingCard({ tarea, onCompletar }: {
  tarea: PackingTareaDemo;
  onCompletar: () => void;
}) {
  return (
    <div className="rounded-xl border border-gray-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-gray-900">{tarea.descripcion}</p>
          <p className="text-xs text-gray-500">{tarea.sku} · {tarea.pedido_id} · {tarea.cliente}</p>
        </div>
        <span className={clsx('badge',
          tarea.estado === 'EN_PROGRESO' ? 'bg-warning-100 text-warning-600' : 'bg-gray-100 text-gray-700')}>
          {tarea.estado === 'EN_PROGRESO' ? 'En progreso' : 'Pendiente'}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-2 mt-3 text-xs text-gray-600">
        <span><Warehouse className="w-3 h-3 inline mr-1" />{tarea.estacion}</span>
        <span>{tarea.cantidad} unidades</span>
        <span>Verificación OK</span>
      </div>
      <div className="mt-3 flex justify-end">
        <button onClick={onCompletar} className="btn btn-success min-h-11 w-full sm:w-auto">
          <CheckCircle2 className="w-4 h-4" /> Completar empaque
        </button>
      </div>
    </div>
  );
}

function MiniStat({ label, value, alerta = false }: { label: string; value: number; alerta?: boolean }) {
  return (
    <div className="rounded-lg bg-gray-50 border border-gray-200 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={clsx('text-xl font-bold mt-1', alerta && value > 0 ? 'text-danger-600' : 'text-gray-900')}>{value}</p>
    </div>
  );
}

function PasoFlujo({ numero, titulo, detalle, color }: {
  numero: string;
  titulo: string;
  detalle: string;
  color: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className={clsx('w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0', color)}>
        {numero}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900">{titulo}</p>
        <p className="text-xs text-gray-500">{detalle}</p>
      </div>
    </div>
  );
}

function RegistroRol({ rol, valor }: { rol: UserRole; valor: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={clsx('badge', getRoleColor(rol))}>{getRoleDisplayName(rol)}</span>
      <span className="text-xs text-gray-600 text-right">{valor}</span>
    </div>
  );
}
