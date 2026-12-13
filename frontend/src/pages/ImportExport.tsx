// ============================================================================
// IMPORTAR / EXPORTAR - Intercambio real de datos sobre el estado compartido
// Formatos: CSV, XLSX, JSON y SQL. Sin endpoints externos (evita 404).
// ============================================================================

import React, { useEffect, useState } from 'react';
import {
  Upload, Download, FileSpreadsheet, FileText, FileCode, Database,
  CheckCircle, XCircle, AlertCircle, Info, Trash2,
  Settings, Activity, Clock, ShoppingCart, Package, Warehouse,
  RotateCcw, Truck, Users, Globe,
} from 'lucide-react';
import { clsx } from 'clsx';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useWmsData } from '../context/WmsDataContext';
import { useAuth } from '../context/AuthContext';
import {
  TABLAS_EXPORTABLES, PLANTILLAS, CAMPOS_REQUERIDOS,
  construirDatasets, normalizarFila,
  type TablaImportable, type ModoImportacion,
} from '../utils/wmsAnalytics';
import {
  buildDataExport, buildTemplate, readDataFile, downloadBlob, errorMessage,
  type ExportFormatLocal, type RowData,
} from '../utils/dataExchange';

const HISTORIAL_KEY = 'wms_ie_historial_v1';

const ICONOS_TABLA: Record<string, React.ComponentType<{ className?: string }>> = {
  pedidos: ShoppingCart,
  skus: Package,
  ubicaciones: Warehouse,
  inventario: Database,
  olas: RotateCcw,
  picking_tareas: Truck,
  packing_tareas: Package,
  manifiestos: Truck,
  devoluciones: RotateCcw,
  usuarios: Users,
  canales: Globe,
  transportadoras: Truck,
  eventos_proceso: Activity,
  movimientos: Activity,
};

