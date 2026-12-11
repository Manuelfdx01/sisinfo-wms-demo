// ============================================================================
// SERVICIO API - WMS E-commerce Fulfillment
// Conexión con backend (FastAPI/Spring Boot) + Mock para demo
// ============================================================================

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  Usuario, Pedido, Ola, SKU, Ubicacion, Inventario,
  PickingTarea, PackingTarea, PackingEstacion, Devolucion,
  EventoProceso, KPISnapshot, AnalisisCuelloBotella,
  ExportConfig, ImportConfig, ImportResult,
  PaginatedResponse, ApiError, TokenResponse
} from '@types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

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
        // Refresh falló - logout
        localStorage.clear();
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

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
    api.post<TokenResponse>('/auth/login', credentials),

  logout: () => api.post('/auth/logout'),

  refresh: (refreshToken: string) =>
    api.post<TokenResponse>('/auth/refresh', { refresh_token: refreshToken }),

  me: () => api.get<Usuario>('/auth/me'),

  changePassword: (data: { current: string; new: string }) =>
    api.post('/auth/change-password', data),
};

// Usuarios
export const usuariosService = {
  list: (params?: PaginationParams & { rol?: string; zona?: string }) =>
    api.get<PaginatedResponse<Usuario>>('/usuarios', { params }),

  get: (id: string) => api.get<Usuario>(`/usuarios/${id}`),

  create: (data: Partial<Usuario> & { password: string }) =>
    api.post<Usuario>('/usuarios', data),

  update: (id: string, data: Partial<Usuario>) =>
    api.put<Usuario>(`/usuarios/${id}`, data),

  delete: (id: string) => api.delete(`/usuarios/${id}`),

  assignZone: (id: string, zona: string) =>
    api.patch(`/usuarios/${id}/zona`, { zona }),

  toggleActive: (id: string, activo: boolean) =>
    api.patch(`/usuarios/${id}/activo`, { activo }),
};

// Canales
export const canalesService = {
  list: () => api.get<Canal[]>('/canales'),

  get: (id: string) => api.get<Canal>(`/canales/${id}`),

  create: (data: Partial<Canal>) => api.post<Canal>('/canales', data),

  update: (id: string, data: Partial<Canal>) => api.put<Canal>(`/canales/${id}`, data),

  delete: (id: string) => api.delete(`/canales/${id}`),

  testConnection: (id: string) => api.post(`/canales/${id}/test`),
};

// Transportadoras
export const transportadorasService = {
  list: () => api.get<Transportadora[]>('/transportadoras'),

  get: (id: string) => api.get<Transportadora>(`/transportadoras/${id}`),

  create: (data: Partial<Transportadora>) => api.post<Transportadora>('/transportadoras', data),

  update: (id: string, data: Partial<Transportadora>) => api.put<Transportadora>(`/transportadoras/${id}`, data),

  delete: (id: string) => api.delete(`/transportadoras/${id}`),

  getServicios: (id: string) => api.get<string[]>(`/transportadoras/${id}/servicios`),

  testGuia: (id: string, data: any) => api.post(`/transportadoras/${id}/test-guia`, data),
};

