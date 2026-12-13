// ============================================================================
// ANALÍTICA LOCAL Y EXPORTACIÓN - calculada con el estado compartido del WMS
// No depende de endpoints que la API académica no expone.
// ============================================================================

import type { DemoState } from '../context/WmsDataContext';
import type {
  Alerta, AnalisisCuelloBotella, KPISnapshot, Pedido, UtilizacionRecurso,
} from '../types';
import type { DataSets, RowData } from './dataExchange';

export type TablaExportable = {
  value: string;
  label: string;
  descripcion: string;
  importable: boolean;
};

export type TablaImportable = 'pedidos' | 'skus' | 'inventario' | 'devoluciones';
export type ModoImportacion = 'INSERT' | 'UPSERT' | 'REPLACE';

export interface PuntoKPI {
  fecha: string;
  ciclo_promedio_horas: number;
  pedido_perfecto_pct: number;
  productividad_picking: number;
  capacidad_pedidos_dia: number;
  wip_promedio: number;
  eficiencia_flujo_pct: number;
}

export interface DashboardLocal {
  kpis_actuales: KPISnapshot;
  kpis_historicos_7d: PuntoKPI[];
  cuellos_botella: AnalisisCuelloBotella[];
  alertas_activas: Alerta[];
  pedidos_riesgo_sla: Pedido[];
  utilizacion_recursos: UtilizacionRecurso[];
}

export interface FlujoOperativo {
  pendientes: number;
  enOla: number;
  picking: number;
  packing: number;
  listos: number;
  despachados: number;
  cancelados: number;
  total: number;
}

export interface ErrorImportacion {
  fila: number;
  campo: string;
  mensaje: string;
}

export interface FilaNormalizada {
  value?: Record<string, unknown>;
  errors: { campo: string; mensaje: string }[];
}

export const TABLAS_EXPORTABLES: TablaExportable[] = [
  { value: 'pedidos', label: 'Pedidos', descripcion: 'Cabecera de pedidos con estado, SLA y cliente', importable: true },
  { value: 'skus', label: 'SKUs / Productos', descripcion: 'Maestro de productos con clase ABC', importable: true },
  { value: 'ubicaciones', label: 'Ubicaciones', descripcion: 'Ubicaciones derivadas del inventario actual', importable: false },
  { value: 'inventario', label: 'Inventario', descripcion: 'Stock por SKU, ubicación y lote', importable: true },
  { value: 'olas', label: 'Olas', descripcion: 'Olas de liberación y su estado', importable: false },
  { value: 'picking_tareas', label: 'Tareas de Picking', descripcion: 'Tareas de preparación con picker y tiempos', importable: false },
  { value: 'packing_tareas', label: 'Tareas de Packing', descripcion: 'Empaque, estación y packer asignado', importable: false },
  { value: 'manifiestos', label: 'Manifiestos', descripcion: 'Despachos consolidados por transportadora', importable: false },
  { value: 'devoluciones', label: 'Devoluciones (RMA)', descripcion: 'Logística inversa, triaje y reingreso', importable: true },
  { value: 'usuarios', label: 'Usuarios', descripcion: 'RBAC, roles y zonas asignadas', importable: false },
  { value: 'canales', label: 'Canales', descripcion: 'Marketplaces y tienda propia', importable: false },
  { value: 'transportadoras', label: 'Transportadoras', descripcion: 'Servicios y estado de cada operador', importable: false },
  { value: 'eventos_proceso', label: 'Eventos de Proceso', descripcion: 'Bitácora de trazabilidad para Process Mining', importable: false },
  { value: 'movimientos', label: 'Movimientos de Inventario', descripcion: 'Entradas, salidas, ajustes y reingresos', importable: false },
];

