// ============================================================================
// SERVICIO API - WMS E-commerce Fulfillment
// Conexión con backend (FastAPI/Spring Boot) + Mock para demo
// ============================================================================

import axios, { AxiosInstance, AxiosError, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import type {
  Usuario, Pedido, Ola, SKU, Ubicacion, Inventario,
  PickingTarea, PackingTarea, PackingEstacion, Devolucion,
  EventoProceso, KPISnapshot, AnalisisCuelloBotella,
  ExportConfig, ImportConfig, ImportResult,
  PaginatedResponse, ApiError, TokenResponse,
  Canal, Transportadora, ExceptionRecord, VerificacionRecord,
  DashboardMetricas, KPIHistorico, SimulacionTOCResultado,
  UtilizacionRecurso, Alerta, ReporteConfig, DevolucionEstadoTriage, ExportFormat
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

// La API compartida solo se activa cuando se configura explícitamente.
// Sin esta variable la aplicación conserva el modo local con localStorage.
export const DEMO_API_ENABLED = Boolean(import.meta.env.VITE_API_URL);

// ─── CONFIGURACIÓN AXIOS ──────────────────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Interceptor para refresh token
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          const response = await axios.post<TokenResponse>(`${API_BASE_URL}/auth/refresh`, {
            refresh_token: refreshToken,
          });
          const { access_token, refresh_token: newRefreshToken } = response.data;
          localStorage.setItem('access_token', access_token);
          localStorage.setItem('refresh_token', newRefreshToken);
          if (originalRequest.headers) {
            originalRequest.headers.Authorization = `Bearer ${access_token}`;
          }
          return api(originalRequest);
        }
      } catch {
        // Refresh falló - limpiar solo autenticación, conservar la demo local
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// ─── WRAPPER: DEVUELVE DIRECTAMENTE EL BODY (response.data) ───────────────
// Así las páginas consumen `Pedido[]`, `ImportResult`, `Blob`, etc. sin .data

const http = {
  get: <T = unknown>(url: string, config?: AxiosRequestConfig) =>
    api.get<T>(url, config).then(r => r.data),
  post: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    api.post<T>(url, data, config).then(r => r.data),
  put: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    api.put<T>(url, data, config).then(r => r.data),
  patch: <T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    api.patch<T>(url, data, config).then(r => r.data),
  delete: <T = unknown>(url: string, config?: AxiosRequestConfig) =>
    api.delete<T>(url, config).then(r => r.data),
};

// ─── TIPOS PARA REQUESTS ──────────────────────────────────────────────────

interface PaginationParams {
  page?: number;
  page_size?: number;
  search?: string;
  ordenar_por?: string;
  orden?: 'asc' | 'desc';
}

interface PedidoFilters extends PaginationParams {
  estado?: string;
  id_canal?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  sla_riesgo?: boolean;
}

interface OlaFilters extends PaginationParams {
  estado?: string;
  tipo_sla?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
}

// ─── SERVICIOS POR MÓDULO ─────────────────────────────────────────────────

// Auth
export const authService = {
  login: (credentials: { email: string; password: string }) =>
    http.post<TokenResponse>('/auth/login', credentials),

  logout: () => http.post('/auth/logout'),

  refresh: (refreshToken: string) =>
    http.post<TokenResponse>('/auth/refresh', { refresh_token: refreshToken }),

  me: () => http.get<Usuario>('/auth/me'),

  changePassword: (data: { current: string; new: string }) =>
    http.post('/auth/change-password', data),
};

// Usuarios
export const usuariosService = {
  list: (params?: PaginationParams & { rol?: string; zona?: string }) =>
    http.get<PaginatedResponse<Usuario>>('/usuarios', { params }),

  get: (id: string) => http.get<Usuario>(`/usuarios/${id}`),

  create: (data: Partial<Usuario> & { password: string }) =>
    http.post<Usuario>('/usuarios', data),

  update: (id: string, data: Partial<Usuario>) =>
    http.put<Usuario>(`/usuarios/${id}`, data),

  delete: (id: string) => http.delete(`/usuarios/${id}`),

  assignZone: (id: string, zona: string) =>
    http.patch(`/usuarios/${id}/zona`, { zona }),

  toggleActive: (id: string, activo: boolean) =>
    http.patch(`/usuarios/${id}/activo`, { activo }),
};

// Canales
export const canalesService = {
  list: () => http.get<Canal[]>('/canales'),

  get: (id: string) => http.get<Canal>(`/canales/${id}`),

  create: (data: Partial<Canal>) => http.post<Canal>('/canales', data),

  update: (id: string, data: Partial<Canal>) => http.put<Canal>(`/canales/${id}`, data),

  delete: (id: string) => http.delete(`/canales/${id}`),

  testConnection: (id: string) => http.post(`/canales/${id}/test`),
};

// Transportadoras
export const transportadorasService = {
  list: () => http.get<Transportadora[]>('/transportadoras'),

  get: (id: string) => http.get<Transportadora>(`/transportadoras/${id}`),

  create: (data: Partial<Transportadora>) => http.post<Transportadora>('/transportadoras', data),

  update: (id: string, data: Partial<Transportadora>) => http.put<Transportadora>(`/transportadoras/${id}`, data),

  delete: (id: string) => http.delete(`/transportadoras/${id}`),

  getServicios: (id: string) => http.get<string[]>(`/transportadoras/${id}/servicios`),

  testGuia: (id: string, data: any) => http.post(`/transportadoras/${id}/test-guia`, data),
};

// SKUs
export const skusService = {
  list: (params?: PaginationParams & { clase_abc?: string; activo?: boolean }) =>
    http.get<PaginatedResponse<SKU>>('/skus', { params }),

  get: (sku: string) => http.get<SKU>(`/skus/${sku}`),

  create: (data: Partial<SKU>) => http.post<SKU>('/skus', data),

  update: (sku: string, data: Partial<SKU>) => http.put<SKU>(`/skus/${sku}`, data),

  delete: (sku: string) => http.delete(`/skus/${sku}`),

  import: (file: File, config: ImportConfig) => {
    const formData = new FormData();
    formData.append('archivo', file);
    formData.append('config', JSON.stringify(config));
    return http.post<ImportResult>('/skus/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  export: (config: ExportConfig) =>
    http.post<Blob>('/skus/export', config, { responseType: 'blob' }),
};

// Ubicaciones
export const ubicacionesService = {
  list: (params?: PaginationParams & { zona?: string; activa?: boolean }) =>
    http.get<PaginatedResponse<Ubicacion>>('/ubicaciones', { params }),

  get: (id: string) => http.get<Ubicacion>(`/ubicaciones/${id}`),

  create: (data: Partial<Ubicacion>) => http.post<Ubicacion>('/ubicaciones', data),

  update: (id: string, data: Partial<Ubicacion>) => http.put<Ubicacion>(`/ubicaciones/${id}`, data),

  delete: (id: string) => http.delete(`/ubicaciones/${id}`),

  getOcupacion: (id: string) => http.get<{ ocupacion_actual: number; capacidad_max: number; pct: number }>(`/ubicaciones/${id}/ocupacion`),

  sugerirSlotting: (sku: string) => http.get<{ ubicacion_sugerida: string; razon: string }>(`/ubicaciones/slotting/${sku}`),
};

// Inventario
export const inventarioService = {
  list: (params?: PaginationParams & { sku?: string; ubicacion?: string; lote?: string; stock_bajo?: boolean }) =>
    http.get<PaginatedResponse<Inventario>>('/inventario', { params }),

  get: (sku: string, ubicacion: string, lote: string) =>
    http.get<Inventario>(`/inventario/${sku}/${ubicacion}/${lote}`),

  ajustar: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; motivo: string }) =>
    http.post('/inventario/ajustar', data),

  reservar: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; id_pedido: string }) =>
    http.post('/inventario/reservar', data),

  liberarReserva: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; id_pedido: string }) =>
    http.post('/inventario/liberar-reserva', data),

  movimientos: (params?: { sku?: string; ubicacion?: string; fecha_desde?: string; fecha_hasta?: string; tipo?: string }) =>
    http.get('/inventario/movimientos', { params }),

  conteoCiclico: (data: { id_ubicacion: string; sku: string; lote: string; cantidad_fisica: number; contador_id: string }) =>
    http.post('/inventario/conteo', data),
};