// SKUs
export const skusService = {
  list: (params?: PaginationParams & { clase_abc?: string; activo?: boolean }) =>
    api.get<PaginatedResponse<SKU>>('/skus', { params }),

  get: (sku: string) => api.get<SKU>(`/skus/${sku}`),

  create: (data: Partial<SKU>) => api.post<SKU>('/skus', data),

  update: (sku: string, data: Partial<SKU>) => api.put<SKU>(`/skus/${sku}`, data),

  delete: (sku: string) => api.delete(`/skus/${sku}`),

  import: (file: File, config: ImportConfig) => {
    const formData = new FormData();
    formData.append('archivo', file);
    formData.append('config', JSON.stringify(config));
    return api.post<ImportResult>('/skus/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  export: (config: ExportConfig) =>
    api.post('/skus/export', config, { responseType: 'blob' }),
};

// Ubicaciones
export const ubicacionesService = {
  list: (params?: PaginationParams & { zona?: string; activa?: boolean }) =>
    api.get<PaginatedResponse<Ubicacion>>('/ubicaciones', { params }),

  get: (id: string) => api.get<Ubicacion>(`/ubicaciones/${id}`),

  create: (data: Partial<Ubicacion>) => api.post<Ubicacion>('/ubicaciones', data),

  update: (id: string, data: Partial<Ubicacion>) => api.put<Ubicacion>(`/ubicaciones/${id}`, data),

  delete: (id: string) => api.delete(`/ubicaciones/${id}`),

  getOcupacion: (id: string) => api.get<{ ocupacion_actual: number; capacidad_max: number; pct: number }>(`/ubicaciones/${id}/ocupacion`),

  sugerirSlotting: (sku: string) => api.get<{ ubicacion_sugerida: string; razon: string }>(`/ubicaciones/slotting/${sku}`),
};

// Inventario
export const inventarioService = {
  list: (params?: PaginationParams & { sku?: string; ubicacion?: string; lote?: string; stock_bajo?: boolean }) =>
    api.get<PaginatedResponse<Inventario>>('/inventario', { params }),

  get: (sku: string, ubicacion: string, lote: string) =>
    api.get<Inventario>(`/inventario/${sku}/${ubicacion}/${lote}`),

  ajustar: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; motivo: string }) =>
    api.post('/inventario/ajustar', data),

  reservar: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; id_pedido: string }) =>
    api.post('/inventario/reservar', data),

  liberarReserva: (data: { sku: string; ubicacion: string; lote: string; cantidad: number; id_pedido: string }) =>
    api.post('/inventario/liberar-reserva', data),

  movimientos: (params?: { sku?: string; ubicacion?: string; fecha_desde?: string; fecha_hasta?: string; tipo?: string }) =>
    api.get('/inventario/movimientos', { params }),

  conteoCiclico: (data: { id_ubicacion: string; sku: string; lote: string; cantidad_fisica: number; contador_id: string }) =>
    api.post('/inventario/conteo', data),
};

// Pedidos
export const pedidosService = {
  list: (params?: PedidoFilters) =>
    api.get<PaginatedResponse<Pedido>>('/pedidos', { params }),

  get: (id: string) => api.get<Pedido>(`/pedidos/${id}`),

  create: (data: Partial<Pedido>) => api.post<Pedido>('/pedidos', data),

  update: (id: string, data: Partial<Pedido>) => api.put<Pedido>(`/pedidos/${id}`, data),

  cancelar: (id: string, motivo: string) => api.post(`/pedidos/${id}/cancelar`, { motivo }),

  validar: (id: string) => api.post(`/pedidos/${id}/validar`),

  asignarOla: (id: string, id_ola: string) => api.post(`/pedidos/${id}/asignar-ola`, { id_ola }),

  getEventos: (id: string) => api.get<EventoProceso[]>(`/pedidos/${id}/eventos`),

  getTimeline: (id: string) => api.get(`/pedidos/${id}/timeline`),

  export: (config: ExportConfig) =>
    api.post('/pedidos/export', config, { responseType: 'blob' }),

  // Bulk operations
  bulkAssignOla: (ids: string[], id_ola: string) => api.post('/pedidos/bulk/asignar-ola', { ids, id_ola }),

  bulkCancel: (ids: string[], motivo: string) => api.post('/pedidos/bulk/cancelar', { ids, motivo }),

  getEnRiesgoSLA: () => api.get<Pedido[]>('/pedidos/riesgo-sla'),
};

// Olás
export const olasService = {
  list: (params?: OlaFilters) =>
    api.get<PaginatedResponse<Ola>>('/olas', { params }),

  get: (id: string) => api.get<Ola>(`/olas/${id}`),

  create: (data: { tipo_sla: string; cutoff_hora?: string; pedidos_ids?: string[] }) =>
    api.post<Ola>('/olas', data),

  cerrar: (id: string) => api.post(`/olas/${id}/cerrar`),

  liberar: (id: string) => api.post(`/olas/${id}/liberar`),

  cancelar: (id: string) => api.post(`/olas/${id}/cancelar`),

  addPedidos: (id: string, pedidoIds: string[]) => api.post(`/olas/${id}/pedidos`, { pedido_ids: pedidoIds }),

  removePedido: (id: string, pedidoId: string) => api.delete(`/olas/${id}/pedidos/${pedidoId}`),

  getProgreso: (id: string) => api.get(`/olas/${id}/progreso`),

  getKPIs: (id: string) => api.get(`/olas/${id}/kpis`),

  optimizar: (id: string) => api.post(`/olas/${id}/optimizar`),
};