export const PLANTILLAS: Record<string, RowData> = {
  pedidos: {
    id_pedido: 'PED-2026-9001', cliente: 'Cliente Demo', canal: 'tienda_propia',
    sku: 'SKU-1001', descripcion: 'Audífonos Bluetooth Pro', cantidad: 1,
    prioridad: 1, sla_horas: 24,
  },
  skus: {
    sku: 'SKU-2001', nombre: 'Producto Nuevo', clase_abc: 'B',
    peso_kg: 0.5, valor_unitario: 99900, activo: true,
  },
  ubicaciones: { ubicacion: 'A-01-01', zona: 'PICKING_A', capacidad_max: 100 },
  inventario: {
    sku: 'SKU-1001', descripcion: 'Audífonos Bluetooth Pro', ubicacion: 'A-01-03',
    lote: 'L-2026-200', cantidad_disponible: 50, clase_abc: 'A',
  },
  olas: { id: 'OLA-2026-9001', tipo_sla: 'MISMO_DIA', estado: 'ABIERTA', total_pedidos: 0 },
  picking_tareas: {
    id: 'PK-900', pedido_id: 'PED-2026-9001', sku: 'SKU-1001',
    cantidad: 1, ubicacion: 'A-01-03', estado: 'PENDIENTE',
  },
  packing_tareas: {
    id: 'PA-900', pedido_id: 'PED-2026-9001', sku: 'SKU-1001',
    cantidad: 1, estacion: 'EST-1', estado: 'PENDIENTE',
  },
  manifiestos: {
    id: 'MAN-2026-9001', transportadora: 'Servientrega', pedido_ids: '',
    estado: 'ABIERTO', creador: 'Coordinador',
  },
  devoluciones: {
    id: 'RMA-2026-9001', pedido_id: 'PED-2026-0001', cliente: 'Cliente Demo',
    sku: 'SKU-1001', descripcion: 'Audífonos Bluetooth Pro', cantidad: 1,
    motivo: 'Producto defectuoso', estado: 'RECIBIDO',
  },
  usuarios: {
    nombre: 'Nuevo Usuario', email: 'nuevo.usuario@empresa.com',
    rol: 'PICKER', zona_asignada: 'PICKING_A', activo: true,
  },
  canales: { nombre: 'Nuevo Canal', tipo: 'MARKETPLACE', activo: true },
  transportadoras: { nombre: 'Nueva Transportadora', servicios: 'ESTANDAR_48H', activo: true },
  eventos_proceso: {
    fecha: new Date().toISOString(), usuario: 'Sistema WMS', rol: 'ADMIN_SISTEMA',
    accion: 'Evento de ejemplo', detalle: 'Detalle del evento', tipo: 'INFO',
  },
  movimientos: {
    fecha: new Date().toISOString(), sku: 'SKU-1001', ubicacion: 'A-01-03',
    tipo: 'ENTRADA', cantidad: 10, motivo: 'Recepción proveedor', usuario: 'Sistema WMS',
  },
};

export const CAMPOS_REQUERIDOS: Record<TablaImportable, string[]> = {
  pedidos: ['id_pedido', 'cliente', 'sku', 'cantidad'],
  skus: ['sku', 'nombre'],
  inventario: ['sku', 'ubicacion', 'cantidad_disponible'],
  devoluciones: ['id', 'pedido_id', 'cliente', 'sku', 'cantidad'],
};

// ─── HELPERS DE NORMALIZACIÓN ───────────────────────────────────────────────

const texto = (valor: unknown): string => {
  if (valor === null || valor === undefined) return '';
  return String(valor).trim();
};

const numero = (valor: unknown, defecto = 0): number => {
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  const limpio = texto(valor).replace(/\s/g, '');
  if (!limpio) return defecto;
  let normalizado = limpio;
  if (limpio.includes('.') && limpio.includes(',')) {
    normalizado = limpio.replace(/\./g, '').replace(',', '.');
  } else if (limpio.includes(',')) {
    normalizado = limpio.replace(',', '.');
  }
  const parsed = Number(normalizado);
  return Number.isFinite(parsed) ? parsed : defecto;
};

const booleano = (valor: unknown, defecto = true): boolean => {
  if (typeof valor === 'boolean') return valor;
  const limpio = texto(valor).toLowerCase();
  if (!limpio) return defecto;
  if (['true', '1', 'si', 'sí', 'activo', 'yes'].includes(limpio)) return true;
  if (['false', '0', 'no', 'inactivo'].includes(limpio)) return false;
  return defecto;
};

