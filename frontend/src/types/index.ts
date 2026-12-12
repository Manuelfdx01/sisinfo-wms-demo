// ============================================================================
// TIPOS CENTRALES - WMS E-commerce Fulfillment
// Alineados con: Modelo de datos (Sección 9), RBAC (Sección 13.3), KPIs (Sección 14)
// ============================================================================

// ─── ENUMS ────────────────────────────────────────────────────────────────

export type UserRole =
  | 'PICKER'
  | 'PACKER'
  | 'COORDINADOR_INBOUND'
  | 'COORDINADOR_ALMACENAMIENTO'
  | 'COORDINADOR_OLAS'
  | 'COORDINADOR_OUTBOUND'
  | 'COORDINADOR_DEVOLUCIONES'
  | 'ANALISTA_DATOS'
  | 'ADMIN_WMS'
  | 'ADMIN_SISTEMA';

export type PedidoEstado =
  | 'NUEVO'
  | 'VALIDADO'
  | 'EN_OLA'
  | 'PICKING'
  | 'PACKING'
  | 'LISTO_DESPACHO'
  | 'DESPACHADO'
  | 'ENTREGADO'
  | 'DEVUELTO'
  | 'CANCELADO'
  | 'EXCEPCION';

export type OlaEstado = 'ABIERTA' | 'CERRADA' | 'EN_PROCESO' | 'COMPLETADA' | 'CANCELADA';
export type OlaTipoSLA = 'MISMO_DIA' | 'ESTANDAR' | 'PROGRAMADA';

export type PickingEstado = 'PENDIENTE' | 'ASIGNADA' | 'EN_PROGRESO' | 'COMPLETADA' | 'EXCEPCION' | 'CANCELADA';
export type PackingEstado = 'PENDIENTE' | 'VERIFICANDO' | 'PESANDO' | 'ETIQUETANDO' | 'LISTO_DESPACHO' | 'EXCEPCION';

export type DevolucionEstadoTriage =
  | 'RECIBIDO'
  | 'INSPECCION_RAPIDA'
  | 'INSPECCION_DETALLADA'
  | 'REACONDICIONAR'
  | 'DESCARTAR'
  | 'DONAR'
  | 'REINGRESADO'
  | 'CERRADO';

export type CanalTipo = 'MARKETPLACE' | 'TIENDA_PROPIA' | 'OMS' | 'ERP';
export type TransportadoraServicio = 'EXPRESS_24H' | 'ESTANDAR_48H' | 'MISMO_DIA' | 'NORMAL' | 'RAPIDO' | 'ECONOMICO';

export type UbicacionZona = 'PICKING_A' | 'PICKING_B' | 'PICKING_C' | 'REABAST' | 'DEVOLUCIONES' | 'RECEPCION' | 'DESPACHO';
export type UbicacionTipo = 'PISO' | 'ESTANTERIA' | 'DINAMICA' | 'CARROUSEL';
export type ClaseABC = 'A' | 'B' | 'C';

export type EventoTipoProceso = 'PEDIDO' | 'OLA' | 'PICKING_TAREA' | 'PACKING_TAREA' | 'DEVOLUCION' | 'MANIFIESTO' | 'INVENTARIO';
export type EventoTipo =
  // Pedido
  | 'CREADO' | 'VALIDADO' | 'ASIGNADO_OLA' | 'LIBERADO' | 'CANCELADO'
  // Ola
  | 'OLA_CREADA' | 'OLA_CERRADA' | 'OLA_LIBERADA' | 'OLA_COMPLETADA'
  // Picking
  | 'PICK_INICIO' | 'PICK_FIN' | 'EXCEPCION_FALTANTE' | 'EXCEPCION_DANO'
  // Packing
  | 'PACK_INICIO' | 'VERIFICACION_FIN' | 'PESAJE' | 'ETIQUETADO' | 'LISTO'
  // Devolución
  | 'RECIBIDA' | 'TRIAGE_INICIO' | 'TRIAGE_FIN' | 'INSPECCION_INICIO' | 'INSPECCION_FIN' | 'REINGRESO'
  // Manifiesto
  | 'MANIFIESTO_CREADO' | 'MANIFIESTO_CONFIRMADO' | 'RECOGIDO';

// ─── INTERFACES BASE ──────────────────────────────────────────────────────

