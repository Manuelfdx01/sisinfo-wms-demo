// ============================================================================
// IMPORT/EXPORT - Gestión masiva de datos WMS
// Alineado con: Sección 9.4 (Gobernanza datos), Sección 9.5 (Trazabilidad/Process Mining)
// Soporta: CSV, XLSX, JSON, SQL | Validación reglas calidad | Plantillas
// ============================================================================

import React, { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Upload, Download, FileSpreadsheet, FileText, FileCode, Database,
  CheckCircle, XCircle, AlertCircle, Info, RefreshCw, Eye, Trash2,
  ChevronDown, ChevronUp, Search, Filter, Settings
} from 'lucide-react';
import { clsx } from 'clsx';
import { importExportService } from '@services/api';
import type { ExportConfig, ImportConfig, ImportResult, ExportFormat, ImportFormat } from '@types';
import { toast } from 'react-hot-toast';

const TABLAS_WMS = [
  { value: 'pedidos', label: 'Pedidos', descripcion: 'Cabecera y líneas de pedido', icon: ShoppingCart },
  { value: 'skus', label: 'SKUs / Productos', descripcion: 'Maestro de productos con clase ABC', icon: Package },
  { value: 'ubicaciones', label: 'Ubicaciones', descripcion: 'Slotting, zonas, capacidades', icon: Warehouse },
  { value: 'inventario', label: 'Inventario', descripcion: 'Stock por ubicación, lote, vencimiento', icon: Database },
  { value: 'olas', label: 'Olás', descripcion: 'Liberación dinámica por SLA', icon: RotateCcw },
  { value: 'picking_tareas', label: 'Tareas Picking', descripcion: 'Detalle de tareas RF con tiempos', icon: Truck },
  { value: 'packing_tareas', label: 'Tareas Packing', descripcion: 'Verificación, peso, etiquetas', icon: Package },
  { value: 'devoluciones', label: 'Devoluciones (RMA)', descripcion: 'Logística inversa y triaje', icon: RotateCcw },
  { value: 'usuarios', label: 'Usuarios', descripcion: 'RBAC, roles, zonas asignadas', icon: Users },
  { value: 'canales', label: 'Canales', descripcion: 'Marketplaces, tienda propia, APIs', icon: Globe },
  { value: 'transportadoras', label: 'Transportadoras', descripcion: 'Servicios, SLAs, endpoints', icon: Truck },
  { value: 'eventos_proceso', label: 'Eventos Proceso', descripcion: 'Trazabilidad para Process Mining', icon: Activity },
];