const claseAbc = (valor: unknown): 'A' | 'B' | 'C' => {
  const clase = texto(valor).toUpperCase();
  return clase === 'A' || clase === 'B' ? clase : 'C';
};

const valorCelda = (valor: unknown): string | number | boolean => {
  if (valor === null || valor === undefined) return '';
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'object') return JSON.stringify(valor);
  return valor as string | number | boolean;
};

export function serializarFila(fila: Record<string, unknown>): RowData {
  const salida: RowData = {};
  Object.entries(fila).forEach(([clave, valor]) => {
    salida[clave] = valorCelda(valor);
  });
  return salida;
}

// ─── VALIDACIÓN Y NORMALIZACIÓN DE IMPORTACIONES ───────────────────────────

export function normalizarFila(tabla: TablaImportable, fila: RowData): FilaNormalizada {
  const errors: { campo: string; mensaje: string }[] = [];
  const requerir = (campo: string) => {
    if (!texto(fila[campo])) errors.push({ campo, mensaje: `El campo "${campo}" es obligatorio.` });
  };

  if (tabla === 'skus') {
    requerir('sku');
    requerir('nombre');
    if (errors.length) return { errors };
    return {
      value: {
        sku: texto(fila.sku).toUpperCase(),
        nombre: texto(fila.nombre),
        clase_abc: claseAbc(fila.clase_abc),
        peso_kg: Math.max(0, numero(fila.peso_kg, 0)),
        valor_unitario: Math.max(0, numero(fila.valor_unitario, 0)),
        activo: booleano(fila.activo, true),
      },
      errors,
    };
  }

  if (tabla === 'inventario') {
    requerir('sku');
    requerir('ubicacion');
    const brutoCantidad = fila.cantidad_disponible ?? fila.cantidad;
    if (brutoCantidad === undefined || brutoCantidad === null || String(brutoCantidad).trim() === '') {
      errors.push({ campo: 'cantidad_disponible', mensaje: 'La cantidad disponible es obligatoria.' });
    }
    const cantidad = numero(brutoCantidad);
    if (cantidad < 0) errors.push({ campo: 'cantidad_disponible', mensaje: 'La cantidad no puede ser negativa.' });
    if (errors.length) return { errors };
    return {
      value: {
        sku: texto(fila.sku).toUpperCase(),
        descripcion: texto(fila.descripcion) || texto(fila.sku).toUpperCase(),
        ubicacion: texto(fila.ubicacion).toUpperCase(),
        lote: texto(fila.lote),
        cantidad_disponible: Math.floor(cantidad),
        clase_abc: claseAbc(fila.clase_abc),
      },
      errors,
    };
  }

  if (tabla === 'pedidos') {
    requerir('id_pedido');
    requerir('cliente');
    requerir('sku');
    const cantidad = numero(fila.cantidad ?? fila.total_unidades, 0);
    if (Math.floor(cantidad) < 1) errors.push({ campo: 'cantidad', mensaje: 'La cantidad debe ser mayor o igual a 1.' });
    if (errors.length) return { errors };
    return {
      value: {
        id_pedido: texto(fila.id_pedido).toUpperCase(),
        cliente: texto(fila.cliente),
        canal: texto(fila.canal) || 'tienda_propia',
        sku: texto(fila.sku).toUpperCase(),
        descripcion: texto(fila.descripcion) || texto(fila.sku).toUpperCase(),
        ubicacion: texto(fila.ubicacion) || 'A-01-01',
        cantidad: Math.floor(cantidad),
        prioridad: Math.min(3, Math.max(1, Math.floor(numero(fila.prioridad, 1)))),
        sla_horas: Math.max(1, Math.floor(numero(fila.sla_horas, 24))),
        estado: texto(fila.estado).toUpperCase() || 'NUEVO',
      },
      errors,
    };
  }

  // devoluciones
  requerir('id');
  requerir('pedido_id');
  requerir('cliente');
  requerir('sku');
  const cantidad = numero(fila.cantidad, 0);
  if (Math.floor(cantidad) < 1) errors.push({ campo: 'cantidad', mensaje: 'La cantidad debe ser mayor o igual a 1.' });
  if (errors.length) return { errors };
  return {
    value: {
      id: texto(fila.id).toUpperCase(),
      pedido_id: texto(fila.pedido_id).toUpperCase(),
      cliente: texto(fila.cliente),
      sku: texto(fila.sku).toUpperCase(),
      descripcion: texto(fila.descripcion) || texto(fila.sku).toUpperCase(),
      cantidad: Math.floor(cantidad),
      motivo: texto(fila.motivo) || 'Devolución importada',
      estado: texto(fila.estado).toUpperCase() || 'RECIBIDO',
      reingresada: Math.max(0, Math.floor(numero(fila.reingresada, 0))),
    },
    errors,
  };
}