// Pedidos
export const pedidosService = {
  list: (params?: PedidoFilters) =>
    http.get<PaginatedResponse<Pedido>>('/pedidos', { params }),

  get: (id: string) => http.get<Pedido>(`/pedidos/${id}`),

  create: (data: Partial<Pedido>) => http.post<Pedido>('/pedidos', data),

  update: (id: string, data: Partial<Pedido>) => http.put<Pedido>(`/pedidos/${id}`, data),

  cancelar: (id: string, motivo: string) => http.post(`/pedidos/${id}/cancelar`, { motivo }),

  validar: (id: string) => http.post(`/pedidos/${id}/validar`),

  asignarOla: (id: string, id_ola: string) => http.post(`/pedidos/${id}/asignar-ola`, { id_ola }),

  getEventos: (id: string) => http.get<EventoProceso[]>(`/pedidos/${id}/eventos`),

  getTimeline: (id: string) => http.get(`/pedidos/${id}/timeline`),

  export: (config: ExportConfig) =>
    http.post<Blob>('/pedidos/export', config, { responseType: 'blob' }),

  // Bulk operations
  bulkAssignOla: (ids: string[], id_ola: string) => http.post('/pedidos/bulk/asignar-ola', { ids, id_ola }),

  bulkCancel: (ids: string[], motivo: string) => http.post('/pedidos/bulk/cancelar', { ids, motivo }),

  getEnRiesgoSLA: () => http.get<Pedido[]>('/pedidos/riesgo-sla'),
};

