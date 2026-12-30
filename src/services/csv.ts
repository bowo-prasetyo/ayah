export type Cell = string | number
const writeCell = (cell: Cell) => (/[",\r\n]/.test(String(cell)) ? `"${String(cell).replaceAll('"', '""')}"` : String(cell))

/**
 * A table as CSV. The table comes first, so that a spreadsheet shows it at the top. The notes stand below it, in lines
 * that start with #, which programs for statistics can skip. The first character tells Excel that the file is UTF-8.
 */
export function writeCsv(columns: string[], rows: Cell[][], notes: string[]): string {
  const table = [columns, ...rows].map((row) => row.map(writeCell).join(','))
  const lines = notes.flatMap((note) => note.split('\n')).map((line) => (line === '' || line.startsWith('#') ? line : `# ${line}`))
  return `\uFEFF${[...table, '', ...lines].join('\r\n')}\r\n`
}