// ─── MAPEO DEL ESTADO A CONJUNTOS DE DATOS ─────────────────────────────────

function contarPorEstado(state: DemoState) {
  const porEstado = (estado: string) => state.pedidos.filter(p => p.estado === estado).length;
  return {
    nuevos: porEstado('NUEVO') + porEstado('VALIDADO'),
    enOla: porEstado('EN_OLA'),
    picking: porEstado('PICKING'),
    packing: porEstado('PACKING'),
    listos: porEstado('LISTO_DESPACHO'),
    despachados: porEstado('DESPACHADO') + porEstado('ENTREGADO'),
    cancelados: porEstado('CANCELADO'),
    devueltos: porEstado('DEVUELTO'),
  };
}

export function construirFlujo(state: DemoState): FlujoOperativo {
  const c = contarPorEstado(state);
  return {
    pendientes: c.nuevos,
    enOla: c.enOla,
    picking: c.picking,
    packing: c.packing,
    listos: c.listos,
    despachados: c.despachados,
    cancelados: c.cancelados,
    total: state.pedidos.length,
  };
}

export function construirKpis(state: DemoState): KPISnapshot {
  const flujo = construirFlujo(state);
  const pickingCompletadas = state.picking.filter(t => t.estado === 'COMPLETADA').length;
  const packingCompletadas = state.packing.filter(t => t.estado === 'COMPLETADA').length;
  const enProceso = flujo.enOla + flujo.picking + flujo.packing;
  const stockBajo = state.inventario.filter(i => i.cantidad_disponible <= 5).length;
  const totalInventario = Math.max(1, state.inventario.length);
  const operarios = state.usuarios.filter(u => u.activo).length;

  const ciclos = state.pedidos
    .filter(p => ['LISTO_DESPACHO', 'DESPACHADO', 'ENTREGADO'].includes(p.estado))
    .map(p => (new Date(p.updated_at).getTime() - new Date(p.fecha_creacion).getTime()) / 3_600_000)
    .filter(horas => Number.isFinite(horas) && horas >= 0.2);
  const cicloPromedio = ciclos.length > 0
    ? ciclos.reduce((total, horas) => total + horas, 0) / ciclos.length
    : 1.31;

  const pedidoPerfecto = Math.max(
    90,
    Math.min(99.9, 98.5 - state.devoluciones.length * 0.35 + packingCompletadas * 0.02),
  );
  const productividad = Math.min(30, 15.6 + pickingCompletadas * 0.05);
  const utilizacionPacking = Math.min(99, 55 + (flujo.packing + flujo.listos) * 4.5);

  return {
    timestamp: new Date().toISOString(),
    ciclo_promedio_horas: Number(Math.min(6, cicloPromedio).toFixed(2)),
    pedido_perfecto_pct: Number(pedidoPerfecto.toFixed(1)),
    productividad_picking: Number(productividad.toFixed(1)),
    personal_normal: Math.max(8, operarios + 17),
    personal_pico: Math.max(12, operarios + 38),
    capacidad_pedidos_dia: 1444 + (packingCompletadas - 6) * 3,
    eficiencia_flujo_pct: Number(Math.min(15, 9 + enProceso * 0.05).toFixed(1)),
    wip_promedio: Math.max(80, Math.min(577, 160 + enProceso * 14)),
    reingreso_devoluciones_dias: 1,
    quiebres_picking_pct: Number(((stockBajo / totalInventario) * 100).toFixed(1)),
    utilizacion_restriccion_pct: Number(utilizacionPacking.toFixed(1)),
    disponibilidad_wms_pct: 99.95,
  };
}