// Olás
export const olasService = {
  list: (params?: OlaFilters) =>
    http.get<PaginatedResponse<Ola>>('/olas', { params }),

  get: (id: string) => http.get<Ola>(`/olas/${id}`),

  create: (data: { tipo_sla: string; cutoff_hora?: string; pedidos_ids?: string[] }) =>
    http.post<Ola>('/olas', data),

  cerrar: (id: string) => http.post(`/olas/${id}/cerrar`),

  liberar: (id: string) => http.post(`/olas/${id}/liberar`),

  cancelar: (id: string) => http.post(`/olas/${id}/cancelar`),

  addPedidos: (id: string, pedidoIds: string[]) => http.post(`/olas/${id}/pedidos`, { pedido_ids: pedidoIds }),

  removePedido: (id: string, pedidoId: string) => http.delete(`/olas/${id}/pedidos/${pedidoId}`),

  getProgreso: (id: string) => http.get(`/olas/${id}/progreso`),

  getKPIs: (id: string) => http.get(`/olas/${id}/kpis`),

  optimizar: (id: string) => http.post(`/olas/${id}/optimizar`),
};

// Picking
export const pickingService = {
  listTareas: (params?: PaginationParams & { id_ola?: string; id_picker?: string; estado?: string }) =>
    http.get<PaginatedResponse<PickingTarea>>('/picking/tareas', { params }),

  getTarea: (id: string) => http.get<PickingTarea>(`/picking/tareas/${id}`),

  asignar: (id: string, id_picker: string) => http.post(`/picking/tareas/${id}/asignar`, { id_picker }),

  iniciar: (id: string) => http.post(`/picking/tareas/${id}/iniciar`),

  confirmar: (id: string, data: { cantidad_pickeda: number; excepciones?: ExceptionRecord[] }) =>
    http.post(`/picking/tareas/${id}/confirmar`, data),

  reportarExcepcion: (id: string, data: ExceptionRecord) =>
    http.post(`/picking/tareas/${id}/excepcion`, data),

  getMisTareas: (id_picker: string) => http.get<PickingTarea[]>(`/picking/mis-tareas/${id_picker}`),

  getEstadisticasPicker: (id_picker: string, fecha?: string) =>
    http.get(`/picking/estadisticas/${id_picker}`, { params: { fecha } }),

  getRutasOptimizadas: (id_ola: string) => http.get(`/picking/rutas/${id_ola}`),
};

