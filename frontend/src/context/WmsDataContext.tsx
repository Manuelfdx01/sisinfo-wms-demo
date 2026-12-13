// ============================================================================
// WMS DATA CONTEXT - Datos demo compartidos entre roles
// Simula el flujo real: Coordinador crea ola -> Picker prepara ->
// Packer empaca -> Coordinador despacha. Todo queda en una bitácora común.
// ============================================================================

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { toast } from 'react-hot-toast';
import type { Pedido, PedidoEstado, UserRole, Usuario, UbicacionZona } from '../types';
import { hasPermission } from '../types';
import { useAuth } from './AuthContext';
import { DEMO_API_ENABLED, demoService } from '../services/api';
import type { DemoStateResponse } from '../services/api';
import { normalizarFila } from '../utils/wmsAnalytics';
import type { ModoImportacion, TablaImportable } from '../utils/wmsAnalytics';

export type OlaTipoSlaDemo = 'MISMO_DIA' | 'ESTANDAR' | 'PROGRAMADA';

export interface PickingTareaDemo {
  id: string;
  pedido_id: string;
  cliente: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  ubicacion: string;
  estado: 'PENDIENTE' | 'ASIGNADA' | 'EN_PROGRESO' | 'COMPLETADA';
  picker_id?: string;
  picker_nombre?: string;
  ola_id?: string;
  creada: string;
  completada?: string;
}

export interface PackingTareaDemo {
  id: string;
  pedido_id: string;
  cliente: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  estacion: string;
  estado: 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA';
  packer_id?: string;
  packer_nombre?: string;
  creada: string;
  completada?: string;
}

export interface OlaDemo {
  id: string;
  tipo_sla: OlaTipoSlaDemo;
  estado: 'ABIERTA' | 'EN_PROCESO' | 'COMPLETADA';
  pedido_ids: string[];
  total_pedidos: number;
  creada: string;
  creador: string;
}

export interface ManifiestoDemo {
  id: string;
  transportadora: string;
  pedido_ids: string[];
  estado: 'ABIERTO' | 'DESPACHADO';
  creado: string;
  creador: string;
}

// ─── USUARIOS DEMO (RBAC) ─────────────────────────────────────────────────

export interface UsuarioDemo extends Usuario {
  password_demo: string;
}

export interface NuevoUsuarioDemo {
  nombre: string;
  email: string;
  rol: UserRole;
  zona_asignada?: UbicacionZona | 'TODAS';
  password?: string;
  activo?: boolean;
}

// ─── INVENTARIO ───────────────────────────────────────────────────────────

export interface InventarioDemo {
  id: string;
  sku: string;
  descripcion: string;
  ubicacion: string;
  lote: string;
  cantidad_disponible: number;
  cantidad_reservada: number;
  cantidad_bloqueada: number;
  clase_abc: 'A' | 'B' | 'C';
  actualizado: string;
}

export interface NuevoInventarioDemo {
  sku: string;
  descripcion: string;
  ubicacion: string;
  lote?: string;
  cantidad: number;
  clase_abc: 'A' | 'B' | 'C';
}

export interface MovimientoDemo {
  id: string;
  fecha: string;
  sku: string;
  ubicacion: string;
  tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'REINGRESO';
  cantidad: number;
  motivo: string;
  usuario: string;
}

// ─── DEVOLUCIONES ─────────────────────────────────────────────────────────

export type DevolucionEstadoDemo =
  | 'RECIBIDO'
  | 'EN_INSPECCION'
  | 'REINGRESADO'
  | 'REPROCESO'
  | 'MERMA'
  | 'DONACION';

export interface DevolucionDemo {
  id: string;
  pedido_id: string;
  cliente: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  motivo: string;
  estado: DevolucionEstadoDemo;
  fecha: string;
  inspector?: string;
  reingresada: number;
}

export interface NuevaDevolucionDemo {
  pedido_id: string;
  cliente: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  motivo: string;
}

// ─── MAESTROS ─────────────────────────────────────────────────────────────

export interface SKUDemo {
  id: string;
  sku: string;
  nombre: string;
  clase_abc: 'A' | 'B' | 'C';
  peso_kg: number;
  valor_unitario: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface NuevoSKUDemo {
  sku: string;
  nombre: string;
  clase_abc: 'A' | 'B' | 'C';
  peso_kg: number;
  valor_unitario: number;
  activo?: boolean;
}

export interface CanalDemo {
  id: string;
  nombre: string;
  tipo: 'MARKETPLACE' | 'TIENDA_PROPIA' | 'OMS' | 'ERP';
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface NuevoCanalDemo {
  nombre: string;
  tipo: CanalDemo['tipo'];
  activo?: boolean;
}

export interface TransportadoraDemo {
  id: string;
  nombre: string;
  servicios: string[];
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface NuevoTransportadoraDemo {
  nombre: string;
  servicios: string[];
  activo?: boolean;
}

// ─── CONFIGURACIÓN DEMO ───────────────────────────────────────────────────

export interface ConfigDemo {
  empresa: string;
  umbralSlaHoras: number;
  umbralUtilizacion: number;
  autoOlas: boolean;
  notificacionesEmail: boolean;
  modoMantenimiento: boolean;
  reglas_activas: Record<string, boolean>;
}

export type NuevoPedidoDemo = {
  cliente: string;
  canal: string;
  sku: string;
  descripcion: string;
  cantidad: number;
  prioridad: number;
  sla_horas: number;
};

export type EventoTipoDemo = 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER';

export interface EventoDemo {
  id: string;
  fecha: string;
  usuario: string;
  rol: UserRole;
  accion: string;
  detalle: string;
  tipo: EventoTipoDemo;
  pedido_id?: string;
}

export interface DemoState {
  version: number;
  pedidos: Pedido[];
  picking: PickingTareaDemo[];
  packing: PackingTareaDemo[];
  olas: OlaDemo[];
  manifiestos: ManifiestoDemo[];
  eventos: EventoDemo[];
  usuarios: UsuarioDemo[];
  inventario: InventarioDemo[];
  movimientos: MovimientoDemo[];
  devoluciones: DevolucionDemo[];
  skus: SKUDemo[];
  canales: CanalDemo[];
  transportadoras: TransportadoraDemo[];
  config: ConfigDemo;
}

interface ActionResult {
  ok: boolean;
  message: string;
}

export interface ImportacionDemoResultado {
  ok: boolean;
  message: string;
  exitosos: number;
  fallidos: number;
  errores: { fila: number; campo: string; mensaje: string }[];
}

export type ConexionDemo = 'LOCAL' | 'CONECTANDO' | 'CONECTADO' | 'ERROR';

interface WmsDataContextType extends DemoState {
  conexion: ConexionDemo;
  sincronizarAhora: () => Promise<void>;
  crearOla: (pedidoIds: string[], tipoSla?: OlaTipoSlaDemo) => ActionResult;
  iniciarPicking: (tareaId: string) => void;
  completarPicking: (tareaId: string) => void;
  completarPacking: (tareaId: string) => void;
  crearManifiesto: (transportadora: string) => ActionResult;
  cancelarPedidos: (pedidoIds: string[]) => ActionResult;
  crearPedido: (input: NuevoPedidoDemo) => ActionResult;

  crearUsuario: (input: NuevoUsuarioDemo) => ActionResult;
  actualizarUsuario: (id: string, cambios: Partial<NuevoUsuarioDemo>) => ActionResult;
  eliminarUsuario: (id: string) => ActionResult;

  crearSKU: (input: NuevoSKUDemo) => ActionResult;
  actualizarSKU: (id: string, cambios: Partial<NuevoSKUDemo>) => ActionResult;
  eliminarSKU: (id: string) => ActionResult;

  crearCanal: (input: NuevoCanalDemo) => ActionResult;
  actualizarCanal: (id: string, cambios: Partial<NuevoCanalDemo>) => ActionResult;
  eliminarCanal: (id: string) => ActionResult;

  crearTransportadora: (input: NuevoTransportadoraDemo) => ActionResult;
  actualizarTransportadora: (id: string, cambios: Partial<NuevoTransportadoraDemo>) => ActionResult;
  eliminarTransportadora: (id: string) => ActionResult;

  crearInventario: (input: NuevoInventarioDemo) => ActionResult;
  ajustarInventario: (id: string, delta: number, motivo?: string) => ActionResult;
  eliminarInventario: (id: string) => ActionResult;

  crearDevolucion: (input: NuevaDevolucionDemo) => ActionResult;
  triarDevolucion: (id: string, decision: Exclude<DevolucionEstadoDemo, 'RECIBIDO' | 'EN_INSPECCION'>, reingresar: boolean) => ActionResult;
  eliminarDevolucion: (id: string) => ActionResult;

  importarDatos: (
    tabla: TablaImportable,
    filas: Record<string, unknown>[],
    modo: ModoImportacion,
  ) => ImportacionDemoResultado;