export function construirHistorico(kpis: KPISnapshot, dias: number): PuntoKPI[] {
  const total = Math.max(1, Math.min(120, dias));
  const puntos: PuntoKPI[] = [];
  for (let i = total - 1; i >= 0; i -= 1) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() - i);
    const onda = Math.sin(i * 1.4);
    const ondaSuave = Math.cos(i * 0.7);
    puntos.push({
      fecha: fecha.toISOString().slice(0, 10),
      ciclo_promedio_horas: Number(Math.max(0.7, kpis.ciclo_promedio_horas * (1 + onda * 0.04)).toFixed(2)),
      pedido_perfecto_pct: Number(Math.max(90, Math.min(100, kpis.pedido_perfecto_pct + ondaSuave * 0.4)).toFixed(1)),
      productividad_picking: Number(Math.max(8, kpis.productividad_picking + onda * 0.6).toFixed(1)),
      capacidad_pedidos_dia: Math.round(kpis.capacidad_pedidos_dia + ondaSuave * 18),
      wip_promedio: Math.round(Math.max(80, kpis.wip_promedio + onda * 12)),
      eficiencia_flujo_pct: Number(Math.max(4, kpis.eficiencia_flujo_pct + ondaSuave * 0.3).toFixed(1)),
    });
  }
  return puntos;
}

export function construirCuellos(state: DemoState, kpis: KPISnapshot): AnalisisCuelloBotella[] {
  const flujo = construirFlujo(state);
  const pickingPendiente = state.picking.filter(t => t.estado !== 'COMPLETADA').length;
  const packingPendiente = state.packing.filter(t => t.estado !== 'COMPLETADA').length;

  const fila = (
    recurso: string,
    capacidad: number,
    demanda: number,
    esRestriccion: boolean,
  ): AnalisisCuelloBotella => ({
    recurso,
    capacidad_actual: capacidad,
    demanda_actual: demanda,
    utilizacion_pct: Number(Math.min(99, (demanda / Math.max(1, capacidad)) * 100).toFixed(1)),
    es_restriccion: esRestriccion,
    tendencia: 'ESTABLE',
    proyeccion_7dias: Math.round(demanda * 1.08),
  });

  const cuellos = [
    fila('Packing Integrado', kpis.capacidad_pedidos_dia, 1140 + packingPendiente * 26, true),
    fila('Picking por Lotes ABC', 1517, 1080 + pickingPendiente * 18, false),
    fila('Despacho y Manifiestos', 2100, 900 + flujo.listos * 30, false),
  ];
  return cuellos;
}

export function construirRecursos(state: DemoState): UtilizacionRecurso[] {
  const pendientesPicker = new Map<string, number>();
  state.picking.forEach(t => {
    if (!t.picker_id || t.estado === 'COMPLETADA') return;
    pendientesPicker.set(t.picker_id, (pendientesPicker.get(t.picker_id) ?? 0) + 1);
  });
  const pendientesPacker = new Map<string, number>();
  state.packing.forEach(t => {
    if (!t.packer_id || t.estado === 'COMPLETADA') return;
    pendientesPacker.set(t.packer_id, (pendientesPacker.get(t.packer_id) ?? 0) + 1);
  });

  const pickers = state.usuarios.filter(u => u.rol === 'PICKER');
  const packers = state.usuarios.filter(u => u.rol === 'PACKER');

  const construir = (
    usuarios: typeof pickers,
    tipo: 'PICKER' | 'PACKER',
    pendientes: Map<string, number>,
  ): UtilizacionRecurso[] => usuarios.map(usuario => {
    const tareas = pendientes.get(usuario.id_usuario) ?? pendientes.get(usuario.id) ?? 0;
    const utilizacion = Math.min(99, 35 + tareas * 12);
    return {
      recurso_id: usuario.id_usuario,
      recurso_tipo: tipo,
      nombre: usuario.nombre,
      utilizacion_pct: utilizacion,
      estado: utilizacion > 90 ? 'SOBRECARGA' : utilizacion > 55 ? 'OCUPADO' : 'LIBRE',
      tareas_pendientes: tareas,
    };
  });

  return [
    ...construir(pickers, 'PICKER', pendientesPicker),
    ...construir(packers, 'PACKER', pendientesPacker),
  ];
}