// Icons inline
function ShoppingCart({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>;
}
function Package({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>;
}
function Warehouse({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>;
}
function Database({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="9" ry="3" stroke="currentColor" strokeWidth="2"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 12c0 1.657-3.582 3-8 3s-8-1.343-8-3"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5v14c0 1.657 3.582 3 8 3s8-1.343 8-3V5"/></svg>;
}
function RotateCcw({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>;
}
function Truck({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" /></svg>;
}
function Users({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
}
function Globe({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2"/><line x1="2" y1="12" x2="22" y2="12" stroke="currentColor" strokeWidth="2"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" /></svg>;
}
function Activity({ className }: { className?: string }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>;
}

const FORMATOS_EXPORT: { value: ExportFormat; label: string; icon: React.ReactNode; descripcion: string }[] = [
  { value: 'CSV', label: 'CSV', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Valores separados por comas, compatible Excel' },
  { value: 'XLSX', label: 'Excel (XLSX)', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Formato nativo Excel con múltiples hojas' },
  { value: 'JSON', label: 'JSON', icon: <FileCode className="w-5 h-5" />, descripcion: 'Formato estructurado para APIs/integraciones' },
  { value: 'SQL', label: 'SQL (INSERT)', icon: <Database className="w-5 h-5" />, descripcion: 'Sentencias INSERT para migración BD' },
];

const FORMATOS_IMPORT: { value: ImportFormat; label: string; icon: React.ReactNode; descripcion: string }[] = [
  { value: 'CSV', label: 'CSV', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Valores separados por comas' },
  { value: 'XLSX', label: 'Excel (XLSX)', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Hoja de cálculo Excel' },
  { value: 'JSON', label: 'JSON', icon: <FileCode className="w-5 h-5" />, descripcion: 'Array de objetos JSON' },
];

const MODOS_IMPORT = [
  { value: 'INSERT', label: 'Insertar nuevos', descripcion: 'Falla si existe clave duplicada' },
  { value: 'UPSERT', label: 'Insertar/Actualizar (UPSERT)', descripcion: 'Actualiza si existe, inserta si no' },
  { value: 'REPLACE', label: 'Reemplazar todo', descripcion: 'Trunca tabla e inserta todo (¡Cuidado!)' },
];

export function ImportExport() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'exportar' | 'importar' | 'plantillas' | 'historial'>('exportar');
  const [exportConfig, setExportConfig] = useState<ExportConfig>({
    formato: 'XLSX',
    tablas: ['pedidos', 'skus', 'inventario'],
    incluir_relaciones: true,
  });
  const [importConfig, setImportConfig] = useState<Partial<ImportConfig>>({
    formato: 'XLSX',
    modo: 'UPSERT',
    validar_reglas_calidad: true,
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<{ headers: string[]; rows: any[][] } | null>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [showMappingModal, setShowMappingModal] = useState(false);

  // Cargar tablas disponibles
  const { data: tablasDisponibles } = useQuery({
    queryKey: ['import-export', 'tablas'],
    queryFn: () => importExportService.getTablasDisponibles(),
  });

  // Mutation Exportar
  const exportMutation = useMutation({
    mutationFn: (config: ExportConfig) => importExportService.export(config),
    onSuccess: (blob, config) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wms_export_${config.tablas.join('_')}_${new Date().toISOString().slice(0,10)}.${config.formato.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Exportación completada: ${config.tablas.length} tabla(s) en ${config.formato}`);
    },
    onError: (error: any) => {
      toast.error(`Error en exportación: ${error.response?.data?.message || error.message}`);
    },
  });

  // Mutation Importar
  const importMutation = useMutation({
    mutationFn: (config: ImportConfig) => importExportService.import(config),
    onSuccess: (result: ImportResult) => {
      if (result.fallidos === 0) {
        toast.success(`Importación exitosa: ${result.exitosos} registros procesados`);
      } else {
        toast.error(`Importación parcial: ${result.exitosos} OK, ${result.fallidos} errores`);
      }
      setSelectedFile(null);
      setFilePreview(null);
      setColumnMapping({});
      queryClient.invalidateQueries({ queryKey: ['import-export', 'historial'] });
    },
    onError: (error: any) => {
      toast.error(`Error en importación: ${error.response?.data?.message || error.message}`);
    },
  });

  // Mutation Validar Archivo
  const validateMutation = useMutation({
    mutationFn: ({ file, tabla }: { file: File; tabla: string }) =>
      importExportService.validarArchivo(file, tabla),
    onSuccess: (result) => {
      if (result.fallidos === 0) {
        toast.success('Archivo válido - Listo para importar');
      } else {
        toast.error(`${result.fallidos} errores de validación encontrados`);
        // Mostrar errores en modal
      }
    },
  });

  // Mutation Descargar Plantilla
  const downloadTemplateMutation = useMutation({
    mutationFn: ({ tabla, formato }: { tabla: string; formato: ExportFormat }) =>
      importExportService.descargarPlantilla(tabla, formato),
    onSuccess: (blob, { tabla, formato }) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `plantilla_${tabla}.${formato.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success(`Plantilla ${tabla} descargada en ${formato}`);
    },
  });

  // Handlers
  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    // Preview básico
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const lines = text.split('\n').filter(l => l.trim());
        if (lines.length > 0) {
          const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
          const rows = lines.slice(1, 6).map(l => l.split(',').map(c => c.trim().replace(/"/g, '')));
          setFilePreview({ headers, rows });
          // Auto-mapeo simple
          const mapping: Record<string, string> = {};
          headers.forEach(h => { mapping[h] = h; });
          setColumnMapping(mapping);
        }
      } catch {
        setFilePreview(null);
      }
    };
    reader.readAsText(file);
  };

  const handleExport = () => {
    if (exportConfig.tablas.length === 0) {
      toast.error('Selecciona al menos una tabla');
      return;
    }
    exportMutation.mutate(exportConfig);
  };

  const handleImport = () => {
    if (!selectedFile || !importConfig.tabla) {
      toast.error('Selecciona archivo y tabla destino');
      return;
    }
    importMutation.mutate({
      ...importConfig,
      archivo: selectedFile,
      mapeo_columnas: Object.keys(columnMapping).length > 0 ? columnMapping : undefined,
    } as ImportConfig);
  };

  const handleDownloadTemplate = (tabla: string) => {
    downloadTemplateMutation.mutate({ tabla, formato: importConfig.formato as ExportFormat || 'XLSX' });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Importar / Exportar Datos</h1>
          <p className="page-subtitle">Gestión masiva de datos del WMS con validación de calidad y trazabilidad</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Actualizar
          </button>
          <button className="btn btn-primary btn-sm">
            <Settings className="w-4 h-4" /> Configurar Reglas Calidad
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-gray-200">
          <nav className="flex gap-1 px-4" role="tablist" aria-label="Operaciones Import/Export">
            {[
              { id: 'exportar', label: 'Exportar', icon: Download },
              { id: 'importar', label: 'Importar', icon: Upload },
              { id: 'plantillas', label: 'Plantillas', icon: FileText },
              { id: 'historial', label: 'Historial', icon: Clock },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={clsx(
                  'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                  activeTab === tab.id
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                )}
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Paneles */}
        <div className="card-body p-0">
          {activeTab === 'exportar' && <ExportPanel config={exportConfig} onConfigChange={setExportConfig} onExport={handleExport} exporting={exportMutation.isPending} />}
          {activeTab === 'importar' && <ImportPanel
            config={importConfig}
            onConfigChange={setImportConfig}
            selectedFile={selectedFile}
            onFileSelect={handleFileSelect}
            filePreview={filePreview}
            columnMapping={columnMapping}
            onColumnMappingChange={setColumnMapping}
            showMappingModal={showMappingModal}
            setShowMappingModal={setShowMappingModal}
            onImport={handleImport}
            importing={importMutation.isPending}
            validating={validateMutation.isPending}
            onValidate={() => selectedFile && importConfig.tabla && validateMutation.mutate({ file: selectedFile, tabla: importConfig.tabla })}
          />}
          {activeTab === 'plantillas' && <TemplatesPanel onDownload={handleDownloadTemplate} />}
          {activeTab === 'historial' && <HistoryPanel />}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL EXPORTAR
// ============================================================================
function ExportPanel({ config, onConfigChange, onExport, exporting }: any) {
  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h3 className="font-semibold text-gray-900 mb-2">Configuración de Exportación</h3>
        <p className="text-sm text-gray-500">Selecciona las tablas, formato y filtros para generar el archivo de exportación</p>
      </div>

      {/* Formato */}
      <div>
        <label className="label">Formato de Salida</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {FORMATOS_EXPORT.map(fmt => (
            <button
              key={fmt.value}
              onClick={() => onConfigChange({ ...config, formato: fmt.value })}
              className={clsx(
                'p-4 rounded-lg border-2 text-left transition-all',
                config.formato === fmt.value
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-200 hover:border-gray-300'
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                <span className={clsx('w-10 h-10 rounded-lg flex items-center justify-center',
                  config.formato === fmt.value ? 'bg-primary-100' : 'bg-gray-100')}>
                  {fmt.icon}
                </span>
              </div>
              <p className="font-medium text-gray-900">{fmt.label}</p>
              <p className="text-xs text-gray-500 mt-1">{fmt.descripcion}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Tablas */}
      <div>
        <label className="label">Tablas a Exportar</label>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {TABLAS_WMS.map(tabla => (
            <label key={tabla.value} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors">
              <input
                type="checkbox"
                checked={config.tablas.includes(tabla.value)}
                onChange={(e) => onConfigChange({
                  ...config,
                  tablas: e.target.checked
                    ? [...config.tablas, tabla.value]
                    : config.tablas.filter(t => t !== tabla.value)
                })}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                <tabla.icon className="w-5 h-5 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">{tabla.label}</p>
                <p className="text-sm text-gray-500 truncate">{tabla.descripcion}</p>
              </div>
            </label>
          ))}
        </div>
        <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
          <span>{config.tablas.length} de {TABLAS_WMS.length} tablas seleccionadas</span>
          <button onClick={() => onConfigChange({ ...config, tablas: TABLAS_WMS.map(t => t.value) })} className="text-primary-600 hover:underline">Seleccionar todas</button>
          <button onClick={() => onConfigChange({ ...config, tablas: [] })} className="text-primary-600 hover:underline">Deseleccionar</button>
        </div>
      </div>

      {/* Opciones Avanzadas */}
      <div className="border-t border-gray-200 pt-6">
        <h4 className="font-medium text-gray-900 mb-4">Opciones Avanzadas</h4>
        <div className="space-y-4">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={config.incluir_relaciones}
              onChange={(e) => onConfigChange({ ...config, incluir_relaciones: e.target.checked })}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Incluir tablas relacionadas (FKs, joins automáticos)</span>
          </label>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={config.filtros?.solo_activos}
              onChange={(e) => onConfigChange({ ...config, filtros: { ...config.filtros, solo_activos: e.target.checked } })}
              className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Solo registros activos (excluir eliminados/bajas lógicas)</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label">Fecha Desde</label>
              <input
                type="date"
                value={config.fecha_desde || ''}
                onChange={(e) => onConfigChange({ ...config, fecha_desde: e.target.value || undefined })}
                className="input"
              />
            </div>
            <div>
              <label className="label">Fecha Hasta</label>
              <input
                type="date"
                value={config.fecha_hasta || ''}
                onChange={(e) => onConfigChange({ ...config, fecha_hasta: e.target.value || undefined })}
                className="input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Botón Exportar */}
      <div className="flex justify-end border-t border-gray-200 pt-6">
        <button
          onClick={onExport}
          disabled={exporting || config.tablas.length === 0}
          className="btn btn-primary btn-lg"
        >
          {exporting ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-5 w-5" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg>
              Exportando...
            </>
          ) : (
            <>
              <Download className="w-5 h-5" />
              Generar Exportación
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL IMPORTAR
// ============================================================================
function ImportPanel({
  config,
  onConfigChange,
  selectedFile,
  onFileSelect,
  filePreview,
  columnMapping,
  onColumnMappingChange,
  showMappingModal,
  setShowMappingModal,
  onImport,
  importing,
  validating,
  onValidate,
}: any) {
  const [selectedTabla, setSelectedTabla] = useState(config.tabla || '');

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div>
        <h3 className="font-semibold text-gray-900 mb-2">Configuración de Importación</h3>
        <p className="text-sm text-gray-500">Sube un archivo, valida la estructura y mapea columnas antes de importar</p>
      </div>

      {/* Paso 1: Tabla y Formato */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="label">Tabla Destino *</label>
          <select
            value={selectedTabla}
            onChange={(e) => { setSelectedTabla(e.target.value); onConfigChange({ ...config, tabla: e.target.value }); }}
            className="input"
            required
          >
            <option value="">Seleccionar tabla...</option>
            {TABLAS_WMS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Formato Archivo *</label>
          <select
            value={config.formato}
            onChange={(e) => onConfigChange({ ...config, formato: e.target.value as ImportFormat })}
            className="input"
          >
            {FORMATOS_IMPORT.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>
      </div>

      {/* Paso 2: Modo Importación */}
      <div>
        <label className="label">Modo de Importación</label>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {MODOS_IMPORT.map(modo => (
            <label key={modo.value} className={clsx(
              'p-4 rounded-lg border-2 cursor-pointer transition-all',
              config.modo === modo.value
                ? 'border-primary-500 bg-primary-50'
                : 'border-gray-200 hover:border-gray-300'
            )}>
              <input
                type="radio"
                name="modo_import"
                value={modo.value}
                checked={config.modo === modo.value}
                onChange={(e) => onConfigChange({ ...config, modo: e.target.value as any })}
                className="sr-only"
              />
              <p className="font-medium text-gray-900">{modo.label}</p>
              <p className="text-sm text-gray-500 mt-1">{modo.descripcion}</p>
              {modo.value === 'REPLACE' && <span className="badge bg-danger-100 text-danger-700 mt-2">Destructivo</span>}
            </label>
          ))}
        </div>
      </div>

      {/* Paso 3: Archivo */}
      <div>
        <label className="label">Archivo a Importar *</label>
        <div className="border-2 border-dashed rounded-lg p-6 text-center"
          onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('border-primary-500', 'bg-primary-50'); }}
          onDragLeave={(e) => { e.currentTarget.classList.remove('border-primary-500', 'bg-primary-50'); }}
          onDrop={(e) => {
            e.preventDefault();
            e.currentTarget.classList.remove('border-primary-500', 'bg-primary-50');
            if (e.dataTransfer.files[0]) onFileSelect(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            ref={(el) => el && !selectedFile && (el.onchange = (e) => e.target.files[0] && onFileSelect(e.target.files[0]))}
            className="hidden"
            id="file-input"
            accept=".csv,.xlsx,.json"
            onChange={(e) => e.target.files[0] && onFileSelect(e.target.files[0])}
          />
          {selectedFile ? (
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center gap-4">
                <FileSpreadsheet className="w-10 h-10 text-primary-600" />
                <div>
                  <p className="font-medium text-gray-900">{selectedFile.name}</p>
                  <p className="text-sm text-gray-500">{(selectedFile.size / 1024).toFixed(1)} KB</p>
                </div>
              </div>
              <button
                onClick={() => { setSelectedFile(null); onFileSelect(new File([], '')); }}
                className="text-danger-600 hover:text-danger-700"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>
          ) : (
            <>
              <FileSpreadsheet className="w-12 h-12 mx-auto text-gray-300 mb-3" />
              <p className="text-gray-500 mb-1">Arrastra y suelta un archivo o <label htmlFor="file-input" className="text-primary-600 underline cursor-pointer">selecciona</label></p>
              <p className="text-sm text-gray-400">Formatos: CSV, XLSX, JSON • Máx: 50MB</p>
            </>
          )}
        </div>
      </div>

      {/* Preview y Mapeo */}
      {selectedFile && filePreview && (
        <div className="border-t border-gray-200 pt-6">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-medium text-gray-900">Vista Previa y Mapeo de Columnas</h4>
            <button
              onClick={() => setShowMappingModal(true)}
              className="btn btn-secondary btn-sm"
            >
              <Settings className="w-4 h-4" /> Configurar Mapeo
            </button>
          </div>
          <div className="overflow-x-auto max-h-48 border rounded-lg">
            <table className="table">
              <thead>
                <tr>
                  {filePreview.headers.map((h, i) => (
                    <th key={i} className="w-40">{h} {columnMapping[h] !== h && <span className="badge bg-primary-100 text-primary-700 text-xs">→ {columnMapping[h]}</span>}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filePreview.rows.slice(0, 3).map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className="w-40 text-sm">{cell || '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Opciones Calidad */}
      <div className="border-t border-gray-200 pt-6">
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={config.validar_reglas_calidad}
            onChange={(e) => onConfigChange({ ...config, validar_reglas_calidad: e.target.checked })}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
          />
          <span className="text-sm text-gray-700">Validar reglas de calidad de datos (Sección 9.4) - Rechazar filas inválidas</span>
        </label>
      </div>

      {/* Acciones */}
      <div className="flex items-center gap-4 border-t border-gray-200 pt-6">
        <button
          onClick={onValidate}
          disabled={!selectedFile || !selectedTabla || validating}
          className="btn btn-secondary"
        >
          {validating ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Validando...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Validar Archivo
            </>
          )}
        </button>
        <button
          onClick={onImport}
          disabled={!selectedFile || !selectedTabla || importing}
          className="btn btn-primary"
        >
          {importing ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Importando...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              Ejecutar Importación
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL PLANTILLAS
// ============================================================================
function TemplatesPanel({ onDownload }: any) {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h3 className="font-semibold text-gray-900 mb-2">Plantillas de Importación</h3>
        <p className="text-sm text-gray-500">Descarga plantillas con la estructura correcta para cada tabla. Incluye validaciones y ejemplos.</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {TABLAS_WMS.map(tabla => (
          <div key={tabla.value} className="card p-4 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                <tabla.icon className="w-6 h-6 text-gray-600" />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900">{tabla.label}</h4>
                <p className="text-sm text-gray-500 mt-1">{tabla.descripcion}</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              {FORMATOS_IMPORT.map(fmt => (
                <button
                  key={fmt.value}
                  onClick={() => onDownload(tabla.value)}
                  className="btn btn-secondary btn-sm flex-1"
                  disabled={fmt.value === 'JSON' && tabla.value === 'eventos_proceso'}
                >
                  {fmt.icon}
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// PANEL HISTORIAL
// ============================================================================
function HistoryPanel() {
  const mockHistory = [
    { id: 1, operacion: 'EXPORT', tablas: ['pedidos', 'skus'], formato: 'XLSX', registros: 15420, usuario: 'Ana Analista', fecha: '2026-12-10 14:32', estado: 'EXITOSO', duracion: '12s' },
    { id: 2, operacion: 'IMPORT', tablas: ['inventario'], formato: 'CSV', registros: 3200, usuario: 'Carlos Coordinador', fecha: '2026-12-10 10:15', estado: 'EXITOSO', duracion: '8s' },
    { id: 3, operacion: 'IMPORT', tablas: ['skus'], formato: 'XLSX', registros: 500, usuario: 'Admin WMS', fecha: '2026-12-09 16:45', estado: 'PARCIAL', duracion: '15s', errores: 12 },
    { id: 4, operacion: 'EXPORT', tablas: ['eventos_proceso'], formato: 'JSON', registros: 85000, usuario: 'Ana Analista', fecha: '2026-12-09 09:00', estado: 'EXITOSO', duracion: '45s' },
    { id: 5, operacion: 'VALIDATE', tablas: ['pedidos'], formato: 'CSV', registros: 1000, usuario: 'Carlos Coordinador', fecha: '2026-12-08 11:20', estado: 'ERRORES', duracion: '3s', errores: 47 },
  ];

  return (
    <div className="p-6">
      <div className="mb-4">
        <h3 className="font-semibold text-gray-900">Historial de Operaciones</h3>
        <p className="text-sm text-gray-500">Registro de todas las importaciones, exportaciones y validaciones realizadas</p>
      </div>
      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Operación</th>
              <th>Tablas</th>
              <th>Formato</th>
              <th>Registros</th>
              <th>Usuario</th>
              <th>Fecha</th>
              <th>Estado</th>
              <th>Duración</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {mockHistory.map(op => (
              <tr key={op.id}>
                <td>
                  <span className={clsx('badge', op.operacion === 'EXPORT' ? 'bg-blue-100 text-blue-700' : op.operacion === 'IMPORT' ? 'bg-green-100 text-green-700' : 'bg-purple-100 text-purple-700')}>
                    {op.operacion}
                  </span>
                </td>
                <td className="text-sm">{op.tablas.join(', ')}</td>
                <td><code className="text-sm bg-gray-100 px-2 py-0.5 rounded">{op.formato}</code></td>
                <td className="text-sm">{op.registros.toLocaleString()}</td>
                <td className="text-sm">{op.usuario}</td>
                <td className="text-sm text-gray-500">{op.fecha}</td>
                <td>
                  <span className={clsx('badge',
                    op.estado === 'EXITOSO' && 'bg-success-100 text-success-700',
                    op.estado === 'PARCIAL' && 'bg-warning-100 text-warning-700',
                    op.estado === 'ERRORES' && 'bg-danger-100 text-danger-700'
                  )}>
                    {op.estado}
                  </span>
                </td>
                <td className="text-sm font-mono">{op.duracion}</td>
                <td>
                  <div className="flex items-center gap-2">
                    {op.errores && op.errores > 0 && (
                      <button className="text-danger-600 hover:text-danger-700 text-sm" title={`${op.errores} errores`}>
                        <AlertCircle className="w-4 h-4" /> {op.errores}
                      </button>
                    )}
                    <button className="text-gray-500 hover:text-gray-700 p-1" title="Ver detalles">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button className="text-gray-500 hover:text-gray-700 p-1" title="Reejecutar">
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}