const FORMATOS_EXPORT: { value: ExportFormatLocal; label: string; icon: React.ReactNode; descripcion: string }[] = [
  { value: 'CSV', label: 'CSV', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Valores separados por comas; varias tablas se entregan en ZIP' },
  { value: 'XLSX', label: 'Excel (XLSX)', icon: <FileSpreadsheet className="w-5 h-5" />, descripcion: 'Libro Excel con una hoja por tabla' },
  { value: 'JSON', label: 'JSON', icon: <FileCode className="w-5 h-5" />, descripcion: 'Objetos estructurados para integraciones' },
  { value: 'SQL', label: 'SQL (INSERT)', icon: <Database className="w-5 h-5" />, descripcion: 'Sentencias INSERT para migración' },
];

const FORMATOS_PLANTILLA: { value: 'CSV' | 'XLSX' | 'JSON'; label: string }[] = [
  { value: 'CSV', label: 'CSV' },
  { value: 'XLSX', label: 'XLSX' },
  { value: 'JSON', label: 'JSON' },
];

const MODOS_IMPORT: { value: ModoImportacion; label: string; descripcion: string }[] = [
  { value: 'INSERT', label: 'Insertar nuevos', descripcion: 'Omite los registros cuya clave ya exista' },
  { value: 'UPSERT', label: 'Insertar/Actualizar', descripcion: 'Actualiza si existe, inserta si no' },
  { value: 'REPLACE', label: 'Reemplazar tabla', descripcion: 'Sustituye todos los registros de la tabla (solo administrador)' },
];

interface RegistroHistorial {
  id: string;
  operacion: 'EXPORTAR' | 'IMPORTAR' | 'PLANTILLA';
  tablas: string[];
  formato: string;
  registros: number;
  usuario: string;
  fecha: string;
  estado: 'EXITOSO' | 'PARCIAL' | 'ERROR';
  detalle: string;
}

interface ValidacionArchivo {
  total: number;
  validas: number;
  errores: { fila: number; campo: string; mensaje: string }[];
}

function cargarHistorial(): RegistroHistorial[] {
  try {
    const raw = localStorage.getItem(HISTORIAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function ImportExport() {
  const wms = useWmsData();
  const { user, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<'exportar' | 'importar' | 'plantillas' | 'historial'>('exportar');
  const [historial, setHistorial] = useState<RegistroHistorial[]>(cargarHistorial);

  const [formatoExport, setFormatoExport] = useState<ExportFormatLocal>('XLSX');
  const [tablasExport, setTablasExport] = useState<string[]>(['pedidos', 'skus', 'inventario']);
  const [exportando, setExportando] = useState(false);

  const [tablaImport, setTablaImport] = useState<TablaImportable | ''>('');
  const [modoImport, setModoImport] = useState<ModoImportacion>('UPSERT');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [filasArchivo, setFilasArchivo] = useState<RowData[]>([]);
  const [encabezados, setEncabezados] = useState<string[]>([]);
  const [validacion, setValidacion] = useState<ValidacionArchivo | null>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [plantillaGenerando, setPlantillaGenerando] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORIAL_KEY, JSON.stringify(historial.slice(0, 50)));
    } catch {
      // sin persistencia disponible
    }
  }, [historial]);

  const registrar = (registro: Omit<RegistroHistorial, 'id' | 'fecha' | 'usuario'>) => {
    setHistorial(prev => [{
      ...registro,
      id: `OP-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      fecha: new Date().toISOString(),
      usuario: user?.nombre ?? 'Usuario demo',
    }, ...prev].slice(0, 50));
  };

  // ─── EXPORTAR ───────────────────────────────────────────────────────────

  const puedeExportar = (tabla: string) =>
    tabla !== 'usuarios' || hasPermission('usuarios:read') || hasPermission('usuarios:manage');

  const handleExport = async () => {
    const tablasFinales = tablasExport.filter(puedeExportar);
    if (tablasFinales.length === 0) {
      toast.error('Selecciona al menos una tabla que puedas exportar con tu rol.');
      return;
    }
    setExportando(true);
    try {
      const datasets = construirDatasets(wms, tablasFinales);
      const { blob, extension } = await buildDataExport(formatoExport, datasets);
      const registros = Object.values(datasets).reduce((total, filas) => total + filas.length, 0);
      downloadBlob(
        blob,
        `wms_${tablasFinales.join('_')}_${new Date().toISOString().slice(0, 10)}.${extension}`,
      );
      registrar({
        operacion: 'EXPORTAR',
        tablas: tablasFinales,
        formato: formatoExport,
        registros,
        estado: 'EXITOSO',
        detalle: `${tablasFinales.length} tabla(s) exportadas; archivo .${extension}.`,
      });
      toast.success(`Exportación completada: ${registros} registro(s) en archivo .${extension}.`);
    } catch (error) {
      toast.error(errorMessage(error));
      registrar({
        operacion: 'EXPORTAR', tablas: tablasExport, formato: formatoExport,
        registros: 0, estado: 'ERROR', detalle: errorMessage(error),
      });
    } finally {
      setExportando(false);
    }
  };

  // ─── IMPORTAR ───────────────────────────────────────────────────────────

  const limpiarArchivo = () => {
    setArchivo(null);
    setFilasArchivo([]);
    setEncabezados([]);
    setValidacion(null);
  };

  const handleFileSelect = async (file: File) => {
    setLeyendo(true);
    setValidacion(null);
    try {
      const filas = await readDataFile(file);
      const headers = Array.from(new Set(filas.flatMap(fila => Object.keys(fila))));
      setArchivo(file);
      setFilasArchivo(filas);
      setEncabezados(headers);
      toast.success(`Archivo leído: ${filas.length} registro(s), ${headers.length} columna(s).`);
    } catch (error) {
      limpiarArchivo();
      toast.error(errorMessage(error));
    } finally {
      setLeyendo(false);
    }
  };

  const validar = (): ValidacionArchivo | null => {
    if (!tablaImport) {
      toast.error('Selecciona la tabla destino antes de validar.');
      return null;
    }
    if (!archivo || filasArchivo.length === 0) {
      toast.error('Selecciona un archivo con datos.');
      return null;
    }
    const errores: ValidacionArchivo['errores'] = [];
    let validas = 0;
    filasArchivo.forEach((fila, indice) => {
      const { errors } = normalizarFila(tablaImport, fila);
      if (errors.length === 0) {
        validas += 1;
      } else {
        errors.forEach(error => errores.push({ fila: indice + 2, ...error }));
      }
    });
    const resultado = { total: filasArchivo.length, validas, errores };
    setValidacion(resultado);
    if (errores.length === 0) {
      toast.success(`Archivo válido: ${validas} registro(s) listos para importar.`);
    } else {
      toast.error(`${errores.length} error(es) de validación en ${filasArchivo.length} fila(s).`);
    }
    return resultado;
  };

  const handleImport = async () => {
    if (!tablaImport || filasArchivo.length === 0) {
      toast.error('Selecciona una tabla y un archivo con datos.');
      return;
    }
    const revision = validacion ?? validar();
    if (!revision) return;
    if (revision.validas === 0) {
      toast.error('Ninguna fila pasó la validación. Corrige el archivo e inténtalo de nuevo.');
      return;
    }
    setImportando(true);
    try {
      const resultado = wms.importarDatos(tablaImport, filasArchivo, modoImport);
      if (resultado.ok) {
        toast.success(resultado.message);
      } else {
        toast.error(resultado.message);
      }
      registrar({
        operacion: 'IMPORTAR',
        tablas: [tablaImport],
        formato: archivo?.name.split('.').pop()?.toUpperCase() ?? 'ARCHIVO',
        registros: resultado.exitosos,
        estado: resultado.fallidos === 0 ? 'EXITOSO' : resultado.exitosos > 0 ? 'PARCIAL' : 'ERROR',
        detalle: resultado.message,
      });
      if (resultado.exitosos > 0) limpiarArchivo();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setImportando(false);
    }
  };

  // ─── PLANTILLAS ─────────────────────────────────────────────────────────

  const descargarPlantilla = async (tabla: string, formato: 'CSV' | 'XLSX' | 'JSON') => {
    setPlantillaGenerando(`${tabla}-${formato}`);
    try {
      const ejemplo = PLANTILLAS[tabla] ?? { ejemplo: 'valor' };
      const { blob, extension } = await buildTemplate(tabla, formato, Object.keys(ejemplo), ejemplo);
      downloadBlob(blob, `plantilla_${tabla}.${extension}`);
      registrar({
        operacion: 'PLANTILLA', tablas: [tabla], formato, registros: 1,
        estado: 'EXITOSO', detalle: `Plantilla ${tabla} descargada en ${formato}.`,
      });
      toast.success(`Plantilla de ${tabla} descargada en ${formato}.`);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPlantillaGenerando(null);
    }
  };

  const permisosImport: Record<TablaImportable, string> = {
    pedidos: 'pedidos:manage',
    skus: 'skus:manage',
    inventario: 'inventario:manage',
    devoluciones: 'devoluciones:manage',
  };

  const puedeImportar = (tabla: string) => {
    const meta = TABLAS_EXPORTABLES.find(item => item.value === tabla);
    if (!meta?.importable) return false;
    const permiso = permisosImport[tabla as TablaImportable];
    if (!permiso) return false;
    return hasPermission(permiso) || hasPermission('*');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Importar / Exportar Datos</h1>
          <p className="page-subtitle">Intercambio masivo sobre los datos compartidos del WMS: pedidos, inventario, maestros y bitácora</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge bg-primary-100 text-primary-700">Procesamiento local</span>
          <Link to="/configuracion" className="btn btn-secondary btn-sm">
            <Settings className="w-4 h-4" /> Reglas de calidad
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-gray-200">
          <nav className="custom-scrollbar flex gap-1 overflow-x-auto px-2 sm:px-4" role="tablist" aria-label="Operaciones de importación y exportación">
            {[
              { id: 'exportar', label: 'Exportar', icon: Download },
              { id: 'importar', label: 'Importar', icon: Upload },
              { id: 'plantillas', label: 'Plantillas', icon: FileText },
              { id: 'historial', label: 'Historial', icon: Clock },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={clsx(
                  'flex flex-shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors sm:px-4',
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

        <div className="card-body p-0">
          {activeTab === 'exportar' && (
            <ExportPanel
              formato={formatoExport}
              onFormatoChange={setFormatoExport}
              tablas={tablasExport}
              onTablasChange={setTablasExport}
              onExport={() => void handleExport()}
              exporting={exportando}
              puedeExportar={puedeExportar}
            />
          )}

          {activeTab === 'importar' && (
            <ImportPanel
              tabla={tablaImport}
              onTablaChange={setTablaImport}
              modo={modoImport}
              onModoChange={setModoImport}
              archivo={archivo}
              filas={filasArchivo}
              encabezados={encabezados}
              validacion={validacion}
              leyendo={leyendo}
              importando={importando}
              onFileSelect={(file) => void handleFileSelect(file)}
              onClearFile={limpiarArchivo}
              onValidate={validar}
              onImport={() => void handleImport()}
              puedeImportar={puedeImportar}
            />
          )}

          {activeTab === 'plantillas' && (
            <TemplatesPanel onDownload={(tabla, formato) => void descargarPlantilla(tabla, formato)} generando={plantillaGenerando} />
          )}

          {activeTab === 'historial' && (
            <HistoryPanel historial={historial} onClear={() => setHistorial([])} />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL EXPORTAR
// ============================================================================
function ExportPanel({ formato, onFormatoChange, tablas, onTablasChange, onExport, exporting, puedeExportar }: {
  formato: ExportFormatLocal;
  onFormatoChange: (formato: ExportFormatLocal) => void;
  tablas: string[];
  onTablasChange: (tablas: string[]) => void;
  onExport: () => void;
  exporting: boolean;
  puedeExportar: (tabla: string) => boolean;
}) {
  return (
    <div className="max-w-4xl space-y-6 p-6">
      <div>
        <h3 className="mb-2 font-semibold text-gray-900">Configuración de exportación</h3>
        <p className="text-sm text-gray-500">
          Selecciona las tablas y el formato. El archivo se genera en tu navegador con el estado actual del WMS.
        </p>
      </div>

      <div>
        <label className="label">Formato de salida</label>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {FORMATOS_EXPORT.map(fmt => (
            <button
              key={fmt.value}
              onClick={() => onFormatoChange(fmt.value)}
              className={clsx(
                'rounded-lg border-2 p-4 text-left transition-all',
                formato === fmt.value ? 'border-primary-500 bg-primary-50' : 'border-gray-200 hover:border-gray-300',
              )}
            >
              <span className={clsx(
                'mb-2 flex h-10 w-10 items-center justify-center rounded-lg',
                formato === fmt.value ? 'bg-primary-100 text-primary-600' : 'bg-gray-100 text-gray-600',
              )}>
                {fmt.icon}
              </span>
              <p className="font-medium text-gray-900">{fmt.label}</p>
              <p className="mt-1 text-xs text-gray-500">{fmt.descripcion}</p>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label">Tablas a exportar</label>
        <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {TABLAS_EXPORTABLES.map(tabla => {
            const Icono = ICONOS_TABLA[tabla.value] ?? Database;
            const permitida = puedeExportar(tabla.value);
            const seleccionada = tablas.includes(tabla.value);
            return (
              <label key={tabla.value} className={clsx(
                'flex items-center gap-3 rounded-lg border border-gray-200 p-3 transition-colors',
                permitida ? 'cursor-pointer hover:bg-gray-50' : 'cursor-not-allowed opacity-60',
              )}>
                <input
                  type="checkbox"
                  checked={seleccionada}
                  disabled={!permitida}
                  onChange={(e) => onTablasChange(
                    e.target.checked
                      ? [...tablas, tabla.value]
                      : tablas.filter(item => item !== tabla.value),
                  )}
                  className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100">
                  <Icono className="h-5 w-5 text-gray-600" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-gray-900">{tabla.label}</span>
                  <span className="block truncate text-sm text-gray-500">{tabla.descripcion}</span>
                </span>
                {!permitida && <span className="badge bg-gray-100 text-gray-600">Restringido</span>}
                {permitida && tabla.importable && <span className="badge bg-success-100 text-success-700">Importable</span>}
              </label>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-gray-500">
          <span>{tablas.length} de {TABLAS_EXPORTABLES.length} tablas seleccionadas</span>
          <button
            onClick={() => onTablasChange(TABLAS_EXPORTABLES.filter(t => puedeExportar(t.value)).map(t => t.value))}
            className="text-primary-600 hover:underline"
          >
            Seleccionar todas
          </button>
          <button onClick={() => onTablasChange([])} className="text-primary-600 hover:underline">
            Limpiar selección
          </button>
        </div>
      </div>

      <div className="flex flex-col items-start justify-between gap-3 border-t border-gray-200 pt-6 sm:flex-row sm:items-center">
        <p className="text-xs text-gray-500">
          Los datos se exportan tal como están en el estado compartido (memoria local o PostgreSQL según el modo).
        </p>
        <button onClick={onExport} disabled={exporting || tablas.length === 0} className="btn btn-primary btn-lg">
          {exporting ? (
            <>
              <svg className="-ml-1 mr-2 h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Exportando...
            </>
          ) : (
            <>
              <Download className="h-5 w-5" /> Generar exportación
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
  tabla, onTablaChange, modo, onModoChange, archivo, filas, encabezados,
  validacion, leyendo, importando, onFileSelect, onClearFile, onValidate, onImport, puedeImportar,
}: {
  tabla: TablaImportable | '';
  onTablaChange: (tabla: TablaImportable | '') => void;
  modo: ModoImportacion;
  onModoChange: (modo: ModoImportacion) => void;
  archivo: File | null;
  filas: RowData[];
  encabezados: string[];
  validacion: ValidacionArchivo | null;
  leyendo: boolean;
  importando: boolean;
  onFileSelect: (file: File) => void;
  onClearFile: () => void;
  onValidate: () => ValidacionArchivo | null;
  onImport: () => void;
  puedeImportar: (tabla: string) => boolean;
}) {
  const columnasEsperadas = tabla ? CAMPOS_REQUERIDOS[tabla] : [];
  const tablasHabilitadas = TABLAS_EXPORTABLES.filter(t => puedeImportar(t.value));

  return (
    <div className="max-w-4xl space-y-6 p-6">
      <div>
        <h3 className="mb-2 font-semibold text-gray-900">Configuración de importación</h3>
        <p className="text-sm text-gray-500">
          Sube un archivo CSV, XLSX o JSON. La validación y la escritura se aplican sobre el estado compartido.
        </p>
      </div>

      {tablasHabilitadas.length === 0 && (
        <div className="rounded-lg border border-warning-200 bg-warning-50 p-3 text-sm text-warning-800">
          <AlertCircle className="mr-1 inline h-4 w-4" />
          Tu rol no tiene permisos para importar datos. Puedes consultar y exportar la información, pero la carga masiva está reservada a los roles con permiso de gestión sobre cada tabla.
        </div>
      )}

      <div className="rounded-lg border border-primary-200 bg-primary-50 p-3 text-sm text-primary-800">
        <Info className="mr-1 inline h-4 w-4" />
        Tablas habilitadas para importar: pedidos, SKUs, inventario y devoluciones. Las demás se pueden exportar y usar como plantilla, pero su importación queda para la versión productiva.
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label className="label" htmlFor="tabla-import">Tabla destino *</label>
          <select
            id="tabla-import"
            value={tabla}
            onChange={(e) => onTablaChange(e.target.value as TablaImportable | '')}
            className="input"
          >
            <option value="">Seleccionar tabla...</option>
            {TABLAS_EXPORTABLES.map(t => (
              <option key={t.value} value={t.value} disabled={!puedeImportar(t.value)}>
                {t.label}{puedeImportar(t.value) ? '' : ' (solo exportable)'}
              </option>
            ))}
          </select>
          {columnasEsperadas.length > 0 && (
            <p className="mt-1 text-xs text-gray-500">
              Columnas obligatorias: <span className="font-medium">{columnasEsperadas.join(', ')}</span>
            </p>
          )}
        </div>
        <div>
          <label className="label">Modo de importación</label>
          <select value={modo} onChange={(e) => onModoChange(e.target.value as ModoImportacion)} className="input">
            {MODOS_IMPORT.map(opcion => (
              <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500">
            {MODOS_IMPORT.find(opcion => opcion.value === modo)?.descripcion}
          </p>
        </div>
      </div>

      {/* Archivo */}
      <div>
        <label className="label">Archivo a importar *</label>
        <div
          className="rounded-lg border-2 border-dashed p-6 text-center transition-colors hover:border-primary-400"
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
            className="hidden"
            id="file-input"
            accept=".csv,.xlsx,.json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onFileSelect(file);
              e.target.value = '';
            }}
          />
          {archivo ? (
            <div className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-4">
              <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                <FileSpreadsheet className="h-10 w-10 flex-shrink-0 text-primary-600" />
                <div className="min-w-0 text-left">
                  <p className="truncate font-medium text-gray-900">{archivo.name}</p>
                  <p className="text-sm text-gray-500">{(archivo.size / 1024).toFixed(1)} KB · {filas.length} registro(s)</p>
                </div>
              </div>
              <button onClick={onClearFile} className="text-danger-600 hover:text-danger-700" aria-label="Quitar archivo">
                <XCircle className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <>
              <FileSpreadsheet className="mx-auto mb-3 h-12 w-12 text-gray-300" />
              <p className="mb-1 text-gray-500">
                Arrastra un archivo o{' '}
                <label htmlFor="file-input" className="cursor-pointer text-primary-600 underline">selecciónalo</label>
              </p>
              <p className="text-sm text-gray-400">Formatos: CSV, XLSX o JSON</p>
            </>
          )}
        </div>
        {leyendo && <p className="mt-2 text-sm text-primary-600">Leyendo archivo...</p>}
      </div>

      {/* Vista previa */}
      {filas.length > 0 && (
        <div className="border-t border-gray-200 pt-6">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h4 className="font-medium text-gray-900">Vista previa ({filas.length} registros)</h4>
            <span className="text-xs text-gray-500">Se muestran las primeras 5 filas</span>
          </div>
          <div className="max-h-56 overflow-x-auto rounded-lg border">
            <table className="table">
              <thead>
                <tr>{encabezados.map(header => <th key={header} className="whitespace-nowrap">{header}</th>)}</tr>
              </thead>
              <tbody>
                {filas.slice(0, 5).map((fila, indice) => (
                  <tr key={indice}>
                    {encabezados.map(header => (
                      <td key={header} className="whitespace-nowrap text-sm">{String(fila[header] ?? '—')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Resultado de validación */}
      {validacion && (
        <div className={clsx(
          'rounded-lg border p-4',
          validacion.errores.length === 0 ? 'border-success-200 bg-success-50' : 'border-warning-200 bg-warning-50',
        )}>
          <div className="flex items-start gap-2">
            {validacion.errores.length === 0
              ? <CheckCircle className="mt-0.5 h-5 w-5 text-success-600" />
              : <AlertCircle className="mt-0.5 h-5 w-5 text-warning-600" />}
            <div className="flex-1">
              <p className="font-medium text-gray-900">
                {validacion.validas} de {validacion.total} fila(s) válidas
              </p>
              {validacion.errores.length > 0 && (
                <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm text-gray-700">
                  {validacion.errores.slice(0, 20).map((error, indice) => (
                    <li key={indice}>
                      Fila {error.fila} · <span className="font-medium">{error.campo}</span>: {error.mensaje}
                    </li>
                  ))}
                  {validacion.errores.length > 20 && <li>... y {validacion.errores.length - 20} error(es) más.</li>}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Acciones */}
      <div className="flex flex-col gap-3 border-t border-gray-200 pt-6 sm:flex-row sm:items-center">
        <button
          onClick={onValidate}
          disabled={!archivo || !tabla || leyendo}
          className="btn btn-secondary"
        >
          <CheckCircle className="h-4 w-4" /> Validar archivo
        </button>
        <button
          onClick={onImport}
          disabled={!archivo || !tabla || importando || leyendo}
          className="btn btn-primary"
        >
          {importando ? (
            <>
              <svg className="-ml-1 mr-2 h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
              Importando...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" /> Ejecutar importación
            </>
          )}
        </button>
        <span className="text-xs text-gray-500">
          Se procesarán {filas.length} registro(s) con modo {modo}.
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL PLANTILLAS
// ============================================================================
function TemplatesPanel({ onDownload, generando }: {
  onDownload: (tabla: string, formato: 'CSV' | 'XLSX' | 'JSON') => void;
  generando: string | null;
}) {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h3 className="mb-2 font-semibold text-gray-900">Plantillas de importación</h3>
        <p className="text-sm text-gray-500">
          Cada plantilla incluye una fila de ejemplo con las columnas esperadas por la tabla.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {TABLAS_EXPORTABLES.map(tabla => {
          const Icono = ICONOS_TABLA[tabla.value] ?? Database;
          return (
            <div key={tabla.value} className="card p-4 transition-shadow hover:shadow-md">
              <div className="flex items-start gap-3">
                <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg bg-gray-100">
                  <Icono className="h-6 w-6 text-gray-600" />
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="font-medium text-gray-900">{tabla.label}</h4>
                  <p className="mt-1 text-sm text-gray-500">{tabla.descripcion}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {FORMATOS_PLANTILLA.map(fmt => (
                  <button
                    key={fmt.value}
                    onClick={() => onDownload(tabla.value, fmt.value)}
                    disabled={generando === `${tabla.value}-${fmt.value}`}
                    className="btn btn-secondary btn-sm flex-1"
                  >
                    <Download className="h-4 w-4" />
                    {generando === `${tabla.value}-${fmt.value}` ? '...' : fmt.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// PANEL HISTORIAL
// ============================================================================
function HistoryPanel({ historial, onClear }: {
  historial: RegistroHistorial[];
  onClear: () => void;
}) {
  return (
    <div className="p-6">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-gray-900">Historial de operaciones</h3>
          <p className="text-sm text-gray-500">Exportaciones, importaciones y plantillas generadas en este navegador</p>
        </div>
        {historial.length > 0 && (
          <button onClick={onClear} className="btn btn-secondary btn-sm">
            <Trash2 className="h-4 w-4" /> Limpiar historial
          </button>
        )}
      </div>

      {historial.length === 0 ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-10 text-center text-gray-500">
          <Clock className="mx-auto mb-3 h-10 w-10 text-gray-300" />
          <p className="font-medium text-gray-700">Todavía no hay operaciones registradas</p>
          <p className="mt-1 text-sm">Genera una exportación o importa un archivo para ver el registro aquí.</p>
        </div>
      ) : (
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
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {historial.map(operacion => (
                <tr key={operacion.id}>
                  <td>
                    <span className={clsx(
                      'badge',
                      operacion.operacion === 'EXPORTAR' && 'bg-blue-100 text-blue-700',
                      operacion.operacion === 'IMPORTAR' && 'bg-green-100 text-green-700',
                      operacion.operacion === 'PLANTILLA' && 'bg-purple-100 text-purple-700',
                    )}>
                      {operacion.operacion}
                    </span>
                  </td>
                  <td className="text-sm">{operacion.tablas.join(', ')}</td>
                  <td><code className="rounded bg-gray-100 px-2 py-0.5 text-sm">{operacion.formato}</code></td>
                  <td className="text-sm">{operacion.registros.toLocaleString()}</td>
                  <td className="text-sm">{operacion.usuario}</td>
                  <td className="text-sm text-gray-500">{new Date(operacion.fecha).toLocaleString('es-CO')}</td>
                  <td>
                    <span className={clsx(
                      'badge',
                      operacion.estado === 'EXITOSO' && 'bg-success-100 text-success-700',
                      operacion.estado === 'PARCIAL' && 'bg-warning-100 text-warning-700',
                      operacion.estado === 'ERROR' && 'bg-danger-100 text-danger-700',
                    )}>
                      {operacion.estado}
                    </span>
                  </td>
                  <td className="max-w-xs truncate text-sm text-gray-500" title={operacion.detalle}>{operacion.detalle}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