// Packing
export const packingService = {
  listTareas: (params?: PaginationParams & { id_estacion?: string; id_packer?: string; estado?: string }) =>
    http.get<PaginatedResponse<PackingTarea>>('/packing/tareas', { params }),

  getTarea: (id: string) => http.get<PackingTarea>(`/packing/tareas/${id}`),

  asignarEstacion: (id: string, id_estacion: string) => http.post(`/packing/tareas/${id}/asignar-estacion`, { id_estacion }),

  iniciarVerificacion: (id: string) => http.post(`/packing/tareas/${id}/iniciar-verificacion`),

  verificarLinea: (id: string, data: { id_linea: string; cantidad: number; ok: boolean }) =>
    http.post(`/packing/tareas/${id}/verificar-linea`, data),

  registrarPeso: (id: string, peso_kg: number) => http.post(`/packing/tareas/${id}/peso`, { peso_kg }),

  registrarDimensiones: (id: string, dims: string) => http.post(`/packing/tareas/${id}/dimensiones`, { dimensoes_cm: dims }),

  generarEtiqueta: (id: string) => http.post(`/packing/tareas/${id}/etiqueta`),

  marcarListo: (id: string) => http.post(`/packing/tareas/${id}/listo`),

  getEstaciones: () => http.get<PackingEstacion[]>('/packing/estaciones'),

  getEstadisticasPacker: (id_packer: string, fecha?: string) =>
    http.get(`/packing/estadisticas/${id_packer}`, { params: { fecha } }),

  getColaEstacion: (id_estacion: string) => http.get<PackingTarea[]>(`/packing/cola/${id_estacion}`),
};

// Despacho / Manifiestos
export const despachoService = {
  listManifiestos: (params?: PaginationParams & { id_transportadora?: string; estado?: string; fecha?: string }) =>
    http.get<PaginatedResponse<any>>('/despacho/manifiestos', { params }),

  getManifiesto: (id: string) => http.get(`/despacho/manifiestos/${id}`),

  crearManifiesto: (data: { id_transportadora: string; pedido_ids: string[] }) =>
    http.post('/despacho/manifiestos', data),

  confirmarManifiesto: (id: string) => http.post(`/despacho/manifiestos/${id}/confirmar`),

  marcarRecogido: (id: string) => http.post(`/despacho/manifiestos/${id}/recogido`),

  getPedidosListos: (id_transportadora?: string) => http.get<Pedido[]>('/despacho/pedidos-listos', { params: { id_transportadora } }),

  imprimirManifiesto: (id: string) => http.get<Blob>(`/despacho/manifiestos/${id}/imprimir`, { responseType: 'blob' }),
};

// Devoluciones
export const devolucionesService = {
  list: (params?: PaginationParams & { estado_triage?: string; fecha_desde?: string; fecha_hasta?: string }) =>
    http.get<PaginatedResponse<Devolucion>>('/devoluciones', { params }),

  get: (id: string) => http.get<Devolucion>(`/devoluciones/${id}`),

  crear: (data: Partial<Devolucion>) => http.post<Devolucion>('/devoluciones', data),

  iniciarTriaje: (id: string) => http.post(`/devoluciones/${id}/iniciar-triaje`),

  completarTriaje: (id: string, data: { estado_triage: DevolucionEstadoTriage; estado_final?: string; observaciones?: string }) =>
    http.post(`/devoluciones/${id}/completar-triaje`, data),

  reingresar: (id: string, data: { cantidad: number; ubicacion_destino: string; lote?: string }) =>
    http.post(`/devoluciones/${id}/reingresar`, data),

  getPendientesTriaje: () => http.get<Devolucion[]>('/devoluciones/pendientes-triaje'),

  getKPIs: (fecha_desde?: string, fecha_hasta?: string) =>
    http.get('/devoluciones/kpis', { params: { fecha_desde, fecha_hasta } }),
};