// Picking
export const pickingService = {
  listTareas: (params?: PaginationParams & { id_ola?: string; id_picker?: string; estado?: string }) =>
    api.get<PaginatedResponse<PickingTarea>>('/picking/tareas', { params }),

  getTarea: (id: string) => api.get<PickingTarea>(`/picking/tareas/${id}`),

  asignar: (id: string, id_picker: string) => api.post(`/picking/tareas/${id}/asignar`, { id_picker }),

  iniciar: (id: string) => api.post(`/picking/tareas/${id}/iniciar`),

  confirmar: (id: string, data: { cantidad_pickeda: number; excepciones?: ExceptionRecord[] }) =>
    api.post(`/picking/tareas/${id}/confirmar`, data),

  reportarExcepcion: (id: string, data: ExceptionRecord) =>
    api.post(`/picking/tareas/${id}/excepcion`, data),

  getMisTareas: (id_picker: string) => api.get<PickingTarea[]>(`/picking/mis-tareas/${id_picker}`),

  getEstadisticasPicker: (id_picker: string, fecha?: string) =>
    api.get(`/picking/estadisticas/${id_picker}`, { params: { fecha } }),

  getRutasOptimizadas: (id_ola: string) => api.get(`/picking/rutas/${id_ola}`),
};

// Packing
export const packingService = {
  listTareas: (params?: PaginationParams & { id_estacion?: string; id_packer?: string; estado?: string }) =>
    api.get<PaginatedResponse<PackingTarea>>('/packing/tareas', { params }),

  getTarea: (id: string) => api.get<PackingTarea>(`/packing/tareas/${id}`),

  asignarEstacion: (id: string, id_estacion: string) => api.post(`/packing/tareas/${id}/asignar-estacion`, { id_estacion }),

  iniciarVerificacion: (id: string) => api.post(`/packing/tareas/${id}/iniciar-verificacion`),

  verificarLinea: (id: string, data: { id_linea: string; cantidad: number; ok: boolean }) =>
    api.post(`/packing/tareas/${id}/verificar-linea`, data),

  registrarPeso: (id: string, peso_kg: number) => api.post(`/packing/tareas/${id}/peso`, { peso_kg }),

  registrarDimensiones: (id: string, dims: string) => api.post(`/packing/tareas/${id}/dimensiones`, { dimensoes_cm: dims }),

  generarEtiqueta: (id: string) => api.post(`/packing/tareas/${id}/etiqueta`),

  marcarListo: (id: string) => api.post(`/packing/tareas/${id}/listo`),

  getEstaciones: () => api.get<PackingEstacion[]>('/packing/estaciones'),

  getEstadisticasPacker: (id_packer: string, fecha?: string) =>
    api.get(`/packing/estadisticas/${id_packer}`, { params: { fecha } }),

  getColaEstacion: (id_estacion: string) => api.get<PackingTarea[]>(`/packing/cola/${id_estacion}`),
};

// Despacho / Manifiestos
export const despachoService = {
  listManifiestos: (params?: PaginationParams & { id_transportadora?: string; estado?: string; fecha?: string }) =>
    api.get<PaginatedResponse<any>>('/despacho/manifiestos', { params }),

  getManifiesto: (id: string) => api.get(`/despacho/manifiestos/${id}`),

  crearManifiesto: (data: { id_transportadora: string; pedido_ids: string[] }) =>
    api.post('/despacho/manifiestos', data),

  confirmarManifiesto: (id: string) => api.post(`/despacho/manifiestos/${id}/confirmar`),

  marcarRecogido: (id: string) => api.post(`/despacho/manifiestos/${id}/recogido`),

  getPedidosListos: (id_transportadora?: string) => api.get<Pedido[]>('/despacho/pedidos-listos', { params: { id_transportadora } }),

  imprimirManifiesto: (id: string) => api.get(`/despacho/manifiestos/${id}/imprimir`, { responseType: 'blob' }),
};