export interface BaseEntity {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ─── USUARIOS Y RBAC ──────────────────────────────────────────────────────

export interface Usuario extends BaseEntity {
  id_usuario: string;
  email: string;
  nombre: string;
  rol: UserRole;
  zona_asignada?: UbicacionZona | 'TODAS';
  activo: boolean;
  auth_provider: 'LOCAL' | 'KEYCLOAK' | 'AZURE_AD' | 'GOOGLE';
  ultimo_acceso?: string;
}

export interface AuthState {
  user: Usuario | null;
  access_token: string | null;
  refresh_token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

// ─── MAESTROS ─────────────────────────────────────────────────────────────

export interface Canal extends BaseEntity {
  id_canal: string;
  nombre: string;
  tipo: CanalTipo;
  api_endpoint?: string;
  activo: boolean;
  config_json: Record<string, unknown>;
}

export interface Transportadora extends BaseEntity {
  id_transportadora: string;
  nombre: string;
  api_endpoint?: string;
  servicios: TransportadoraServicio[];
  genera_etiqueta: boolean;
  genera_tracking: boolean;
  activo: boolean;
}

export interface SKU extends BaseEntity {
  sku: string;
  ean?: string;
  nombre: string;
  descripcion?: string;
  clase_abc: ClaseABC;
  peso_kg: number;
  largo_cm?: number;
  ancho_cm?: number;
  alto_cm?: number;
  valor_unitario?: number;
  requiere_lote: boolean;
  requiere_vencimiento: boolean;
  activo: boolean;
}

export interface Ubicacion extends BaseEntity {
  id_ubicacion: string;
  zona: UbicacionZona;
  tipo: UbicacionTipo;
  capacidad_max: number;
  ocupacion_actual: number;
  clase_abc?: ClaseABC;
  coordenadas_json?: { x: number; y: number; z: number };
  activa: boolean;
}

// ─── PEDIDOS ──────────────────────────────────────────────────────────────

export interface LineaPedido {
  id_linea: string;
  id_pedido: string;
  sku: string;
  cantidad: number;
  cantidad_pickeda: number;
  cantidad_empaquetada: number;
  ubicacion_sugerida?: string;
  precio_unitario: number;
  subtotal: number;
  sku_info?: SKU;
}

export interface Pedido extends BaseEntity {
  id_pedido: string;
  id_canal: string;
  id_cliente: string;
  canal_pedido_id?: string;
  fecha_creacion: string;
  fecha_promesa: string;
  sla_horas: number;
  estado: PedidoEstado;
  prioridad: number;
  total_lineas: number;
  total_unidades: number;
  valor_total: number;
  metadata_json: Record<string, unknown>;
  lineas?: LineaPedido[];
  canal?: Canal;
  ola_id?: string;
}

// ─── OLAS ─────────────────────────────────────────────────────────────────

export interface Ola extends BaseEntity {
  id_ola: string;
  fecha_liberacion: string;
  tipo_sla: OlaTipoSLA;
  estado: OlaEstado;
  total_pedidos: number;
  total_lineas: number;
  total_unidades: number;
  cutoff_hora?: string;
  metadata_json: Record<string, unknown>;
  pedidos?: Pedido[];
}

export interface OlaConPedidos extends Ola {
  pedidos: Pedido[];
}

// ─── INVENTARIO ───────────────────────────────────────────────────────────

export interface Inventario {
  sku: string;
  id_ubicacion: string;
  lote: string;
  fecha_vencimiento?: string;
  cantidad_disponible: number;
  cantidad_reservada: number;
  cantidad_bloqueada: number;
  ultima_actualizacion: string;
  sku_info?: SKU;
  ubicacion_info?: Ubicacion;
}

// ─── PICKING ──────────────────────────────────────────────────────────────

export interface PickingTarea extends BaseEntity {
  id_tarea: string;
  id_ola: string;
  id_pedido: string;
  id_linea_pedido?: string;
  sku: string;
  id_ubicacion_origen: string;
  id_ubicacion_destino: string;
  cantidad_solicitada: number;
  cantidad_pickeda: number;
  estado: PickingEstado;
  id_picker?: string;
  tiempo_estimado_seg?: number;
  tiempo_inicio?: string;
  tiempo_fin?: string;
  duracion_real_seg?: number;
  excepciones_json: ExceptionRecord[];
  picker?: Usuario;
  ubicacion_origen?: Ubicacion;
  ubicacion_destino?: Ubicacion;
}

export interface ExceptionRecord {
  tipo: 'FALTANTE' | 'DANO' | 'UBICACION_INCORRECTA' | 'OTRO';
  descripcion: string;
  accion: 'REPORTADO' | 'REEMPLAZADO' | 'OMITIDO' | 'ESCALADO';
  timestamp: string;
  usuario_id: string;
}

// ─── PACKING ──────────────────────────────────────────────────────────────

export interface PackingEstacion extends BaseEntity {
  id_estacion: string;
  codigo: string;
  id_transportadora?: string;
  tiene_bascula: boolean;
  tiene_impresora: boolean;
  estado: 'LIBRE' | 'OCUPADA' | 'MANTENIMIENTO' | 'FUERA_SERVICIO';
  transportadora?: Transportadora;
}

export interface PackingTarea extends BaseEntity {
  id_tarea: string;
  id_pedido: string;
  id_estacion?: string;
  id_packer?: string;
  peso_real_kg?: number;
  dimensoes_cm?: string;
  etiqueta_generada: boolean;
  guia_transportadora?: string;
  url_etiqueta?: string;
  url_tracking?: string;
  estado: PackingEstado;
  tiempo_inicio?: string;
  tiempo_fin?: string;
  duracion_real_seg?: number;
  verificacion_json: VerificacionRecord;
  packer?: Usuario;
  estacion?: PackingEstacion;
  pedido?: Pedido;
}

export interface VerificacionRecord {
  lineas_verificadas: { id_linea: string; cantidad: number; ok: boolean }[];
  peso_ok: boolean;
  dims_ok: boolean;
  observaciones?: string;
}

// ─── DEVOLUCIONES ─────────────────────────────────────────────────────────

export interface Devolucion extends BaseEntity {
  id_rma: string;
  id_pedido_original: string;
  id_cliente: string;
  canal_origen?: string;
  motivo: string;
  motivo_detalle?: string;
  estado_triage: DevolucionEstadoTriage;
  estado_final?: 'STOCK_VENDIBLE' | 'REPROCESO' | 'MERMA' | 'DONACION' | 'PROVEEDOR';
  sku: string;
  cantidad: number;
  cantidad_reingresada: number;
  fecha_recepcion: string;
  fecha_inspeccion?: string;
  fecha_reingreso?: string;
  inspector_id?: string;
  notas_json: Record<string, unknown>;
  pedido_original?: Pedido;
  sku_info?: SKU;
  inspector?: Usuario;
}

// ─── EVENTOS PROCESO (Process Mining) ────────────────────────────────────

export interface EventoProceso extends BaseEntity {
  id_evento: number;
  timestamp: string;
  id_proceso: string;
  tipo_proceso: EventoTipoProceso;
  tipo_evento: EventoTipo;
  recurso?: string;
  duracion_seg?: number;
  metadata_json: Record<string, unknown>;
}

// ─── KPIs Y ANALÍTICA ─────────────────────────────────────────────────────

export interface KPISnapshot {
  timestamp: string;
  ciclo_promedio_horas: number;
  pedido_perfecto_pct: number;
  productividad_picking: number;
  personal_normal: number;
  personal_pico: number;
  capacidad_pedidos_dia: number;
  eficiencia_flujo_pct: number;
  wip_promedio: number;
  reingreso_devoluciones_dias: number;
  quiebres_picking_pct: number;
  utilizacion_restriccion_pct: number;
  disponibilidad_wms_pct: number;
}

export interface KPIHistorico {
  fecha: string;
  valores: Record<string, number>;
}

export interface AnalisisCuelloBotella {
  recurso: string;
  capacidad_actual: number;
  demanda_actual: number;
  utilizacion_pct: number;
  es_restriccion: boolean;
  tendencia: 'SUBIENDO' | 'BAJANDO' | 'ESTABLE';
  proyeccion_7dias: number;
}

export interface SimulacionTOCResultado {
  paso: number;
  nombre: string;
  restriccion: string;
  capacidad: number;
  accion: string;
  mejora_pct: number;
}

// ─── IMPORT/EXPORT ────────────────────────────────────────────────────────

export type ExportFormat = 'CSV' | 'XLSX' | 'JSON' | 'SQL';
export type ImportFormat = 'CSV' | 'XLSX' | 'JSON';

export interface ExportConfig {
  formato: ExportFormat;
  tablas: string[];
  filtros?: Record<string, unknown>;
  incluir_relaciones: boolean;
  fecha_desde?: string;
  fecha_hasta?: string;
}

export interface ImportConfig {
  formato: ImportFormat;
  tabla: string;
  archivo: File;
  modo: 'INSERT' | 'UPSERT' | 'REPLACE';
  validar_reglas_calidad: boolean;
  mapeo_columnas?: Record<string, string>;
}

export interface ImportResult {
  exitosos: number;
  fallidos: number;
  errores: { fila: number; campo: string; mensaje: string }[];
  resumen: string;
}

// ─── DASHBOARD Y REPORTES ─────────────────────────────────────────────────

export interface DashboardMetricas {
  kpis_actuales: KPISnapshot;
  kpis_historicos_7d: KPIHistorico[];
  cuellos_botella: AnalisisCuelloBotella[];
  alertas_activas: Alerta[];
  pedidos_riesgo_sla: Pedido[];
  utilizacion_recursos: UtilizacionRecurso[];
}

export interface Alerta {
  id: string;
  tipo: 'WARNING' | 'CRITICAL' | 'INFO';
  mensaje: string;
  recurso?: string;
  timestamp: string;
  leida: boolean;
}

export interface UtilizacionRecurso {
  recurso_id: string;
  recurso_tipo: 'PICKER' | 'PACKER' | 'ESTACION' | 'UBICACION';
  nombre: string;
  utilizacion_pct: number;
  estado: 'LIBRE' | 'OCUPADO' | 'SOBRECARGA' | 'MANTENIMIENTO';
  tareas_pendientes: number;
}

export interface ReporteConfig {
  nombre: string;
  tipo: 'KPIS_DIARIOS' | 'CUERLO_BOTELLA' | 'PRODUCTIVIDAD' | 'CALIDAD' | 'INVENTARIO' | 'DEVOLUCIONES' | 'PERSONALIZADO';
  parametros: Record<string, unknown>;
  formato_salida: ExportFormat;
  programacion?: 'DIARIO' | 'SEMANAL' | 'MENSUAL' | 'BAJO_DEMANDA';
  destinatarios: string[];
}

// ─── UTILIDADES ───────────────────────────────────────────────────────────

export type RolePermissions = {
  [key in UserRole]?: string[];
};

export const ROLE_PERMISSIONS: RolePermissions = {
  PICKER: ['picking:read', 'picking:execute', 'excepciones:create'],
  PACKER: ['packing:read', 'packing:execute', 'etiquetas:generate', 'verificacion:execute'],
  COORDINADOR_INBOUND: [
    'recepcion:read', 'recepcion:manage', 'citas:manage', 'inventario:read',
    'inventario:manage', 'skus:read', 'canales:manage', 'reglas_calidad:manage',
  ],
  COORDINADOR_ALMACENAMIENTO: [
    'ubicaciones:manage', 'ubicaciones:read', 'slotting:manage',
    'reabastecimiento:manage', 'inventario:read', 'inventario:manage',
    'skus:read', 'skus:manage', 'canales:manage', 'reglas_calidad:manage', 'pedidos:read',
  ],
  COORDINADOR_OLAS: [
    'olas:read', 'olas:manage', 'olas:create', 'pedidos:read', 'pedidos:create',
    'pedidos:manage', 'pedidos:assign_ola', 'picking:read', 'packing:read',
    'despacho:read', 'despacho:manage', 'manifiestos:manage',
  ],
  COORDINADOR_OUTBOUND: [
    'despacho:read', 'despacho:manage', 'manifiestos:manage',
    'transportadoras:manage', 'pedidos:read', 'packing:read',
  ],
  COORDINADOR_DEVOLUCIONES: [
    'devoluciones:read', 'devoluciones:manage', 'triaje:execute',
    'reingreso:execute', 'inventario:read', 'pedidos:read',
  ],
  ANALISTA_DATOS: [
    'analytics:read', 'reportes:generate', 'eventos:read', 'kpis:read',
    'process_mining:read', 'import_export:read', 'export:execute',
    'import:execute', 'pedidos:read', 'inventario:read',
  ],
  ADMIN_WMS: ['*'],
  ADMIN_SISTEMA: ['*'],
};

export function hasPermission(userRole: UserRole, permission: string): boolean {
  const perms = ROLE_PERMISSIONS[userRole];
  if (!perms) return false;
  if (perms.includes('*')) return true;
  return perms.includes(permission);
}

export function getRoleDisplayName(role: UserRole): string {
  const names: Record<UserRole, string> = {
    PICKER: 'Picker / Preparador',
    PACKER: 'Packer / Empaquetador',
    COORDINADOR_INBOUND: 'Coordinador Inbound',
    COORDINADOR_ALMACENAMIENTO: 'Coordinador Almacenamiento',
    COORDINADOR_OLAS: 'Coordinador Olas',
    COORDINADOR_OUTBOUND: 'Coordinador Outbound',
    COORDINADOR_DEVOLUCIONES: 'Coordinador Devoluciones',
    ANALISTA_DATOS: 'Analista de Datos',
    ADMIN_WMS: 'Administrador WMS',
    ADMIN_SISTEMA: 'Administrador Sistema',
  };
  return names[role] || role;
}

export function getRoleColor(role: UserRole): string {
  const colors: Record<UserRole, string> = {
    PICKER: 'bg-blue-100 text-blue-800',
    PACKER: 'bg-green-100 text-green-800',
    COORDINADOR_INBOUND: 'bg-purple-100 text-purple-800',
    COORDINADOR_ALMACENAMIENTO: 'bg-indigo-100 text-indigo-800',
    COORDINADOR_OLAS: 'bg-orange-100 text-orange-800',
    COORDINADOR_OUTBOUND: 'bg-red-100 text-red-800',
    COORDINADOR_DEVOLUCIONES: 'bg-pink-100 text-pink-800',
    ANALISTA_DATOS: 'bg-teal-100 text-teal-800',
    ADMIN_WMS: 'bg-gray-100 text-gray-800',
    ADMIN_SISTEMA: 'bg-black text-white',
  };
  return colors[role] || 'bg-gray-100 text-gray-800';
}