// Analytics / KPIs / Process Mining
// Nota: la API académica desplegada no expone /analytics/*. La interfaz calcula
// estos datos con el estado compartido (frontend/src/utils/wmsAnalytics.ts).
// Este cliente se conserva como contrato para una evolución con backend analítico.
export const analyticsService = {
  getDashboard: () => http.get<DashboardMetricas>('/analytics/dashboard'),

  getKPIsActuales: () => http.get<KPISnapshot>('/analytics/kpis/actuales'),

  getKPIsHistoricos: (dias: number = 30) => http.get<KPIHistorico[]>(`/analytics/kpis/historicos`, { params: { dias } }),

  getCuellosBotella: () => http.get<AnalisisCuelloBotella[]>('/analytics/cuellos-botella'),

  getSimulacionTOC: () => http.get<SimulacionTOCResultado[]>('/analytics/toc/simulacion'),

  getUtilizacionRecursos: () => http.get<UtilizacionRecurso[]>('/analytics/utilizacion-recursos'),

  getProcessMining: (params: { tipo_proceso: string; id_proceso?: string; fecha_desde?: string; fecha_hasta?: string }) =>
    http.get<EventoProceso[]>('/analytics/process-mining', { params }),

  getVariantAnalysis: (tipo_proceso: string) => http.get<any[]>(`/analytics/process-mining/variants`, { params: { tipo_proceso } }),

  getReporte: (config: ReporteConfig) => http.post<Blob>('/analytics/reportes', config, { responseType: 'blob' }),

  programarReporte: (config: ReporteConfig) => http.post('/analytics/reportes/programar', config),
};

// Import/Export
// Nota: en esta versión la exportación e importación se ejecutan en el navegador
// (frontend/src/utils/dataExchange.ts) y se persisten vía /demo/actions.
// Este cliente se conserva como contrato para un servicio dedicado futuro.
export const importExportService = {
  export: (config: ExportConfig) =>
    http.post<Blob>('/import-export/export', config, { responseType: 'blob' }),

  import: (config: ImportConfig) => {
    const formData = new FormData();
    formData.append('archivo', config.archivo);
    formData.append('config', JSON.stringify({
      tabla: config.tabla,
      modo: config.modo,
      validar_reglas_calidad: config.validar_reglas_calidad,
      mapeo_columnas: config.mapeo_columnas,
    }));
    return http.post<ImportResult>('/import-export/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getTablasDisponibles: () => http.get<string[]>('/import-export/tablas'),

  getEsquemaTabla: (tabla: string) => http.get(`/import-export/esquema/${tabla}`),

  descargarPlantilla: (tabla: string, formato: ExportFormat) =>
    http.get<Blob>(`/import-export/plantilla/${tabla}`, { params: { formato }, responseType: 'blob' }),

  validarArchivo: (file: File, tabla: string) => {
    const formData = new FormData();
    formData.append('archivo', file);
    formData.append('tabla', tabla);
    return http.post<ImportResult>('/import-export/validar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// Estado WMS compartido (modo API académica con PostgreSQL)
export interface DemoStateResponse<T> {
  state: T | null;
  revision: number;
  ok?: boolean;
  conflict?: boolean;
  message?: string;
}

export const demoService = {
  getState: <T>() => http.get<DemoStateResponse<T>>('/demo/state'),

  bootstrap: <T>(state: T) =>
    http.post<DemoStateResponse<T>>('/demo/bootstrap', { state }),

  action: <T>(action: string, state: T, baseRevision: number) =>
    http.post<DemoStateResponse<T>>('/demo/actions', {
      action,
      state,
      base_revision: baseRevision,
    }),
};

// Salud / Health
export const healthService = {
  check: () => http.get('/health'),
  ready: () => http.get('/health/ready'),
  live: () => http.get('/health/live'),
};

export default api;