export function construirPedidosRiesgo(state: DemoState): Pedido[] {
  const limite = Date.now() + 8 * 3_600_000;
  return state.pedidos
    .filter(p => !['DESPACHADO', 'ENTREGADO', 'CANCELADO', 'DEVUELTO'].includes(p.estado))
    .filter(p => {
      const promesa = new Date(p.fecha_promesa).getTime();
      return Number.isFinite(promesa) && promesa <= limite;
    })
    .sort((a, b) => new Date(a.fecha_promesa).getTime() - new Date(b.fecha_promesa).getTime())
    .slice(0, 10);
}

export function construirAlertas(state: DemoState): Alerta[] {
  const alertas: Alerta[] = [];
  const ahora = new Date().toISOString();
  const stockBajo = state.inventario.filter(i => i.cantidad_disponible <= 5);
  const riesgo = construirPedidosRiesgo(state);
  const packingPendiente = state.packing.filter(t => t.estado !== 'COMPLETADA').length;

  if (riesgo.length > 0) {
    alertas.push({
      id: 'alerta-sla',
      tipo: 'WARNING',
      mensaje: `${riesgo.length} pedido(s) con promesa de entrega en las próximas 8 horas.`,
      recurso: 'Pedidos',
      timestamp: ahora,
      leida: false,
    });
  }
  if (stockBajo.length > 0) {
    alertas.push({
      id: 'alerta-stock',
      tipo: 'CRITICAL',
      mensaje: `${stockBajo.length} SKU(s) con stock disponible igual o inferior a 5 unidades.`,
      recurso: 'Inventario',
      timestamp: ahora,
      leida: false,
    });
  }
  if (packingPendiente > 0) {
    alertas.push({
      id: 'alerta-packing',
      tipo: 'INFO',
      mensaje: `${packingPendiente} tarea(s) de packing pendientes en las estaciones.`,
      recurso: 'Packing',
      timestamp: new Date(Date.now() - 300_000).toISOString(),
      leida: true,
    });
  }
  if (alertas.length === 0) {
    alertas.push({
      id: 'alerta-ok',
      tipo: 'INFO',
      mensaje: 'Operación estable: sin riesgos de SLA ni quiebres de stock relevantes.',
      recurso: 'Sistema',
      timestamp: ahora,
      leida: true,
    });
  }
  return alertas;
}

export function construirDashboard(state: DemoState): DashboardLocal {
  const kpis = construirKpis(state);
  return {
    kpis_actuales: kpis,
    kpis_historicos_7d: construirHistorico(kpis, 7),
    cuellos_botella: construirCuellos(state, kpis),
    alertas_activas: construirAlertas(state),
    pedidos_riesgo_sla: construirPedidosRiesgo(state),
    utilizacion_recursos: construirRecursos(state),
  };
}

export function construirEventosProceso(state: DemoState) {
  return state.eventos.map((evento, indice) => ({
    id: evento.id,
    id_proceso: evento.pedido_id ?? `SISTEMA-${evento.id}`,
    tipo_evento: evento.accion,
    timestamp: evento.fecha,
    recurso: evento.usuario,
    duracion_seg: 45 + (indice % 6) * 25,
    metadata_json: { detalle: evento.detalle, rol: evento.rol },
  }));
}

// ─── CONJUNTOS DE DATOS PARA EXPORTACIÓN ───────────────────────────────────

type MapeadorTabla = (state: DemoState) => RowData[];

