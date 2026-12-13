// ============================================================================
// INTERCAMBIO DE DATOS LOCAL - XLSX, CSV, JSON, SQL y lectura de archivos
// ============================================================================

import * as XLSX from 'xlsx';
import JSZip from 'jszip';

export type RowData = Record<string, unknown>;
export type DataSets = Record<string, RowData[]>;
export type ExportFormatLocal = 'CSV' | 'XLSX' | 'JSON' | 'SQL';

export interface DescargaLocal {
  blob: Blob;
  extension: string;
}

const cellValue = (value: unknown): string | number | boolean => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return value as string | number | boolean;
};

const headersOf = (rows: RowData[]): string[] => {
  const headers = new Set<string>();
  rows.forEach(row => Object.keys(row).forEach(key => headers.add(key)));
  return Array.from(headers);
};

export function rowsToCsv(rows: RowData[]): string {
  if (rows.length === 0) return '';
  const headers = headersOf(rows);
  const escape = (value: unknown) => `"${String(cellValue(value)).replace(/"/g, '""')}"`;
  return [
    headers.map(escape).join(','),
    ...rows.map(row => headers.map(header => escape(row[header])).join(',')),
  ].join('\r\n');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function rowsToSql(table: string, rows: RowData[]): string {
  if (rows.length === 0) return `-- Sin registros para ${table}\n`;
  const headers = headersOf(rows);
  const quoteIdentifier = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const quoteValue = (value: unknown) => {
    if (value === null || value === undefined) return 'NULL';
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
    return `'${String(cellValue(value)).replace(/'/g, "''")}'`;
  };
  return rows.map(row =>
    `INSERT INTO ${quoteIdentifier(table)} (${headers.map(quoteIdentifier).join(', ')}) VALUES (${headers.map(header => quoteValue(row[header])).join(', ')});`,
  ).join('\n');
}

export async function buildDataExport(
  format: ExportFormatLocal,
  datasets: DataSets,
): Promise<DescargaLocal> {
  const tables = Object.keys(datasets);
  if (tables.length === 0) throw new Error('Selecciona al menos una tabla para exportar.');

  if (format === 'JSON') {
    return {
      blob: new Blob([JSON.stringify(datasets, null, 2)], { type: 'application/json;charset=utf-8' }),
      extension: 'json',
    };
  }

  if (format === 'SQL') {
    const sql = [
      '-- Exportación WMS E-commerce',
      `-- Fecha: ${new Date().toISOString()}`,
      'BEGIN;',
      ...tables.map(table => `\n-- ${table}\n${rowsToSql(table, datasets[table])}`),
      'COMMIT;',
    ].join('\n');
    return { blob: new Blob([sql], { type: 'application/sql;charset=utf-8' }), extension: 'sql' };
  }

  if (format === 'XLSX') {
    const workbook = XLSX.utils.book_new();
    tables.forEach(table => {
      const rows = datasets[table].map(row => Object.fromEntries(
        headersOf(datasets[table]).map(header => [header, cellValue(row[header])]),
      ));
      const worksheet = rows.length > 0
        ? XLSX.utils.json_to_sheet(rows)
        : XLSX.utils.aoa_to_sheet([['Sin registros']]);
      XLSX.utils.book_append_sheet(workbook, worksheet, table.slice(0, 31));
    });
    const output = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return {
      blob: new Blob([output], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      extension: 'xlsx',
    };
  }

  if (tables.length === 1) {
    const table = tables[0];
    return {
      blob: new Blob(['\ufeff', rowsToCsv(datasets[table])], { type: 'text/csv;charset=utf-8' }),
      extension: 'csv',
    };
  }

  const zip = new JSZip();
  tables.forEach(table => zip.file(`${table}.csv`, rowsToCsv(datasets[table])));
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, extension: 'zip' };
}

export async function buildTemplate(
  table: string,
  format: 'CSV' | 'XLSX' | 'JSON',
  headers: string[],
  example: RowData,
): Promise<DescargaLocal> {
  return buildDataExport(format, { [table]: [example] }).then(result => ({
    ...result,
    extension: format.toLowerCase(),
  }));
}

export async function readDataFile(file: File): Promise<RowData[]> {
  if (file.name.toLowerCase().endsWith('.json')) {
    const contenido = (await file.text()).replace(/^\uFEFF/, '');
    const parsed = JSON.parse(contenido);
    if (!Array.isArray(parsed)) throw new Error('El JSON debe contener un arreglo de objetos.');
    const registros = parsed.filter((item: unknown) =>
      item !== null && typeof item === 'object' && !Array.isArray(item),
    ) as RowData[];
    if (registros.length === 0) throw new Error('El JSON no contiene objetos válidos.');
    return normalizarEncabezados(registros);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) throw new Error('El archivo no contiene una hoja de datos.');
  const rows = XLSX.utils.sheet_to_json<RowData>(workbook.Sheets[firstSheet], {
    defval: '',
    raw: false,
  });
  if (rows.length === 0) throw new Error('El archivo no contiene registros.');
  return normalizarEncabezados(rows);
}

function normalizarEncabezados(rows: RowData[]): RowData[] {
  return rows.map(fila => {
    const salida: RowData = {};
    Object.entries(fila).forEach(([clave, valor]) => {
      const limpia = clave.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/\s+/g, '_');
      salida[limpia] = valor;
    });
    return salida;
  });
}

export function errorMessage(error: unknown): string {
  const anyError = error as any;
  return anyError?.response?.data?.detail
    || anyError?.response?.data?.message
    || anyError?.message
    || 'Ocurrió un error inesperado.';
}