// Devoluciones
export const devolucionesService = {
  list: (params?: PaginationParams & { estado_triage?: string; fecha_desde?: string; fecha_hasta?: string }) =>
    api.get<PaginatedResponse<Devolucion>>('/devoluciones', { params }),

  get: (id: string) => api.get<Devolucion>(`/devoluciones/${id}`),

  crear: (data: Partial<Devolucion>) => api.post<Devolucion>('/devoluciones', data),

  iniciarTriaje: (id: string) => api.post(`/devoluciones/${id}/iniciar-triaje`),

  completarTriaje: (id: string, data: { estado_triage: DevolucionEstadoTriage; estado_final?: string; observaciones?: string }) =>
    api.post(`/devoluciones/${id}/completar-triaje`, data),

  reingresar: (id: string, data: { cantidad: number; ubicacion_destino: string; lote?: string }) =>
    api.post(`/devoluciones/${id}/reingresar`, data),

  getPendientesTriaje: () => api.get<Devolucion[]>('/devoluciones/pendientes-triaje'),

  getKPIs: (fecha_desde?: string, fecha_hasta?: string) =>
    api.get('/devoluciones/kpis', { params: { fecha_desde, fecha_hasta } }),
};

// Analytics / KPIs / Process Mining
export const analyticsService = {
  getDashboard: () => api.get<DashboardMetricas>('/analytics/dashboard'),

  getKPIsActuales: () => api.get<KPISnapshot>('/analytics/kpis/actuales'),

  getKPIsHistoricos: (dias: number = 30) => api.get<KPIHistorico[]>(`/analytics/kpis/historicos`, { params: { dias } }),

  getCuellosBotella: () => api.get<AnalisisCuelloBotella[]>('/analytics/cuellos-botella'),

  getSimulacionTOC: () => api.get<SimulacionTOCResultado[]>('/analytics/toc/simulacion'),

  getUtilizacionRecursos: () => api.get<UtilizacionRecurso[]>('/analytics/utilizacion-recursos'),

  getProcessMining: (params: { tipo_proceso: string; id_proceso?: string; fecha_desde?: string; fecha_hasta?: string }) =>
    api.get<EventoProceso[]>('/analytics/process-mining', { params }),

  getVariantAnalysis: (tipo_proceso: string) => api.get(`/analytics/process-mining/variants`, { params: { tipo_proceso } }),

  getReporte: (config: ReporteConfig) => api.post('/analytics/reportes', config, { responseType: 'blob' }),

  programarReporte: (config: ReporteConfig) => api.post('/analytics/reportes/programar', config),
};

// Import/Export
export const importExportService = {
  export: (config: ExportConfig) =>
    api.post('/import-export/export', config, { responseType: 'blob' }),

  import: (config: ImportConfig) => {
    const formData = new FormData();
    formData.append('archivo', config.archivo);
    formData.append('config', JSON.stringify({
      tabla: config.tabla,
      modo: config.modo,
      validar_reglas_calidad: config.validar_reglas_calidad,
      mapeo_columnas: config.mapeo_columnas,
    }));
    return api.post<ImportResult>('/import-export/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  getTablasDisponibles: () => api.get<string[]>('/import-export/tablas'),

  getEsquemaTabla: (tabla: string) => api.get(`/import-export/esquema/${tabla}`),

  descargarPlantilla: (tabla: string, formato: ExportFormat) =>
    api.get(`/import-export/plantilla/${tabla}`, { params: { formato }, responseType: 'blob' }),

  validarArchivo: (file: File, tabla: string) => {
    const formData = new FormData();
    formData.append('archivo', file);
    formData.append('tabla', tabla);
    return api.post<ImportResult>('/import-export/validar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

// Salud / Health
export const healthService = {
  check: () => api.get('/health'),
  ready: () => api.get('/health/ready'),
  live: () => api.get('/health/live'),
};

export default api;