const MAPEADORES: Record<string, MapeadorTabla> = {
  pedidos: state => state.pedidos.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  skus: state => state.skus.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  ubicaciones: state => {
    const mapa = new Map<string, RowData>();
    state.inventario.forEach(item => {
      mapa.set(item.ubicacion, {
        ubicacion: item.ubicacion,
        sku: item.sku,
        descripcion: item.descripcion,
        cantidad_disponible: item.cantidad_disponible,
        clase_abc: item.clase_abc,
      });
    });
    return Array.from(mapa.values());
  },
  inventario: state => state.inventario.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  olas: state => state.olas.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  picking_tareas: state => state.picking.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  packing_tareas: state => state.packing.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  manifiestos: state => state.manifiestos.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  devoluciones: state => state.devoluciones.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  usuarios: state => state.usuarios.map(({ password_demo, ...resto }) => {
    void password_demo;
    return serializarFila(resto as unknown as Record<string, unknown>);
  }),
  canales: state => state.canales.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  transportadoras: state => state.transportadoras.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  eventos_proceso: state => state.eventos.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
  movimientos: state => state.movimientos.map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
};

export function construirDatasets(state: DemoState, tablas: string[]): DataSets {
  const datasets: DataSets = {};
  tablas.forEach(tabla => {
    const mapeador = MAPEADORES[tabla];
    if (mapeador) datasets[tabla] = mapeador(state);
  });
  return datasets;
}

export function construirReporteEjecutivo(state: DemoState): DataSets {
  const kpis = construirKpis(state);
  const flujo = construirFlujo(state);
  const cuellos = construirCuellos(state, kpis);
  const recursos = construirRecursos(state);
  const historico = construirHistorico(kpis, 30);

  return {
    resumen_kpis: [serializarFila(kpis as unknown as Record<string, unknown>)],
    flujo_operativo: [serializarFila(flujo as unknown as Record<string, unknown>)],
    historico_30d: historico.map(punto => serializarFila(punto as unknown as Record<string, unknown>)),
    cuellos_botella: cuellos.map(cuello => serializarFila(cuello as unknown as Record<string, unknown>)),
    utilizacion_recursos: recursos.map(recurso => serializarFila(recurso as unknown as Record<string, unknown>)),
    pedidos: MAPEADORES.pedidos(state),
    picking_tareas: MAPEADORES.picking_tareas(state),
    packing_tareas: MAPEADORES.packing_tareas(state),
    inventario: MAPEADORES.inventario(state),
    devoluciones: MAPEADORES.devoluciones(state),
  };
}

export type TipoReporte =
  | 'KPIS_DIARIOS' | 'CUELLO_BOTELLA' | 'PRODUCTIVIDAD'
  | 'CALIDAD' | 'INVENTARIO' | 'DEVOLUCIONES' | 'PERSONALIZADO';

export function construirReportePorTipo(state: DemoState, tipo: TipoReporte): DataSets {
  switch (tipo) {
    case 'CUELLO_BOTELLA': {
      const kpis = construirKpis(state);
      return {
        cuellos_botella: construirCuellos(state, kpis)
          .map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
        resumen_kpis: [serializarFila(kpis as unknown as Record<string, unknown>)],
      };
    }
    case 'PRODUCTIVIDAD':
      return {
        picking_tareas: MAPEADORES.picking_tareas(state),
        packing_tareas: MAPEADORES.packing_tareas(state),
        utilizacion_recursos: construirRecursos(state)
          .map(fila => serializarFila(fila as unknown as Record<string, unknown>)),
      };
    case 'CALIDAD':
      return {
        pedidos: MAPEADORES.pedidos(state),
        devoluciones: MAPEADORES.devoluciones(state),
        resumen_kpis: [serializarFila(construirKpis(state) as unknown as Record<string, unknown>)],
      };
    case 'INVENTARIO':
      return { inventario: MAPEADORES.inventario(state), movimientos: MAPEADORES.movimientos(state) };
    case 'DEVOLUCIONES':
      return { devoluciones: MAPEADORES.devoluciones(state) };
    case 'PERSONALIZADO':
      return construirReporteEjecutivo(state);
    case 'KPIS_DIARIOS':
    default:
      return construirReporteEjecutivo(state);
  }
}
