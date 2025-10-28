type CsvValue = string | number | null | undefined;

export function toCSV(rows: CsvValue[][]): string {
  const esc = (v: CsvValue) => {
    if (v === null || v === undefined) return '';
    const s = String(v);
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  return rows.map(r => r.map(esc).join(',')).join('\n');
}