  actualizarConfig: (cambios: Partial<ConfigDemo>) => void;
  resetDemo: () => void;
}

const STORAGE_KEY = 'wms_demo_state_v1';
const DATA_VERSION = 2;
const WmsDataContext = createContext<WmsDataContextType | undefined>(undefined);

// ─── CATÁLOGOS DEMO ───────────────────────────────────────────────────────

const CANALES = [
  { id: 'mercado_libre', label: 'Mercado Libre', prefijo: 'ML' },
  { id: 'amazon', label: 'Amazon', prefijo: 'AMZ' },
  { id: 'tienda_propia', label: 'Tienda Propia', prefijo: 'WEB' },
  { id: 'shopify', label: 'Shopify', prefijo: 'SHP' },
];

const PRODUCTOS = [
  { sku: 'SKU-1001', descripcion: 'Audífonos Bluetooth Pro', ubicacion: 'A-01-03' },
  { sku: 'SKU-1002', descripcion: 'Teclado mecánico RGB', ubicacion: 'A-02-01' },
  { sku: 'SKU-1003', descripcion: 'Mouse inalámbrico ergonómico', ubicacion: 'B-01-04' },
  { sku: 'SKU-1004', descripcion: 'Smartwatch deportivo', ubicacion: 'B-03-02' },
  { sku: 'SKU-1005', descripcion: 'Cargador USB-C 65W', ubicacion: 'C-01-01' },
  { sku: 'SKU-1006', descripcion: 'Cámara web Full HD', ubicacion: 'C-02-05' },
  { sku: 'SKU-1007', descripcion: 'Parlante portátil', ubicacion: 'A-04-02' },
  { sku: 'SKU-1008', descripcion: 'Hub USB 7 puertos', ubicacion: 'D-01-03' },
];

const CLIENTES = [
  'María González', 'Andrés Pérez', 'Camila Rojas', 'Jorge Díaz',
  'Laura Gómez', 'Santiago Ruiz', 'Valentina Mora', 'Felipe Castro',
  'Daniela Vargas', 'Sebastián Herrera', 'Paula Jiménez', 'Ricardo León',
];

const PICKERS = [
  { id: 'picker1', nombre: 'Juan Picker' },
  { id: 'picker2', nombre: 'María Pickett' },
];

const PACKERS = [
  { id: 'packer1', nombre: 'Pedro Packer' },
  { id: 'packer2', nombre: 'Laura Packer' },
];

export const TRANSPORTADORAS_DEMO = ['Servientrega', 'Coordinadora', 'Envía', 'Interrapidísimo'];

const ahora = () => new Date().toISOString();
let secuenciaPedidoImport = 0;
const horasAtras = (horas: number) => new Date(Date.now() - horas * 3600_000).toISOString();
const horasAdelante = (horas: number) => new Date(Date.now() + horas * 3600_000).toISOString();

function eventoTipo(tipo: EventoTipoDemo) {
  return tipo;
}

const esRolAdmin = (rol: UserRole) => rol === 'ADMIN_WMS' || rol === 'ADMIN_SISTEMA';

interface Actor {
  usuario: string;
  rol: UserRole;
  id_usuario: string;
}

function agregarEvento(
  state: DemoState,
  actor: Actor,
  accion: string,
  detalle: string,
  tipo: EventoTipoDemo = 'INFO',
  pedido_id?: string,
): DemoState {
  return {
    ...state,
    eventos: [
      {
        id: `EV-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        fecha: ahora(),
        usuario: actor.usuario,
        rol: actor.rol,
        accion,
        detalle,
        tipo,
        pedido_id,
      },
      ...state.eventos,
    ].slice(0, 200),
  };
}

// ─── GENERACIÓN DE DATOS SEMILLA ──────────────────────────────────────────

function usuarioSeed(
  n: number,
  nombre: string,
  email: string,
  rol: UserRole,
  zona: UbicacionZona | 'TODAS' = 'TODAS',
): UsuarioDemo {
  return {
    id: `usr-${String(n).padStart(3, '0')}`,
    id_usuario: `USR-${String(n).padStart(3, '0')}`,
    email,
    nombre,
    rol,
    zona_asignada: zona,
    activo: true,
    auth_provider: 'KEYCLOAK',
    ultimo_acceso: horasAtras(n % 6),
    password_demo: 'demo123',
    created_at: horasAtras(24 * 30),
    updated_at: horasAtras(n),
  };
}

const SKU_SEED: Array<{
  sku: string;
  nombre: string;
  clase_abc: 'A' | 'B' | 'C';
  peso_kg: number;
  valor_unitario: number;
}> = [
  { sku: 'SKU-1001', nombre: 'Audífonos Bluetooth Pro', clase_abc: 'A', peso_kg: 0.25, valor_unitario: 129900 },
  { sku: 'SKU-1002', nombre: 'Teclado mecánico RGB', clase_abc: 'A', peso_kg: 0.9, valor_unitario: 189900 },
  { sku: 'SKU-1003', nombre: 'Mouse inalámbrico ergonómico', clase_abc: 'B', peso_kg: 0.12, valor_unitario: 79900 },
  { sku: 'SKU-1004', nombre: 'Smartwatch deportivo', clase_abc: 'B', peso_kg: 0.08, valor_unitario: 249900 },
  { sku: 'SKU-1005', nombre: 'Cargador USB-C 65W', clase_abc: 'C', peso_kg: 0.15, valor_unitario: 69900 },
  { sku: 'SKU-1006', nombre: 'Cámara web Full HD', clase_abc: 'C', peso_kg: 0.2, valor_unitario: 159900 },
  { sku: 'SKU-1007', nombre: 'Parlante portátil', clase_abc: 'A', peso_kg: 0.45, valor_unitario: 199900 },
  { sku: 'SKU-1008', nombre: 'Hub USB 7 puertos', clase_abc: 'B', peso_kg: 0.18, valor_unitario: 89900 },
];

const CONFIG_SEED: ConfigDemo = {
  empresa: 'WMS E-commerce Demo - UNAL',
  umbralSlaHoras: 4,
  umbralUtilizacion: 90,
  autoOlas: true,
  notificacionesEmail: true,
  modoMantenimiento: false,
  reglas_activas: {
    SKU_EXISTE: true,
    STOCK_DISPONIBLE: true,
    DIRECCION_COMPLETA: true,
    FORMATO_EAN: true,
    FK_EXISTS: true,
  },
};

function crearEstadoInicial(): DemoState {
  const pedidos: Pedido[] = [];
  const picking: PickingTareaDemo[] = [];
  const packing: PackingTareaDemo[] = [];
  const olas: OlaDemo[] = [];
  const manifiestos: ManifiestoDemo[] = [];

  const usuarios: UsuarioDemo[] = [
    usuarioSeed(1, 'Carlos Méndez', 'coord.operaciones@empresa.com', 'COORDINADOR_OLAS'),
    usuarioSeed(2, 'Administrador WMS', 'admin.wms@empresa.com', 'ADMIN_WMS'),
    usuarioSeed(3, 'Ana Analista', 'analista.datos@empresa.com', 'ANALISTA_DATOS'),
    usuarioSeed(4, 'Juan Picker', 'picker1@empresa.com', 'PICKER', 'PICKING_A'),
    usuarioSeed(5, 'Pedro Packer', 'packer1@empresa.com', 'PACKER', 'DESPACHO'),
    usuarioSeed(6, 'María Pickett', 'picker2@empresa.com', 'PICKER', 'PICKING_B'),
    usuarioSeed(7, 'Laura Packer', 'packer2@empresa.com', 'PACKER', 'DESPACHO'),
    usuarioSeed(8, 'Coordinador Inbound', 'coord.inbound@empresa.com', 'COORDINADOR_INBOUND', 'RECEPCION'),
    usuarioSeed(9, 'Coordinador Almacenamiento', 'coord.almacen@empresa.com', 'COORDINADOR_ALMACENAMIENTO', 'PICKING_A'),
    usuarioSeed(10, 'Coordinador Outbound', 'coord.outbound@empresa.com', 'COORDINADOR_OUTBOUND', 'DESPACHO'),
    usuarioSeed(11, 'Coordinador Devoluciones', 'coord.devoluciones@empresa.com', 'COORDINADOR_DEVOLUCIONES', 'DEVOLUCIONES'),
    usuarioSeed(12, 'Administrador Sistema', 'admin.sistema@empresa.com', 'ADMIN_SISTEMA'),
  ];

  const skus: SKUDemo[] = SKU_SEED.map((s, i) => ({
    id: `sku-${String(i + 1).padStart(3, '0')}`,
    sku: s.sku,
    nombre: s.nombre,
    clase_abc: s.clase_abc,
    peso_kg: s.peso_kg,
    valor_unitario: s.valor_unitario,
    activo: true,
    created_at: horasAtras(24 * 20),
    updated_at: horasAtras(i),
  }));

  const canales: CanalDemo[] = CANALES.map((c, i) => ({
    id: `can-${String(i + 1).padStart(3, '0')}`,
    nombre: c.label,
    tipo: c.id === 'tienda_propia' ? 'TIENDA_PROPIA' : 'MARKETPLACE',
    activo: true,
    created_at: horasAtras(24 * 25),
    updated_at: horasAtras(i),
  }));

  const transportadoras: TransportadoraDemo[] = TRANSPORTADORAS_DEMO.map((nombre, i) => ({
    id: `tra-${String(i + 1).padStart(3, '0')}`,
    nombre,
    servicios: i === 0 ? ['EXPRESS_24H', 'ESTANDAR_48H'] : i === 3 ? ['ECONOMICO'] : ['ESTANDAR_48H'],
    activo: true,
    created_at: horasAtras(24 * 25),
    updated_at: horasAtras(i),
  }));

  const cantidades = [120, 85, 42, 18, 9, 64, 32, 12];
  const reservadas = [12, 8, 4, 2, 1, 6, 3, 1];
  const bloqueadas = [0, 0, 1, 0, 0, 0, 0, 0];
  const inventario: InventarioDemo[] = PRODUCTOS.map((p, i) => ({
    id: `inv-${String(i + 1).padStart(3, '0')}`,
    sku: p.sku,
    descripcion: p.descripcion,
    ubicacion: p.ubicacion,
    lote: `L-2026-${String(100 + i)}`,
    cantidad_disponible: cantidades[i],
    cantidad_reservada: reservadas[i],
    cantidad_bloqueada: bloqueadas[i],
    clase_abc: SKU_SEED[i]?.clase_abc ?? 'C',
    actualizado: horasAtras(i * 0.7),
  }));

  const movimientos: MovimientoDemo[] = [
    { id: 'MOV-001', fecha: horasAtras(6), sku: 'SKU-1001', ubicacion: 'A-01-03', tipo: 'ENTRADA', cantidad: 50, motivo: 'Recepción proveedor', usuario: 'Coordinador Inbound' },
    { id: 'MOV-002', fecha: horasAtras(5), sku: 'SKU-1002', ubicacion: 'A-02-01', tipo: 'SALIDA', cantidad: 12, motivo: 'Reserva para ola OLA-2026-1002', usuario: 'Sistema WMS' },
    { id: 'MOV-003', fecha: horasAtras(4), sku: 'SKU-1003', ubicacion: 'B-01-04', tipo: 'AJUSTE', cantidad: -2, motivo: 'Conteo cíclico', usuario: 'Coordinador Almacenamiento' },
    { id: 'MOV-004', fecha: horasAtras(3), sku: 'SKU-1004', ubicacion: 'B-03-02', tipo: 'SALIDA', cantidad: 8, motivo: 'Picking completado', usuario: 'Juan Picker' },
    { id: 'MOV-005', fecha: horasAtras(2), sku: 'SKU-1005', ubicacion: 'C-01-01', tipo: 'ENTRADA', cantidad: 30, motivo: 'Reabastecimiento', usuario: 'Sistema WMS' },
    { id: 'MOV-006', fecha: horasAtras(1), sku: 'SKU-1003', ubicacion: 'B-01-04', tipo: 'REINGRESO', cantidad: 2, motivo: 'Devolución RMA-2026-0003', usuario: 'Coordinador Devoluciones' },
  ];

  const devoluciones: DevolucionDemo[] = [
    { id: 'RMA-2026-0001', pedido_id: 'PED-2026-0001', cliente: 'María González', sku: 'SKU-1001', descripcion: 'Audífonos Bluetooth Pro', cantidad: 1, motivo: 'Producto defectuoso', estado: 'RECIBIDO', fecha: horasAtras(5), reingresada: 0 },
    { id: 'RMA-2026-0002', pedido_id: 'PED-2026-0002', cliente: 'Andrés Pérez', sku: 'SKU-1002', descripcion: 'Teclado mecánico RGB', cantidad: 1, motivo: 'No era lo esperado', estado: 'EN_INSPECCION', fecha: horasAtras(3), reingresada: 0 },
    { id: 'RMA-2026-0003', pedido_id: 'PED-2026-0003', cliente: 'Camila Rojas', sku: 'SKU-1003', descripcion: 'Mouse inalámbrico ergonómico', cantidad: 2, motivo: 'Empaque dañado', estado: 'REINGRESADO', fecha: horasAtras(26), inspector: 'Coordinador Devoluciones', reingresada: 2 },
    { id: 'RMA-2026-0004', pedido_id: 'PED-2026-0004', cliente: 'Jorge Díaz', sku: 'SKU-1004', descripcion: 'Smartwatch deportivo', cantidad: 1, motivo: 'Falla de fábrica', estado: 'MERMA', fecha: horasAtras(48), inspector: 'Coordinador Devoluciones', reingresada: 0 },
    { id: 'RMA-2026-0005', pedido_id: 'PED-2026-0005', cliente: 'Laura Gómez', sku: 'SKU-1005', descripcion: 'Cargador USB-C 65W', cantidad: 1, motivo: 'Producto incompleto', estado: 'REPROCESO', fecha: horasAtras(12), inspector: 'Coordinador Devoluciones', reingresada: 0 },
  ];

  const config: ConfigDemo = {
    ...CONFIG_SEED,
    reglas_activas: { ...CONFIG_SEED.reglas_activas },
  };

  const plan: Array<{ estado: PedidoEstado; cantidad: number }> = [
    { estado: 'NUEVO', cantidad: 8 },
    { estado: 'EN_OLA', cantidad: 4 },
    { estado: 'PICKING', cantidad: 3 },
    { estado: 'PACKING', cantidad: 3 },
    { estado: 'LISTO_DESPACHO', cantidad: 3 },
    { estado: 'DESPACHADO', cantidad: 3 },
  ];

  let indice = 0;

  plan.forEach(({ estado, cantidad }) => {
    for (let j = 0; j < cantidad; j += 1) {
      indice += 1;
      const canal = CANALES[indice % CANALES.length];
      const producto = PRODUCTOS[indice % PRODUCTOS.length];
      const cliente = CLIENTES[indice % CLIENTES.length];
      const unidades = 1 + (indice % 4);
      const id = `PED-2026-${String(indice).padStart(4, '0')}`;
      const creado = horasAtras(2 + indice * 0.35);

      pedidos.push({
        id: `ped-${String(indice).padStart(4, '0')}`,
        id_pedido: id,
        id_canal: canal.id,
        id_cliente: `CLI-${String(1000 + indice)}`,
        canal_pedido_id: `${canal.prefijo}-2026-${String(700000 + indice)}`,
        fecha_creacion: creado,
        fecha_promesa: horasAdelante(2 + (indice % 7)),
        sla_horas: 24,
        estado,
        prioridad: 1 + (indice % 3),
        total_lineas: 1 + (indice % 3),
        total_unidades: unidades,
        valor_total: 39900 + (indice % 6) * 25750,
        metadata_json: {
          cliente,
          canal_label: canal.label,
          sku: producto.sku,
          descripcion: producto.descripcion,
          ubicacion: producto.ubicacion,
        },
        created_at: creado,
        updated_at: creado,
      });
    }
  });

  const porEstado = (estado: PedidoEstado) => pedidos.filter(p => p.estado === estado);

  const ola1 = 'OLA-2026-1001';
  const ola2 = 'OLA-2026-1002';
  const ola3 = 'OLA-2026-1003';
  const ola4 = 'OLA-2026-1004';

  const idsOla1 = porEstado('EN_OLA').map(p => p.id_pedido);
  const idsOla2 = porEstado('PICKING').map(p => p.id_pedido);
  const idsOla3 = porEstado('PACKING').map(p => p.id_pedido);
  const idsOla4 = [...porEstado('LISTO_DESPACHO'), ...porEstado('DESPACHADO')].map(p => p.id_pedido);

  pedidos.forEach(p => {
    if (idsOla1.includes(p.id_pedido)) p.ola_id = ola1;
    if (idsOla2.includes(p.id_pedido)) p.ola_id = ola2;
    if (idsOla3.includes(p.id_pedido)) p.ola_id = ola3;
    if (idsOla4.includes(p.id_pedido)) p.ola_id = ola4;
  });

  olas.push(
    { id: ola1, tipo_sla: 'MISMO_DIA', estado: 'ABIERTA', pedido_ids: idsOla1, total_pedidos: idsOla1.length, creada: horasAtras(1.4), creador: 'Carlos Méndez' },
    { id: ola2, tipo_sla: 'MISMO_DIA', estado: 'EN_PROCESO', pedido_ids: idsOla2, total_pedidos: idsOla2.length, creada: horasAtras(3.2), creador: 'Carlos Méndez' },
    { id: ola3, tipo_sla: 'ESTANDAR', estado: 'EN_PROCESO', pedido_ids: idsOla3, total_pedidos: idsOla3.length, creada: horasAtras(4.6), creador: 'Carlos Méndez' },
    { id: ola4, tipo_sla: 'ESTANDAR', estado: 'COMPLETADA', pedido_ids: idsOla4, total_pedidos: idsOla4.length, creada: horasAtras(7), creador: 'Carlos Méndez' },
  );

  let tareaPicking = 0;
  let tareaPacking = 0;

  pedidos.forEach((pedido, i) => {
    const producto = PRODUCTOS[i % PRODUCTOS.length];
    const cliente = String(pedido.metadata_json.cliente ?? pedido.id_cliente);
    const unidades = pedido.total_unidades;

    if (['EN_OLA', 'PICKING', 'PACKING', 'LISTO_DESPACHO', 'DESPACHADO'].includes(pedido.estado)) {
      tareaPicking += 1;
      const picker = PICKERS[tareaPicking % PICKERS.length];
      const completada = ['PACKING', 'LISTO_DESPACHO', 'DESPACHADO'].includes(pedido.estado);
      const enProgreso = pedido.estado === 'PICKING';
      picking.push({
        id: `PK-${String(tareaPicking).padStart(3, '0')}`,
        pedido_id: pedido.id_pedido,
        cliente,
        sku: producto.sku,
        descripcion: producto.descripcion,
        cantidad: unidades,
        ubicacion: producto.ubicacion,
        estado: completada ? 'COMPLETADA' : enProgreso ? 'EN_PROGRESO' : 'PENDIENTE',
        picker_id: completada || enProgreso ? picker.id : undefined,
        picker_nombre: completada || enProgreso ? picker.nombre : undefined,
        ola_id: pedido.ola_id,
        creada: horasAtras(3),
        completada: completada ? horasAtras(1.5) : undefined,
      });
    }

    if (['PACKING', 'LISTO_DESPACHO', 'DESPACHADO'].includes(pedido.estado)) {
      tareaPacking += 1;
      const packer = PACKERS[tareaPacking % PACKERS.length];
      const completada = ['LISTO_DESPACHO', 'DESPACHADO'].includes(pedido.estado);
      packing.push({
        id: `PA-${String(tareaPacking).padStart(3, '0')}`,
        pedido_id: pedido.id_pedido,
        cliente,
        sku: producto.sku,
        descripcion: producto.descripcion,
        cantidad: unidades,
        estacion: `EST-${1 + (tareaPacking % 4)}`,
        estado: completada ? 'COMPLETADA' : pedido.estado === 'PACKING' && tareaPacking % 2 === 0 ? 'EN_PROGRESO' : 'PENDIENTE',
        packer_id: completada ? packer.id : undefined,
        packer_nombre: completada ? packer.nombre : undefined,
        creada: horasAtras(1.5),
        completada: completada ? horasAtras(0.8) : undefined,
      });
    }
  });

  const despachados = porEstado('DESPACHADO').map(p => p.id_pedido);
  if (despachados.length > 0) {
    manifiestos.push({
      id: 'MAN-2026-2001',
      transportadora: 'Servientrega',
      pedido_ids: despachados,
      estado: 'DESPACHADO',
      creado: horasAtras(0.6),
      creador: 'Carlos Méndez',
    });
  }

  const eventosBase: EventoDemo[] = [
    {
      id: 'EV-SEED-01', fecha: horasAtras(4.5), usuario: 'Carlos Méndez', rol: 'COORDINADOR_OLAS',
      accion: 'Ola creada', detalle: `${ola2} liberada con ${idsOla2.length} pedidos → tareas enviadas a Picking.`, tipo: 'SUCCESS',
    },
    {
      id: 'EV-SEED-02', fecha: horasAtras(3.4), usuario: 'Juan Picker', rol: 'PICKER',
      accion: 'Picking iniciado', detalle: `${idsOla2[0] ?? 'PED-2026-0009'} · preparación en zona A.`, tipo: 'INFO', pedido_id: idsOla2[0],
    },
    {
      id: 'EV-SEED-03', fecha: horasAtras(2.6), usuario: 'María Pickett', rol: 'PICKER',
      accion: 'Picking completado', detalle: `${idsOla3[0] ?? 'PED-2026-0012'} pasó a la cola de Packing.`, tipo: 'SUCCESS', pedido_id: idsOla3[0],
    },
    {
      id: 'EV-SEED-04', fecha: horasAtras(2.1), usuario: 'Pedro Packer', rol: 'PACKER',
      accion: 'Empaque completado', detalle: `${idsOla4[0] ?? 'PED-2026-0015'} quedó listo para manifiesto de despacho.`, tipo: 'SUCCESS', pedido_id: idsOla4[0],
    },
    {
      id: 'EV-SEED-05', fecha: horasAtras(1.5), usuario: 'Laura Packer', rol: 'PACKER',
      accion: 'Tarea de packing tomada', detalle: `${idsOla3[1] ?? 'PED-2026-0013'} en estación EST-3.`, tipo: 'INFO', pedido_id: idsOla3[1],
    },
    {
      id: 'EV-SEED-06', fecha: horasAtras(0.6), usuario: 'Carlos Méndez', rol: 'COORDINADOR_OLAS',
      accion: 'Manifiesto generado', detalle: `MAN-2026-2001 · ${despachados.length} pedidos despachados con Servientrega.`, tipo: 'SUCCESS',
    },
    {
      id: 'EV-SEED-07', fecha: horasAtras(0.4), usuario: 'Ana Analista', rol: 'ANALISTA_DATOS',
      accion: 'Reporte generado', detalle: 'Análisis de cuellos de botella: Packing integrado al 83.1%.', tipo: 'INFO',
    },
    {
      id: 'EV-SEED-08', fecha: horasAtras(0.2), usuario: 'Sistema WMS', rol: 'ADMIN_SISTEMA',
      accion: 'Alerta SLA', detalle: '2 pedidos con menos de 4 horas para cumplir la promesa.', tipo: 'WARNING',
    },
  ];

  return {
    version: DATA_VERSION,
    pedidos,
    picking,
    packing,
    olas,
    manifiestos,
    eventos: eventosBase.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    usuarios,
    inventario,
    movimientos,
    devoluciones,
    skus,
    canales,
    transportadoras,
    config,
  };
}

function cargarEstado(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (
        parsed.version === DATA_VERSION &&
        Array.isArray(parsed.pedidos) &&
        Array.isArray(parsed.picking) &&
        Array.isArray(parsed.packing) &&
        Array.isArray(parsed.olas) &&
        Array.isArray(parsed.manifiestos) &&
        Array.isArray(parsed.eventos) &&
        Array.isArray(parsed.usuarios) &&
        Array.isArray(parsed.inventario) &&
        Array.isArray(parsed.movimientos) &&
        Array.isArray(parsed.devoluciones) &&
        Array.isArray(parsed.skus) &&
        Array.isArray(parsed.canales) &&
        Array.isArray(parsed.transportadoras) &&
        parsed.config
      ) {
        return parsed;
      }
    }
  } catch {
    // datos corruptos -> regenerar
  }
  return crearEstadoInicial();
}

// ─── PROVIDER ─────────────────────────────────────────────────────────────

export function WmsDataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [state, setState] = useState<DemoState>(cargarEstado);

  const actor: Actor = useMemo(() => ({
    usuario: user?.nombre ?? 'Sistema WMS',
    rol: (user?.rol ?? 'ADMIN_SISTEMA') as UserRole,
    id_usuario: user?.id_usuario ?? 'sistema',
  }), [user?.nombre, user?.rol, user?.id_usuario]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // sin persistencia disponible
    }
  }, [state]);

  // ─── SINCRONIZACIÓN CON API / POSTGRESQL ────────────────────────────────
  const [conexion, setConexion] = useState<ConexionDemo>(DEMO_API_ENABLED ? 'CONECTANDO' : 'LOCAL');
  const stateRef = useRef(state);
  const revisionRef = useRef(0);
  const pendingRef = useRef(0);
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const adoptarRespuesta = useCallback((respuesta: DemoStateResponse<DemoState>) => {
    if (!respuesta.state) return;
    revisionRef.current = respuesta.revision;
    stateRef.current = respuesta.state;
    setState(respuesta.state);
  }, []);

  const cargarRemoto = useCallback(async () => {
    if (!DEMO_API_ENABLED || !user || pendingRef.current > 0) return;
    try {
      const respuesta = await demoService.getState<DemoState>();
      if (respuesta.state) {
        adoptarRespuesta(respuesta);
        setConexion('CONECTADO');
      } else if (user.rol === 'ADMIN_WMS' || user.rol === 'ADMIN_SISTEMA') {
        // El primer admin comparte la semilla local ya conocida por la demo.
        const inicial = await demoService.bootstrap<DemoState>(stateRef.current);
        adoptarRespuesta(inicial);
        setConexion('CONECTADO');
        toast.success('Datos demo inicializados en PostgreSQL.');
      } else {
        setConexion('ERROR');
      }
    } catch {
      setConexion('ERROR');
    }
  }, [user, adoptarRespuesta]);

  useEffect(() => {
    if (!DEMO_API_ENABLED || !user) {
      setConexion('LOCAL');
      return;
    }
    revisionRef.current = 0;
    setConexion('CONECTANDO');
    void cargarRemoto();
    const intervalo = window.setInterval(() => void cargarRemoto(), 5000);
    return () => window.clearInterval(intervalo);
  }, [user?.id_usuario, cargarRemoto]);

  const ejecutarAccion = useCallback((
    action: string,
    updater: (prev: DemoState) => DemoState,
  ) => {
    const next = updater(stateRef.current);
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);

    if (!DEMO_API_ENABLED || revisionRef.current === 0) return;

    pendingRef.current += 1;
    queueRef.current = queueRef.current.then(async () => {
      try {
        const respuesta = await demoService.action<DemoState>(action, next, revisionRef.current);
        revisionRef.current = respuesta.revision;
        // Si hay acciones más recientes en cola, no pisar su estado optimista.
        if (pendingRef.current <= 1 || respuesta.conflict) {
          adoptarRespuesta(respuesta);
        }
        if (respuesta.conflict) {
          toast.error(respuesta.message ?? 'Hay una versión más reciente; repite la acción.');
        } else {
          setConexion('CONECTADO');
        }
      } catch (error: any) {
        setConexion('ERROR');
        const detail = error.response?.data?.detail;
        toast.error(typeof detail === 'string' ? detail : 'No se pudo guardar en la API. Revisa la conexión.');
      } finally {
        pendingRef.current = Math.max(0, pendingRef.current - 1);
      }
    });
  }, [adoptarRespuesta]);

  const esAdmin = actor.rol === 'ADMIN_WMS' || actor.rol === 'ADMIN_SISTEMA';
  const puede = (permiso: string) => hasPermission(actor.rol, permiso);
  const puedeGestionarUsuarios = puede('usuarios:manage');
  const puedeGestionarInventario = esAdmin || ['COORDINADOR_ALMACENAMIENTO', 'COORDINADOR_INBOUND'].includes(actor.rol);
  const puedeGestionarDevoluciones = puede('devoluciones:manage');
  const puedeGestionarCatalogo = puede('skus:manage');
  const puedeGestionarCanales = puede('canales:manage');
  const puedeGestionarTransportadoras = puede('transportadoras:manage');

  const crearOla = useCallback((pedidoIds: string[], tipoSla: OlaTipoSlaDemo = 'MISMO_DIA'): ActionResult => {
    if (!puede('olas:manage')) {
      return { ok: false, message: 'Tu rol no tiene permiso para crear olas.' };
    }
    const ids = Array.from(new Set(pedidoIds));
    const seleccion = state.pedidos.filter(p => ids.includes(p.id_pedido) && (p.estado === 'NUEVO' || p.estado === 'VALIDADO'));
    if (seleccion.length === 0) {
      return { ok: false, message: 'Selecciona al menos un pedido pendiente de liberar.' };
    }

    const olaId = `OLA-2026-${String(Date.now()).slice(-6)}`;

    ejecutarAccion('CREAR_OLA', prev => {
      const elegidos = prev.pedidos.filter(p => ids.includes(p.id_pedido) && (p.estado === 'NUEVO' || p.estado === 'VALIDADO'));
      if (elegidos.length === 0) return prev;

      let contador = prev.picking.length;
      const nuevasTareas: PickingTareaDemo[] = elegidos.map(pedido => {
        contador += 1;
        const producto = PRODUCTOS[contador % PRODUCTOS.length];
        return {
          id: `PK-${String(contador).padStart(3, '0')}`,
          pedido_id: pedido.id_pedido,
          cliente: String(pedido.metadata_json.cliente ?? pedido.id_cliente),
          sku: String(pedido.metadata_json.sku ?? producto.sku),
          descripcion: String(pedido.metadata_json.descripcion ?? producto.descripcion),
          cantidad: pedido.total_unidades,
          ubicacion: String(pedido.metadata_json.ubicacion ?? producto.ubicacion),
          estado: 'PENDIENTE',
          ola_id: olaId,
          creada: ahora(),
        };
      });

      let next: DemoState = {
        ...prev,
        pedidos: prev.pedidos.map(p => elegidos.some(e => e.id_pedido === p.id_pedido)
          ? { ...p, estado: 'EN_OLA', ola_id: olaId, updated_at: ahora() }
          : p),
        picking: [...nuevasTareas, ...prev.picking],
        olas: [
          {
            id: olaId,
            tipo_sla: tipoSla,
            estado: 'ABIERTA',
            pedido_ids: elegidos.map(p => p.id_pedido),
            total_pedidos: elegidos.length,
            creada: ahora(),
            creador: actor.usuario,
          },
          ...prev.olas,
        ],
      };

      next = agregarEvento(
        next,
        actor,
        'Ola creada',
        `${olaId} liberada con ${elegidos.length} pedidos. Se generaron ${nuevasTareas.length} tareas de picking para el equipo de preparación.`,
        'SUCCESS',
      );
      return next;
    });

    return { ok: true, message: `Ola ${olaId} creada con ${seleccion.length} pedido(s). Los pickers ya ven las tareas.` };
  }, [state.pedidos, actor]);

  const iniciarPicking = useCallback((tareaId: string) => {
    if (!puede('picking:execute')) return;
    ejecutarAccion('INICIAR_PICKING', prev => {
      const tarea = prev.picking.find(t => t.id === tareaId);
      if (!tarea || tarea.estado === 'COMPLETADA') return prev;

      const pickerId = user?.id_usuario ?? 'picker-demo';
      const pickerNombre = user?.nombre ?? 'Picker Demo';

      let next: DemoState = {
        ...prev,
        picking: prev.picking.map(t => t.id === tareaId
          ? { ...t, estado: 'EN_PROGRESO', picker_id: pickerId, picker_nombre: pickerNombre }
          : t),
        pedidos: prev.pedidos.map(p => p.id_pedido === tarea.pedido_id
          ? { ...p, estado: 'PICKING', updated_at: ahora() }
          : p),
      };

      next = agregarEvento(
        next,
        actor,
        'Picking iniciado',
        `${tarea.pedido_id} · ${tarea.descripcion} en ${tarea.ubicacion}.`,
        'INFO',
        tarea.pedido_id,
      );
      return next;
    });
  }, [actor, user?.id_usuario, user?.nombre]);

  const completarPicking = useCallback((tareaId: string) => {
    if (!puede('picking:execute')) return;
    ejecutarAccion('COMPLETAR_PICKING', prev => {
      const tarea = prev.picking.find(t => t.id === tareaId);
      if (!tarea || tarea.estado === 'COMPLETADA') return prev;

      const pickerNombre = user?.nombre ?? tarea.picker_nombre ?? 'Picker Demo';
      const yaTienePacking = prev.packing.some(p => p.pedido_id === tarea.pedido_id);

      let contador = prev.packing.length;
      let nuevaPacking: PackingTareaDemo | null = null;
      if (!yaTienePacking) {
        contador += 1;
        nuevaPacking = {
          id: `PA-${String(contador).padStart(3, '0')}`,
          pedido_id: tarea.pedido_id,
          cliente: tarea.cliente,
          sku: tarea.sku,
          descripcion: tarea.descripcion,
          cantidad: tarea.cantidad,
          estacion: `EST-${1 + (contador % 4)}`,
          estado: 'PENDIENTE',
          creada: ahora(),
        };
      }

      let next: DemoState = {
        ...prev,
        picking: prev.picking.map(t => t.id === tareaId
          ? { ...t, estado: 'COMPLETADA', picker_nombre: pickerNombre, completada: ahora() }
          : t),
        pedidos: prev.pedidos.map(p => p.id_pedido === tarea.pedido_id
          ? { ...p, estado: 'PACKING', updated_at: ahora() }
          : p),
        packing: nuevaPacking ? [nuevaPacking, ...prev.packing] : prev.packing,
      };

      next = agregarEvento(
        next,
        actor,
        'Picking completado',
        `${tarea.pedido_id} pasó a la cola de Packing. El equipo de empaque ya puede tomarlo.`,
        'SUCCESS',
        tarea.pedido_id,
      );
      return next;
    });
  }, [actor, user?.nombre]);

  const completarPacking = useCallback((tareaId: string) => {
    if (!puede('packing:execute')) return;
    ejecutarAccion('COMPLETAR_PACKING', prev => {
      const tarea = prev.packing.find(t => t.id === tareaId);
      if (!tarea || tarea.estado === 'COMPLETADA') return prev;

      const packerNombre = user?.nombre ?? tarea.packer_nombre ?? 'Packer Demo';

      let next: DemoState = {
        ...prev,
        packing: prev.packing.map(t => t.id === tareaId
          ? { ...t, estado: 'COMPLETADA', packer_nombre: packerNombre, completada: ahora() }
          : t),
        pedidos: prev.pedidos.map(p => p.id_pedido === tarea.pedido_id
          ? { ...p, estado: 'LISTO_DESPACHO', updated_at: ahora() }
          : p),
      };

      next = agregarEvento(
        next,
        actor,
        'Empaque completado',
        `${tarea.pedido_id} listo para despacho. El coordinador ya lo ve para generar el manifiesto.`,
        'SUCCESS',
        tarea.pedido_id,
      );
      return next;
    });
  }, [actor, user?.nombre]);

  const crearManifiesto = useCallback((transportadora: string): ActionResult => {
    if (!puede('manifiestos:manage') && !puede('despacho:manage')) {
      return { ok: false, message: 'Tu rol no tiene permiso para gestionar despachos.' };
    }
    const listos = state.pedidos.filter(p => p.estado === 'LISTO_DESPACHO');
    if (listos.length === 0) {
      return { ok: false, message: 'No hay pedidos listos para despacho.' };
    }

    const manifiestoId = `MAN-2026-${String(Date.now()).slice(-6)}`;

    ejecutarAccion('CREAR_MANIFIESTO', prev => {
      const seleccion = prev.pedidos.filter(p => p.estado === 'LISTO_DESPACHO');
      if (seleccion.length === 0) return prev;

      let next: DemoState = {
        ...prev,
        pedidos: prev.pedidos.map(p => seleccion.some(s => s.id_pedido === p.id_pedido)
          ? { ...p, estado: 'DESPACHADO', updated_at: ahora() }
          : p),
        manifiestos: [
          {
            id: manifiestoId,
            transportadora,
            pedido_ids: seleccion.map(p => p.id_pedido),
            estado: 'DESPACHADO',
            creado: ahora(),
            creador: actor.usuario,
          },
          ...prev.manifiestos,
        ],
      };

      next = agregarEvento(
        next,
        actor,
        'Manifiesto generado',
        `${manifiestoId} · ${seleccion.length} pedidos despachados con ${transportadora}.`,
        'SUCCESS',
      );
      return next;
    });

    return { ok: true, message: `${manifiestoId} generado con ${listos.length} pedido(s).` };
  }, [state.pedidos, actor]);

  const cancelarPedidos = useCallback((pedidoIds: string[]): ActionResult => {
    if (!puede('pedidos:manage')) {
      return { ok: false, message: 'Tu rol no tiene permiso para cancelar pedidos.' };
    }
    const seleccion = state.pedidos.filter(p =>
      pedidoIds.includes(p.id_pedido) && !['DESPACHADO', 'ENTREGADO', 'CANCELADO'].includes(p.estado),
    );
    if (seleccion.length === 0) {
      return { ok: false, message: 'No se puede cancelar los pedidos seleccionados.' };
    }

    ejecutarAccion('CANCELAR_PEDIDOS', prev => {
      const afectados = prev.pedidos.filter(p =>
        pedidoIds.includes(p.id_pedido) && !['DESPACHADO', 'ENTREGADO', 'CANCELADO'].includes(p.estado),
      );
      if (afectados.length === 0) return prev;

      let next: DemoState = {
        ...prev,
        pedidos: prev.pedidos.map(p => afectados.some(a => a.id_pedido === p.id_pedido)
          ? { ...p, estado: 'CANCELADO', updated_at: ahora() }
          : p),
      };
      next = agregarEvento(next, actor, 'Pedidos cancelados', `${afectados.length} pedido(s) cancelados desde la gestión de pedidos.`, 'WARNING');
      return next;
    });

    return { ok: true, message: `${seleccion.length} pedido(s) cancelados.` };
  }, [state.pedidos, actor]);

  const crearPedido = useCallback((input: NuevoPedidoDemo): ActionResult => {
    if (!puede('pedidos:create')) {
      return { ok: false, message: 'Tu rol no tiene permiso para crear pedidos.' };
    }
    if (!input.cliente.trim() || !input.sku || !input.descripcion.trim()) {
      return { ok: false, message: 'Completa cliente, SKU y descripción.' };
    }
    const cantidad = Math.max(1, Math.floor(input.cantidad || 0));
    const numeros = state.pedidos
      .map(p => Number(p.id_pedido.split('-').pop()))
      .filter(n => Number.isFinite(n));
    const siguiente = Math.max(0, ...numeros) + 1 + secuenciaPedidoImport++;
    const id = `PED-2026-${String(siguiente).padStart(4, '0')}`;
    const now = ahora();
    const canal = state.canales.find(c => c.id === input.canal || c.nombre === input.canal);
    const sku = state.skus.find(s => s.sku === input.sku);
    const inventarioSku = state.inventario.find(i => i.sku === input.sku);

    const nuevo: Pedido = {
      id: `ped-${String(siguiente).padStart(4, '0')}`,
      id_pedido: id,
      id_canal: canal?.id ?? input.canal,
      id_cliente: `CLI-${Date.now().toString().slice(-6)}`,
      canal_pedido_id: `${(canal?.nombre ?? 'WEB').slice(0, 3).toUpperCase()}-2026-${Date.now().toString().slice(-6)}`,
      fecha_creacion: now,
      fecha_promesa: new Date(Date.now() + Math.max(1, input.sla_horas) * 3600_000).toISOString(),
      sla_horas: Math.max(1, input.sla_horas),
      estado: 'NUEVO',
      prioridad: Math.min(3, Math.max(1, input.prioridad)),
      total_lineas: 1,
      total_unidades: cantidad,
      valor_total: cantidad * (sku?.valor_unitario ?? 99900),
      metadata_json: {
        cliente: input.cliente.trim(),
        canal_label: canal?.nombre ?? input.canal,
        sku: input.sku,
        descripcion: input.descripcion.trim(),
        ubicacion: inventarioSku?.ubicacion ?? 'A-01-01',
      },
      created_at: now,
      updated_at: now,
    };

    ejecutarAccion('CREAR_PEDIDO', prev => agregarEvento(
      { ...prev, pedidos: [nuevo, ...prev.pedidos] },
      actor,
      'Pedido creado',
      `${id} · ${nuevo.metadata_json.cliente} · ${cantidad} unds de ${input.sku}.`,
      'SUCCESS',
      id,
    ));

    return { ok: true, message: `Pedido ${id} creado y disponible para liberar en una ola.` };
  }, [state.pedidos, state.canales, state.skus, state.inventario, actor, puede('pedidos:create')]);

  // ─── USUARIOS ───────────────────────────────────────────────────────────

  const crearUsuario = useCallback((input: NuevoUsuarioDemo): ActionResult => {
    if (!puedeGestionarUsuarios) {
      return { ok: false, message: 'Solo un administrador puede crear usuarios.' };
    }
    const email = input.email.trim().toLowerCase();
    if (!input.nombre.trim() || !email) {
      return { ok: false, message: 'Nombre y email son obligatorios.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, message: 'El email no tiene un formato válido.' };
    }
    if (state.usuarios.some(u => u.email.toLowerCase() === email)) {
      return { ok: false, message: 'Ya existe un usuario con ese email.' };
    }

    const now = ahora();
    const nuevo: UsuarioDemo = {
      id: `usr-${Date.now()}`,
      id_usuario: `USR-${Date.now()}`,
      email,
      nombre: input.nombre.trim(),
      rol: input.rol,
      zona_asignada: input.zona_asignada ?? 'TODAS',
      activo: input.activo ?? true,
      auth_provider: 'LOCAL',
      password_demo: input.password?.trim() || 'demo123',
      created_at: now,
      updated_at: now,
    };

    ejecutarAccion('CREAR_USUARIO', prev => agregarEvento(
      { ...prev, usuarios: [nuevo, ...prev.usuarios] },
      actor,
      'Usuario creado',
      `${nuevo.nombre} (${nuevo.rol}) · ${nuevo.email} · zona ${nuevo.zona_asignada}.`,
      'SUCCESS',
    ));

    return { ok: true, message: `${nuevo.email} creado. Contraseña demo: ${nuevo.password_demo}` };
  }, [state.usuarios, actor, puedeGestionarUsuarios]);

  const actualizarUsuario = useCallback((id: string, cambios: Partial<NuevoUsuarioDemo>): ActionResult => {
    if (!puedeGestionarUsuarios) {
      return { ok: false, message: 'Solo un administrador puede modificar usuarios.' };
    }
    const objetivo = state.usuarios.find(u => u.id === id);
    if (!objetivo) return { ok: false, message: 'Usuario no encontrado.' };

    const email = cambios.email !== undefined ? cambios.email.trim().toLowerCase() : objetivo.email;
    if (cambios.email !== undefined && state.usuarios.some(u => u.id !== id && u.email.toLowerCase() === email)) {
      return { ok: false, message: 'Ya existe otro usuario con ese email.' };
    }

    const nuevoRol = cambios.rol ?? objetivo.rol;
    const nuevoActivo = cambios.activo ?? objetivo.activo;
    if (esRolAdmin(objetivo.rol) && (!esRolAdmin(nuevoRol) || !nuevoActivo)) {
      const otrosAdmins = state.usuarios.filter(u => u.id !== id && esRolAdmin(u.rol) && u.activo).length;
      if (otrosAdmins === 0) {
        return { ok: false, message: 'Debe quedar al menos un administrador activo.' };
      }
    }

    const patch: Partial<UsuarioDemo> = { updated_at: ahora() };
    if (cambios.nombre !== undefined) patch.nombre = cambios.nombre.trim();
    if (cambios.email !== undefined) patch.email = email;
    if (cambios.rol !== undefined) patch.rol = cambios.rol;
    if (cambios.zona_asignada !== undefined) patch.zona_asignada = cambios.zona_asignada;
    if (cambios.activo !== undefined) patch.activo = cambios.activo;
    if (cambios.password !== undefined && cambios.password.trim()) {
      patch.password_demo = cambios.password.trim();
    }

    ejecutarAccion('ACTUALIZAR_USUARIO', prev => agregarEvento(
      {
        ...prev,
        usuarios: prev.usuarios.map(u => u.id === id ? { ...u, ...patch } : u),
      },
      actor,
      'Usuario actualizado',
      `${patch.nombre ?? objetivo.nombre} · rol ${patch.rol ?? objetivo.rol} · ${patch.activo === false ? 'inactivo' : 'activo'}.`,
      'INFO',
    ));

    return { ok: true, message: 'Usuario actualizado.' };
  }, [state.usuarios, actor, puedeGestionarUsuarios]);

  const eliminarUsuario = useCallback((id: string): ActionResult => {
    if (!puedeGestionarUsuarios) {
      return { ok: false, message: 'Solo un administrador puede eliminar usuarios.' };
    }
    const objetivo = state.usuarios.find(u => u.id === id);
    if (!objetivo) return { ok: false, message: 'Usuario no encontrado.' };
    if (objetivo.email.toLowerCase() === (user?.email ?? '').toLowerCase()) {
      return { ok: false, message: 'No puedes eliminar el usuario con el que estás conectado.' };
    }
    if (esRolAdmin(objetivo.rol)) {
      const otrosAdmins = state.usuarios.filter(u => u.id !== id && esRolAdmin(u.rol) && u.activo).length;
      if (otrosAdmins === 0) {
        return { ok: false, message: 'Debe quedar al menos un administrador activo.' };
      }
    }

    ejecutarAccion('ELIMINAR_USUARIO', prev => agregarEvento(
      { ...prev, usuarios: prev.usuarios.filter(u => u.id !== id) },
      actor,
      'Usuario eliminado',
      `${objetivo.nombre} · ${objetivo.email} · rol ${objetivo.rol}.`,
      'WARNING',
    ));

    return { ok: true, message: `Usuario ${objetivo.email} eliminado.` };
  }, [state.usuarios, actor, user?.email, puedeGestionarUsuarios]);

  // ─── MAESTRO DE SKUs ────────────────────────────────────────────────────

  const crearSKU = useCallback((input: NuevoSKUDemo): ActionResult => {
    if (!puedeGestionarCatalogo) {
      return { ok: false, message: 'Tu rol no puede crear SKUs.' };
    }
    const sku = input.sku.trim().toUpperCase();
    if (!sku || !input.nombre.trim()) return { ok: false, message: 'SKU y nombre son obligatorios.' };
    if (state.skus.some(s => s.sku.toUpperCase() === sku)) return { ok: false, message: 'El SKU ya existe.' };

    const now = ahora();
    const nuevo: SKUDemo = {
      id: `sku-${Date.now()}`,
      sku,
      nombre: input.nombre.trim(),
      clase_abc: input.clase_abc,
      peso_kg: Math.max(0, input.peso_kg),
      valor_unitario: Math.max(0, input.valor_unitario),
      activo: input.activo ?? true,
      created_at: now,
      updated_at: now,
    };

    ejecutarAccion('CREAR_SKU', prev => agregarEvento(
      { ...prev, skus: [nuevo, ...prev.skus] },
      actor,
      'SKU creado',
      `${nuevo.sku} · ${nuevo.nombre} · clase ${nuevo.clase_abc}.`,
      'SUCCESS',
    ));
    return { ok: true, message: `SKU ${nuevo.sku} creado.` };
  }, [state.skus, actor, puedeGestionarCatalogo]);

  const actualizarSKU = useCallback((id: string, cambios: Partial<NuevoSKUDemo>): ActionResult => {
    if (!puedeGestionarCatalogo) return { ok: false, message: 'Tu rol no puede modificar SKUs.' };
    const objetivo = state.skus.find(s => s.id === id);
    if (!objetivo) return { ok: false, message: 'SKU no encontrado.' };

    const nuevoSku = cambios.sku !== undefined ? cambios.sku.trim().toUpperCase() : objetivo.sku;
    if (cambios.sku !== undefined && state.skus.some(s => s.id !== id && s.sku.toUpperCase() === nuevoSku)) {
      return { ok: false, message: 'Ya existe otro SKU con ese código.' };
    }

    const patch: Partial<SKUDemo> = { updated_at: ahora() };
    if (cambios.sku !== undefined) patch.sku = nuevoSku;
    if (cambios.nombre !== undefined) patch.nombre = cambios.nombre.trim();
    if (cambios.clase_abc !== undefined) patch.clase_abc = cambios.clase_abc;
    if (cambios.peso_kg !== undefined) patch.peso_kg = Math.max(0, cambios.peso_kg);
    if (cambios.valor_unitario !== undefined) patch.valor_unitario = Math.max(0, cambios.valor_unitario);
    if (cambios.activo !== undefined) patch.activo = cambios.activo;

    ejecutarAccion('ACTUALIZAR_SKU', prev => agregarEvento(
      { ...prev, skus: prev.skus.map(s => s.id === id ? { ...s, ...patch } : s) },
      actor,
      'SKU actualizado',
      `${patch.sku ?? objetivo.sku} · ${patch.nombre ?? objetivo.nombre}.`,
      'INFO',
    ));
    return { ok: true, message: `SKU ${patch.sku ?? objetivo.sku} actualizado.` };
  }, [state.skus, actor, puedeGestionarCatalogo]);

  const eliminarSKU = useCallback((id: string): ActionResult => {
    if (!puedeGestionarCatalogo) return { ok: false, message: 'Tu rol no puede eliminar SKUs.' };
    const objetivo = state.skus.find(s => s.id === id);
    if (!objetivo) return { ok: false, message: 'SKU no encontrado.' };
    if (state.inventario.some(i => i.sku === objetivo.sku)) {
      return { ok: false, message: 'El SKU tiene inventario asociado. Elimina primero sus registros de stock.' };
    }
    ejecutarAccion('ELIMINAR_SKU', prev => agregarEvento(
      { ...prev, skus: prev.skus.filter(s => s.id !== id) },
      actor,
      'SKU eliminado',
      `${objetivo.sku} · ${objetivo.nombre}.`,
      'WARNING',
    ));
    return { ok: true, message: `SKU ${objetivo.sku} eliminado.` };
  }, [state.skus, state.inventario, actor, puedeGestionarCatalogo]);

  // ─── CANALES ────────────────────────────────────────────────────────────

  const crearCanal = useCallback((input: NuevoCanalDemo): ActionResult => {
    if (!puedeGestionarCanales) return { ok: false, message: 'Tu rol no puede crear canales.' };
    if (!input.nombre.trim()) return { ok: false, message: 'El nombre del canal es obligatorio.' };
    if (state.canales.some(c => c.nombre.toLowerCase() === input.nombre.trim().toLowerCase())) {
      return { ok: false, message: 'El canal ya existe.' };
    }
    const now = ahora();
    const nuevo: CanalDemo = {
      id: `can-${Date.now()}`,
      nombre: input.nombre.trim(),
      tipo: input.tipo,
      activo: input.activo ?? true,
      created_at: now,
      updated_at: now,
    };
    ejecutarAccion('CREAR_CANAL', prev => agregarEvento(
      { ...prev, canales: [nuevo, ...prev.canales] },
      actor,
      'Canal creado',
      `${nuevo.nombre} · ${nuevo.tipo}.`,
      'SUCCESS',
    ));
    return { ok: true, message: `Canal ${nuevo.nombre} creado.` };
  }, [state.canales, actor, puedeGestionarCanales]);

  const actualizarCanal = useCallback((id: string, cambios: Partial<NuevoCanalDemo>): ActionResult => {
    if (!puedeGestionarCanales) return { ok: false, message: 'Tu rol no puede modificar canales.' };
    const objetivo = state.canales.find(c => c.id === id);
    if (!objetivo) return { ok: false, message: 'Canal no encontrado.' };
    const patch: Partial<CanalDemo> = { updated_at: ahora() };
    if (cambios.nombre !== undefined) patch.nombre = cambios.nombre.trim();
    if (cambios.tipo !== undefined) patch.tipo = cambios.tipo;
    if (cambios.activo !== undefined) patch.activo = cambios.activo;
    ejecutarAccion('ACTUALIZAR_CANAL', prev => agregarEvento(
      { ...prev, canales: prev.canales.map(c => c.id === id ? { ...c, ...patch } : c) },
      actor,
      'Canal actualizado',
      `${patch.nombre ?? objetivo.nombre}.`,
      'INFO',
    ));
    return { ok: true, message: 'Canal actualizado.' };
  }, [state.canales, actor, puedeGestionarCanales]);

  const eliminarCanal = useCallback((id: string): ActionResult => {
    if (!puedeGestionarCanales) return { ok: false, message: 'Tu rol no puede eliminar canales.' };
    const objetivo = state.canales.find(c => c.id === id);
    if (!objetivo) return { ok: false, message: 'Canal no encontrado.' };
    ejecutarAccion('ELIMINAR_CANAL', prev => agregarEvento(
      { ...prev, canales: prev.canales.filter(c => c.id !== id) },
      actor,
      'Canal eliminado',
      `${objetivo.nombre}.`,
      'WARNING',
    ));
    return { ok: true, message: `Canal ${objetivo.nombre} eliminado.` };
  }, [state.canales, actor, puedeGestionarCanales]);

  // ─── TRANSPORTADORAS ───────────────────────────────────────────────────

  const crearTransportadora = useCallback((input: NuevoTransportadoraDemo): ActionResult => {
    if (!puedeGestionarTransportadoras) return { ok: false, message: 'Tu rol no puede crear transportadoras.' };
    if (!input.nombre.trim()) return { ok: false, message: 'El nombre es obligatorio.' };
    if (state.transportadoras.some(t => t.nombre.toLowerCase() === input.nombre.trim().toLowerCase())) {
      return { ok: false, message: 'La transportadora ya existe.' };
    }
    const now = ahora();
    const nueva: TransportadoraDemo = {
      id: `tra-${Date.now()}`,
      nombre: input.nombre.trim(),
      servicios: input.servicios.length ? input.servicios : ['ESTANDAR_48H'],
      activo: input.activo ?? true,
      created_at: now,
      updated_at: now,
    };
    ejecutarAccion('CREAR_TRANSPORTADORA', prev => agregarEvento(
      { ...prev, transportadoras: [nueva, ...prev.transportadoras] },
      actor,
      'Transportadora creada',
      `${nueva.nombre} · ${nueva.servicios.join(', ')}.`,
      'SUCCESS',
    ));
    return { ok: true, message: `Transportadora ${nueva.nombre} creada.` };
  }, [state.transportadoras, actor, puedeGestionarTransportadoras]);

  const actualizarTransportadora = useCallback((id: string, cambios: Partial<NuevoTransportadoraDemo>): ActionResult => {
    if (!puedeGestionarTransportadoras) return { ok: false, message: 'Tu rol no puede modificar transportadoras.' };
    const objetivo = state.transportadoras.find(t => t.id === id);
    if (!objetivo) return { ok: false, message: 'Transportadora no encontrada.' };
    const patch: Partial<TransportadoraDemo> = { updated_at: ahora() };
    if (cambios.nombre !== undefined) patch.nombre = cambios.nombre.trim();
    if (cambios.servicios !== undefined) patch.servicios = cambios.servicios;
    if (cambios.activo !== undefined) patch.activo = cambios.activo;
    ejecutarAccion('ACTUALIZAR_TRANSPORTADORA', prev => agregarEvento(
      { ...prev, transportadoras: prev.transportadoras.map(t => t.id === id ? { ...t, ...patch } : t) },
      actor,
      'Transportadora actualizada',
      `${patch.nombre ?? objetivo.nombre}.`,
      'INFO',
    ));
    return { ok: true, message: 'Transportadora actualizada.' };
  }, [state.transportadoras, actor, puedeGestionarTransportadoras]);

  const eliminarTransportadora = useCallback((id: string): ActionResult => {
    if (!puedeGestionarTransportadoras) return { ok: false, message: 'Tu rol no puede eliminar transportadoras.' };
    const objetivo = state.transportadoras.find(t => t.id === id);
    if (!objetivo) return { ok: false, message: 'Transportadora no encontrada.' };
    if (state.manifiestos.some(m => m.transportadora === objetivo.nombre)) {
      return { ok: false, message: 'La transportadora tiene manifiestos asociados.' };
    }
    ejecutarAccion('ELIMINAR_TRANSPORTADORA', prev => agregarEvento(
      { ...prev, transportadoras: prev.transportadoras.filter(t => t.id !== id) },
      actor,
      'Transportadora eliminada',
      `${objetivo.nombre}.`,
      'WARNING',
    ));
    return { ok: true, message: `Transportadora ${objetivo.nombre} eliminada.` };
  }, [state.transportadoras, state.manifiestos, actor, puedeGestionarTransportadoras]);

  // ─── INVENTARIO ────────────────────────────────────────────────────────

  const crearInventario = useCallback((input: NuevoInventarioDemo): ActionResult => {
    if (!puedeGestionarInventario) return { ok: false, message: 'Tu rol no puede crear registros de inventario.' };
    if (!input.sku || !input.ubicacion.trim()) return { ok: false, message: 'SKU y ubicación son obligatorios.' };
    if (input.cantidad < 0) return { ok: false, message: 'La cantidad no puede ser negativa.' };
    if (state.inventario.some(i => i.sku === input.sku && i.ubicacion === input.ubicacion && i.lote === (input.lote || 'L-DEMO'))) {
      return { ok: false, message: 'Ya existe ese SKU en esa ubicación y lote.' };
    }

    const now = ahora();
    const lote = input.lote?.trim() || `L-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const nuevo: InventarioDemo = {
      id: `inv-${Date.now()}`,
      sku: input.sku,
      descripcion: input.descripcion.trim() || input.sku,
      ubicacion: input.ubicacion.trim().toUpperCase(),
      lote,
      cantidad_disponible: Math.floor(input.cantidad),
      cantidad_reservada: 0,
      cantidad_bloqueada: 0,
      clase_abc: input.clase_abc,
      actualizado: now,
    };
    const movimiento: MovimientoDemo = {
      id: `MOV-${Date.now()}`,
      fecha: now,
      sku: nuevo.sku,
      ubicacion: nuevo.ubicacion,
      tipo: 'ENTRADA',
      cantidad: nuevo.cantidad_disponible,
      motivo: 'Alta manual de inventario',
      usuario: actor.usuario,
    };

    ejecutarAccion('CREAR_INVENTARIO', prev => agregarEvento(
      { ...prev, inventario: [nuevo, ...prev.inventario], movimientos: [movimiento, ...prev.movimientos] },
      actor,
      'Inventario creado',
      `${nuevo.sku} · ${nuevo.cantidad_disponible} unds en ${nuevo.ubicacion} (lote ${nuevo.lote}).`,
      'SUCCESS',
    ));
    return { ok: true, message: `Inventario de ${nuevo.sku} creado.` };
  }, [state.inventario, actor, puedeGestionarInventario]);

  const ajustarInventario = useCallback((id: string, delta: number, motivo = 'Ajuste manual'): ActionResult => {
    if (!puedeGestionarInventario) return { ok: false, message: 'Tu rol no puede ajustar inventario.' };
    const objetivo = state.inventario.find(i => i.id === id);
    if (!objetivo) return { ok: false, message: 'Registro de inventario no encontrado.' };
    if (!Number.isFinite(delta) || delta === 0) return { ok: false, message: 'Indica una cantidad distinta de cero.' };

    const nuevaCantidad = Math.max(0, objetivo.cantidad_disponible + delta);
    const movimiento: MovimientoDemo = {
      id: `MOV-${Date.now()}`,
      fecha: ahora(),
      sku: objetivo.sku,
      ubicacion: objetivo.ubicacion,
      tipo: delta > 0 ? 'ENTRADA' : 'SALIDA',
      cantidad: Math.abs(delta),
      motivo,
      usuario: actor.usuario,
    };

    ejecutarAccion('AJUSTAR_INVENTARIO', prev => agregarEvento(
      {
        ...prev,
        inventario: prev.inventario.map(i => i.id === id
          ? { ...i, cantidad_disponible: nuevaCantidad, actualizado: ahora() }
          : i),
        movimientos: [movimiento, ...prev.movimientos],
      },
      actor,
      'Inventario ajustado',
      `${objetivo.sku} en ${objetivo.ubicacion}: ${delta > 0 ? '+' : ''}${delta} unds (${motivo}).`,
      'INFO',
    ));
    return { ok: true, message: `${objetivo.sku}: nueva cantidad ${nuevaCantidad}.` };
  }, [state.inventario, actor, puedeGestionarInventario]);

  const eliminarInventario = useCallback((id: string): ActionResult => {
    if (!puedeGestionarInventario) return { ok: false, message: 'Tu rol no puede eliminar inventario.' };
    const objetivo = state.inventario.find(i => i.id === id);
    if (!objetivo) return { ok: false, message: 'Registro de inventario no encontrado.' };
    ejecutarAccion('ELIMINAR_INVENTARIO', prev => agregarEvento(
      { ...prev, inventario: prev.inventario.filter(i => i.id !== id) },
      actor,
      'Inventario eliminado',
      `${objetivo.sku} · ${objetivo.ubicacion} · lote ${objetivo.lote}.`,
      'WARNING',
    ));
    return { ok: true, message: `Registro de ${objetivo.sku} eliminado.` };
  }, [state.inventario, actor, puedeGestionarInventario]);

  // ─── DEVOLUCIONES ──────────────────────────────────────────────────────

  const crearDevolucion = useCallback((input: NuevaDevolucionDemo): ActionResult => {
    if (!puedeGestionarDevoluciones) return { ok: false, message: 'Tu rol no puede registrar devoluciones.' };
    if (!input.pedido_id.trim() || !input.cliente.trim() || !input.sku) {
      return { ok: false, message: 'Completa pedido, cliente y SKU.' };
    }
    const numeros = state.devoluciones
      .map(d => Number(d.id.split('-').pop()))
      .filter(n => Number.isFinite(n));
    const siguiente = Math.max(0, ...numeros) + 1;
    const id = `RMA-2026-${String(siguiente).padStart(4, '0')}`;
    const nueva: DevolucionDemo = {
      id,
      pedido_id: input.pedido_id.trim(),
      cliente: input.cliente.trim(),
      sku: input.sku,
      descripcion: input.descripcion.trim() || input.sku,
      cantidad: Math.max(1, Math.floor(input.cantidad)),
      motivo: input.motivo.trim() || 'Sin motivo especificado',
      estado: 'RECIBIDO',
      fecha: ahora(),
      reingresada: 0,
    };
    ejecutarAccion('CREAR_DEVOLUCION', prev => agregarEvento(
      { ...prev, devoluciones: [nueva, ...prev.devoluciones] },
      actor,
      'Devolución recibida',
      `${id} · ${nueva.pedido_id} · ${nueva.cantidad} unds de ${nueva.sku}.`,
      'INFO',
    ));
    return { ok: true, message: `Devolución ${id} registrada.` };
  }, [state.devoluciones, actor, puedeGestionarDevoluciones]);

  const triarDevolucion = useCallback((
    id: string,
    decision: Exclude<DevolucionEstadoDemo, 'RECIBIDO' | 'EN_INSPECCION'>,
    reingresar: boolean,
  ): ActionResult => {
    if (!puedeGestionarDevoluciones) return { ok: false, message: 'Tu rol no puede triar devoluciones.' };
    const objetivo = state.devoluciones.find(d => d.id === id);
    if (!objetivo) return { ok: false, message: 'Devolución no encontrada.' };

    const reingreso = reingresar || decision === 'REINGRESADO';
    if (reingreso && objetivo.reingresada > 0) {
      return { ok: false, message: 'Esta devolución ya fue reingresada; no se puede duplicar el ingreso a inventario.' };
    }
    const cantidadReingreso = reingreso ? objetivo.cantidad : 0;
    const now = ahora();

    ejecutarAccion('TRIAR_DEVOLUCION', prev => {
      let next: DemoState = {
        ...prev,
        devoluciones: prev.devoluciones.map(d => d.id === id
          ? {
            ...d,
            estado: reingreso ? 'REINGRESADO' : decision,
            inspector: actor.usuario,
            reingresada: cantidadReingreso,
          }
          : d),
      };

      if (reingreso) {
        const fila = prev.inventario.find(i => i.sku === objetivo.sku);
        if (fila) {
          next = {
            ...next,
            inventario: next.inventario.map(i => i.id === fila.id
              ? { ...i, cantidad_disponible: i.cantidad_disponible + cantidadReingreso, actualizado: now }
              : i),
          };
        } else {
          next = {
            ...next,
            inventario: [
              {
                id: `inv-${Date.now()}`,
                sku: objetivo.sku,
                descripcion: objetivo.descripcion,
                ubicacion: 'DEVOLUCIONES',
                lote: `RMA-${id}`,
                cantidad_disponible: cantidadReingreso,
                cantidad_reservada: 0,
                cantidad_bloqueada: 0,
                clase_abc: 'C',
                actualizado: now,
              },
              ...next.inventario,
            ],
          };
        }
        next = {
          ...next,
          movimientos: [
            {
              id: `MOV-${Date.now()}`,
              fecha: now,
              sku: objetivo.sku,
              ubicacion: fila?.ubicacion ?? 'DEVOLUCIONES',
              tipo: 'REINGRESO',
              cantidad: cantidadReingreso,
              motivo: `Reingreso por devolución ${id}`,
              usuario: actor.usuario,
            },
            ...next.movimientos,
          ],
        };
      }

      return agregarEvento(
        next,
        actor,
        'Devolución triada',
        `${id} · ${objetivo.sku} · decisión ${reingreso ? 'REINGRESADO' : decision}${reingreso ? ` (${cantidadReingreso} unds al inventario)` : ''}.`,
        reingreso ? 'SUCCESS' : 'INFO',
      );
    });

    return {
      ok: true,
      message: reingreso
        ? `${id}: ${cantidadReingreso} unidad(es) reingresadas al inventario.`
        : `${id}: clasificada como ${decision}.`,
    };
  }, [state.devoluciones, actor, puedeGestionarDevoluciones]);

  const eliminarDevolucion = useCallback((id: string): ActionResult => {
    if (!puedeGestionarDevoluciones) return { ok: false, message: 'Tu rol no puede eliminar devoluciones.' };
    const objetivo = state.devoluciones.find(d => d.id === id);
    if (!objetivo) return { ok: false, message: 'Devolución no encontrada.' };
    ejecutarAccion('ELIMINAR_DEVOLUCION', prev => agregarEvento(
      { ...prev, devoluciones: prev.devoluciones.filter(d => d.id !== id) },
      actor,
      'Devolución eliminada',
      `${id} · ${objetivo.cliente} · ${objetivo.sku}.`,
      'WARNING',
    ));
    return { ok: true, message: `Devolución ${id} eliminada.` };
  }, [state.devoluciones, actor, puedeGestionarDevoluciones]);

  // ─── IMPORTACIÓN MASIVA ────────────────────────────────────────────────

  const importarDatos = useCallback((
    tabla: TablaImportable,
    filas: Record<string, unknown>[],
    modo: ModoImportacion,
  ): ImportacionDemoResultado => {
    const permitido =
      tabla === 'skus' ? puedeGestionarCatalogo :
      tabla === 'inventario' ? puedeGestionarInventario :
      tabla === 'pedidos' ? hasPermission(actor.rol, 'pedidos:manage') :
      tabla === 'devoluciones' ? puedeGestionarDevoluciones : false;

    if (!permitido) {
      return { ok: false, message: 'Tu rol no tiene permiso para importar en esa tabla.', exitosos: 0, fallidos: 0, errores: [] };
    }
    if (!Array.isArray(filas) || filas.length === 0) {
      return { ok: false, message: 'El archivo no contiene registros.', exitosos: 0, fallidos: 0, errores: [] };
    }
    if (modo === 'REPLACE' && !esAdmin) {
      return { ok: false, message: 'Solo un administrador puede reemplazar una tabla completa.', exitosos: 0, fallidos: 0, errores: [] };
    }

    const errores: ImportacionDemoResultado['errores'] = [];
    const normalizadas: Record<string, unknown>[] = [];
    filas.forEach((fila, indice) => {
      const resultado = normalizarFila(tabla, fila);
      if (resultado.value && resultado.errors.length === 0) {
        normalizadas.push(resultado.value);
      } else {
        resultado.errors.forEach(error => errores.push({ fila: indice + 2, ...error }));
      }
    });

    if (normalizadas.length === 0) {
      return {
        ok: false,
        message: 'Ninguna fila pasó la validación. Revisa los campos obligatorios.',
        exitosos: 0,
        fallidos: filas.length,
        errores,
      };
    }

    const now = ahora();
    let insertados = 0;
    let actualizados = 0;
    let omitidos = 0;
    let siguiente: DemoState = state;

    if (tabla === 'skus') {
      const base = modo === 'REPLACE' ? [] : [...state.skus];
      normalizadas.forEach(fila => {
        const sku = String(fila.sku);
        const indice = base.findIndex(item => item.sku === sku);
        if (indice >= 0) {
          if (modo === 'INSERT') { omitidos += 1; return; }
          base[indice] = {
            ...base[indice],
            nombre: String(fila.nombre),
            clase_abc: fila.clase_abc as 'A' | 'B' | 'C',
            peso_kg: Number(fila.peso_kg ?? 0),
            valor_unitario: Number(fila.valor_unitario ?? 0),
            activo: Boolean(fila.activo),
            updated_at: now,
          };
          actualizados += 1;
        } else {
          base.unshift({
            id: `sku-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sku,
            nombre: String(fila.nombre),
            clase_abc: fila.clase_abc as 'A' | 'B' | 'C',
            peso_kg: Number(fila.peso_kg ?? 0),
            valor_unitario: Number(fila.valor_unitario ?? 0),
            activo: Boolean(fila.activo),
            created_at: now,
            updated_at: now,
          });
          insertados += 1;
        }
      });
      siguiente = { ...siguiente, skus: base };
    }

    if (tabla === 'inventario') {
      const base = modo === 'REPLACE' ? [] : [...state.inventario];
      const movimientos = modo === 'REPLACE' ? [] : [...state.movimientos];
      const nuevosMovimientos: MovimientoDemo[] = [];
      normalizadas.forEach(fila => {
        const sku = String(fila.sku);
        const ubicacion = String(fila.ubicacion);
        const lote = String(fila.lote) || 'L-DEMO';
        const indice = base.findIndex(item => item.sku === sku && item.ubicacion === ubicacion && item.lote === lote);
        if (indice >= 0) {
          if (modo === 'INSERT') { omitidos += 1; return; }
          base[indice] = {
            ...base[indice],
            descripcion: String(fila.descripcion),
            cantidad_disponible: Number(fila.cantidad_disponible),
            clase_abc: fila.clase_abc as 'A' | 'B' | 'C',
            actualizado: now,
          };
          actualizados += 1;
        } else {
          base.unshift({
            id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sku,
            descripcion: String(fila.descripcion),
            ubicacion,
            lote,
            cantidad_disponible: Number(fila.cantidad_disponible),
            cantidad_reservada: 0,
            cantidad_bloqueada: 0,
            clase_abc: fila.clase_abc as 'A' | 'B' | 'C',
            actualizado: now,
          });
          insertados += 1;
          nuevosMovimientos.push({
            id: `MOV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fecha: now,
            sku,
            ubicacion,
            tipo: 'ENTRADA',
            cantidad: Number(fila.cantidad_disponible),
            motivo: 'Importación masiva de inventario',
            usuario: actor.usuario,
          });
        }
      });
      siguiente = {
        ...siguiente,
        inventario: base,
        movimientos: [...nuevosMovimientos, ...movimientos],
      };
    }

    if (tabla === 'pedidos') {
      const base = modo === 'REPLACE' ? [] : [...state.pedidos];
      const estadosValidos: PedidoEstado[] = [
        'NUEVO', 'VALIDADO', 'EN_OLA', 'PICKING', 'PACKING', 'LISTO_DESPACHO',
        'DESPACHADO', 'ENTREGADO', 'DEVUELTO', 'CANCELADO', 'EXCEPCION',
      ];
      normalizadas.forEach(fila => {
        const idPedido = String(fila.id_pedido);
        const indice = base.findIndex(item => item.id_pedido === idPedido);
        const canal = state.canales.find(c =>
          c.id === fila.canal || c.nombre.toLowerCase() === String(fila.canal).toLowerCase(),
        );
        const sku = state.skus.find(item => item.sku === String(fila.sku));
        const inventarioSku = state.inventario.find(item => item.sku === String(fila.sku));
        const cantidad = Number(fila.cantidad);
        const prioridad = Number(fila.prioridad);
        const sla = Number(fila.sla_horas);
        const estado = estadosValidos.includes(fila.estado as PedidoEstado)
          ? fila.estado as PedidoEstado
          : 'NUEVO';
        const metadata: Record<string, unknown> = {
          cliente: String(fila.cliente),
          canal_label: canal?.nombre ?? String(fila.canal),
          sku: String(fila.sku),
          descripcion: String(fila.descripcion),
          ubicacion: String(fila.ubicacion) || inventarioSku?.ubicacion || 'A-01-01',
        };

        if (indice >= 0) {
          if (modo === 'INSERT') { omitidos += 1; return; }
          const actual = base[indice];
          const valorUnitario = sku?.valor_unitario
            ?? actual.valor_total / Math.max(1, actual.total_unidades);
          base[indice] = {
            ...actual,
            total_unidades: cantidad,
            prioridad,
            sla_horas: sla,
            estado,
            metadata_json: metadata,
            valor_total: cantidad * valorUnitario,
            updated_at: now,
          };
          actualizados += 1;
        } else {
          base.unshift({
            id: `ped-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            id_pedido: idPedido,
            id_canal: canal?.id ?? String(fila.canal),
            id_cliente: `CLI-${Date.now().toString().slice(-6)}`,
            canal_pedido_id: `${String(canal?.nombre ?? fila.canal).slice(0, 3).toUpperCase()}-2026-${Date.now().toString().slice(-6)}`,
            fecha_creacion: now,
            fecha_promesa: new Date(Date.now() + sla * 3_600_000).toISOString(),
            sla_horas: sla,
            estado,
            prioridad,
            total_lineas: 1,
            total_unidades: cantidad,
            valor_total: cantidad * (sku?.valor_unitario ?? 99_900),
            metadata_json: metadata,
            created_at: now,
            updated_at: now,
          });
          insertados += 1;
        }
      });
      siguiente = { ...siguiente, pedidos: base };
    }

    if (tabla === 'devoluciones') {
      const base = modo === 'REPLACE' ? [] : [...state.devoluciones];
      const estadosValidos: DevolucionEstadoDemo[] = [
        'RECIBIDO', 'EN_INSPECCION', 'REINGRESADO', 'REPROCESO', 'MERMA', 'DONACION',
      ];
      normalizadas.forEach(fila => {
        const id = String(fila.id);
        const indice = base.findIndex(item => item.id === id);
        const estado = estadosValidos.includes(fila.estado as DevolucionEstadoDemo)
          ? fila.estado as DevolucionEstadoDemo
          : 'RECIBIDO';
        const datos = {
          pedido_id: String(fila.pedido_id),
          cliente: String(fila.cliente),
          sku: String(fila.sku),
          descripcion: String(fila.descripcion),
          cantidad: Number(fila.cantidad),
          motivo: String(fila.motivo),
          estado,
          reingresada: Number(fila.reingresada ?? 0),
        };
        if (indice >= 0) {
          if (modo === 'INSERT') { omitidos += 1; return; }
          base[indice] = { ...base[indice], ...datos };
          actualizados += 1;
        } else {
          base.unshift({ id, ...datos, fecha: now });
          insertados += 1;
        }
      });
      siguiente = { ...siguiente, devoluciones: base };
    }

    const exitosos = insertados + actualizados;
    const fallidos = errores.length + omitidos;
    const etiquetas: Record<TablaImportable, string> = {
      pedidos: 'pedidos',
      skus: 'SKUs',
      inventario: 'inventario',
      devoluciones: 'devoluciones',
    };

    if (exitosos === 0) {
      return {
        ok: false,
        message: `No se importó ningún registro. ${omitidos} clave(s) ya existían; usa el modo Insertar/Actualizar.`,
        exitosos,
        fallidos,
        errores,
      };
    }

    const cambios: Partial<DemoState> =
      tabla === 'skus' ? { skus: siguiente.skus } :
      tabla === 'inventario' ? { inventario: siguiente.inventario, movimientos: siguiente.movimientos } :
      tabla === 'pedidos' ? { pedidos: siguiente.pedidos } :
      { devoluciones: siguiente.devoluciones };

    ejecutarAccion(`IMPORTAR_${tabla.toUpperCase()}`, prev => agregarEvento(
      { ...prev, ...cambios } as DemoState,
      actor,
      'Importación masiva',
      `${exitosos} registro(s) en ${etiquetas[tabla]} (${modo}). ${omitidos} omitido(s) por clave existente.`,
      'SUCCESS',
    ));

    return {
      ok: true,
      message: `${exitosos} registro(s) importados en ${etiquetas[tabla]}.`
        + (omitidos > 0 ? ` ${omitidos} omitido(s).` : '')
        + (errores.length > 0 ? ` ${errores.length} fila(s) con errores.` : ''),
      exitosos,
      fallidos,
      errores,
    };
  }, [
    state, actor, esAdmin, puedeGestionarCatalogo, puedeGestionarInventario, puedeGestionarDevoluciones,
  ]);

  // ─── CONFIGURACIÓN ─────────────────────────────────────────────────────

  const actualizarConfig = useCallback((cambios: Partial<ConfigDemo>) => {
    const soloReglas = Object.keys(cambios).length === 1 && !!cambios.reglas_activas;
    if (!esAdmin && !(soloReglas && puede('reglas_calidad:manage'))) return;
    ejecutarAccion(soloReglas ? 'ACTUALIZAR_REGLAS' : 'ACTUALIZAR_CONFIG', prev => agregarEvento(
      {
        ...prev,
        config: {
          ...prev.config,
          ...cambios,
          reglas_activas: cambios.reglas_activas ?? prev.config.reglas_activas,
        },
      },
      actor,
      'Configuración actualizada',
      `Parámetros del WMS modificados por ${actor.usuario}.`,
      'INFO',
    ));
  }, [actor, esAdmin]);

  const resetDemo = useCallback(() => {
    ejecutarAccion('RESET_DEMO', () => {
      const fresh = crearEstadoInicial();
      return agregarEvento(fresh, actor, 'Datos demo reiniciados', 'Se regeneraron pedidos, olas, tareas y bitácora para todos los roles.', eventoTipo('WARNING'));
    });
  }, [actor]);

  const value = useMemo<WmsDataContextType>(() => ({
    ...state,
    conexion,
    sincronizarAhora: cargarRemoto,
    crearOla,
    iniciarPicking,
    completarPicking,
    completarPacking,
    crearManifiesto,
    cancelarPedidos,
    crearPedido,
    crearUsuario,
    actualizarUsuario,
    eliminarUsuario,
    crearSKU,
    actualizarSKU,
    eliminarSKU,
    crearCanal,
    actualizarCanal,
    eliminarCanal,
    crearTransportadora,
    actualizarTransportadora,
    eliminarTransportadora,
    crearInventario,
    ajustarInventario,
    eliminarInventario,
    crearDevolucion,
    triarDevolucion,
    eliminarDevolucion,
    importarDatos,
    actualizarConfig,
    resetDemo,
  }), [
    state, conexion, cargarRemoto, crearOla, iniciarPicking, completarPicking, completarPacking, crearManifiesto,
    cancelarPedidos, crearPedido, crearUsuario, actualizarUsuario, eliminarUsuario,
    crearSKU, actualizarSKU, eliminarSKU, crearCanal, actualizarCanal, eliminarCanal,
    crearTransportadora, actualizarTransportadora, eliminarTransportadora,
    crearInventario, ajustarInventario, eliminarInventario,
    crearDevolucion, triarDevolucion, eliminarDevolucion, importarDatos, actualizarConfig, resetDemo,
  ]);

  return <WmsDataContext.Provider value={value}>{children}</WmsDataContext.Provider>;
}

export function useWmsData(): WmsDataContextType {
  const ctx = useContext(WmsDataContext);
  if (!ctx) {
    throw new Error('useWmsData debe usarse dentro de <WmsDataProvider>');
  }
  return ctx;
}
