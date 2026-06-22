// Data export utilities — CSV generation for audit trail, document lists, etc.
// All exports are client-side to avoid server load on large datasets

/**
 * Convert an array of objects to CSV string.
 * Handles values containing commas, quotes, and newlines per RFC 4180.
 */
export function objectsToCsv<T extends Record<string, unknown>>(
  data: T[],
  columns?: { key: keyof T; label: string }[],
): string {
  if (data.length === 0) return '';

  const cols = columns || Object.keys(data[0]).map((key) => ({ key: key as keyof T, label: String(key) }));

  const header = cols.map((c) => csvEscape(c.label)).join(',');
  const rows = data.map((row) =>
    cols.map((col) => csvEscape(String(row[col.key] ?? ''))).join(',')
  );

  return [header, ...rows].join('\n');
}

function csvEscape(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n') || value.includes('\r')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8') {
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCsv<T extends Record<string, unknown>>(
  data: T[],
  filename: string,
  columns?: { key: keyof T; label: string }[],
) {
  const csv = objectsToCsv(data, columns);
  downloadFile(csv, filename);
}
