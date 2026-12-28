export type MarkdownTable = { header: string[]; rows: string[][] }

export type MarkdownSegment = { kind: 'text'; text: string } | { kind: 'table'; table: MarkdownTable }

// A table of a text cut into blocks: its header makes one block, each of its rows another.
export type TableRowPlacement = { table: MarkdownTable; headerBlockIndex: number; cells: string[]; isHeader: boolean }

export const TABLE_COLUMN_GAP = 2
const MIN_COLUMN_WIDTH = 3
const DELIMITER_ROW = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/
const OTHER_BLOCK_START = /^\s*(?:#{1,6} |`{3}|~{3}|>|[-*+] |\d+[.)] )/
// Text that would start a heading, a list or a quote where it stands alone, as a cell does.
const BLOCK_MARK_AT_CELL_START = /^(#{1,6}|[-+*]|>|-{2,}|={2,})(?=\s|$)/
const NUMBERED_MARK_AT_CELL_START = /^(\d+)([.)])(?=\s|$)/

// The table whose header is at that line, its rows written with a leading pipe, and the line after its last one.
export function tableLinesAt(lines: readonly string[], index: number): { header: string; delimiter: string; rows: string[]; endIndex: number } | null {
  const header = lines[index] ?? ''
  const delimiter = lines[index + 1] ?? ''
  if (!header.includes('|') || !delimiter.includes('|') || !DELIMITER_ROW.test(delimiter) || cellsOf(header).length !== cellsOf(delimiter).length) {
    return null
  }
  const rows: string[] = []
  let endIndex = index + 2
  for (let line = lines[endIndex]; line !== undefined && line.trim() !== '' && !OTHER_BLOCK_START.test(line); line = lines[endIndex]) {
    rows.push(withLeadingPipe(line))
    endIndex++
  }

  return { header: withLeadingPipe(header), delimiter: withLeadingPipe(delimiter), rows, endIndex }
}

export function segmentsOfMarkdown(markdown: string): MarkdownSegment[] {
  const lines = markdown.split('\n')
  const segments: MarkdownSegment[] = []
  let textLines: string[] = []
  let isInsideFence = false
  const closeText = () => {
    const text = textLines.join('\n').replace(/^(?:[ \t]*\n)+|\s+$/g, '')
    if (text !== '') {
      segments.push({ kind: 'text', text })
    }
    textLines = []
  }
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ''
    if (line.trimStart().startsWith('```')) {
      isInsideFence = !isInsideFence
    }
    const tableLines = isInsideFence ? null : tableLinesAt(lines, index)
    if (tableLines === null) {
      textLines.push(line)
      continue
    }
    closeText()
    segments.push({ kind: 'table', table: tableOf(tableLines.header, tableLines.rows) })
    index = tableLines.endIndex - 1
  }
  closeText()

  return segments
}

export function tableRowsByBlock(blocks: readonly string[]): Map<number, TableRowPlacement> {
  const placements = new Map<number, TableRowPlacement>()
  for (let headerBlockIndex = 0; headerBlockIndex < blocks.length; headerBlockIndex++) {
    const headerBlock = blocks[headerBlockIndex] ?? ''
    const headerLines = headerBlock.split('\n')
    if (headerLines.length !== 2 || tableLinesAt(headerLines, 0) === null) {
      continue
    }
    let endIndex = headerBlockIndex + 1
    while (isRowBlock(blocks[endIndex])) {
      endIndex++
    }
    const table = tableOf(headerLines[0] ?? '', blocks.slice(headerBlockIndex + 1, endIndex))
    placements.set(headerBlockIndex, { table, headerBlockIndex, cells: table.header, isHeader: true })
    table.rows.forEach((cells, rowIndex) => {
      placements.set(headerBlockIndex + 1 + rowIndex, { table, headerBlockIndex, cells, isHeader: false })
    })
    headerBlockIndex = endIndex - 1
  }

  return placements
}

function isRowBlock(block: string | undefined): boolean {
  return block !== undefined && block.startsWith('|') && !block.includes('\n')
}

function tableOf(headerLine: string, rowLines: readonly string[]): MarkdownTable {
  const header = cellsOf(headerLine)

  // As GitHub does, a row short of cells is completed and the cells past the header's are dropped.
  return { header, rows: rowLines.map(cellsOf).map(cells => header.map((_name, columnIndex) => cells[columnIndex] ?? '')) }
}

function cellsOf(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map(cell => cell.replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n').trim())
}

function withLeadingPipe(line: string): string {
  const trimmedLine = line.trim()
  return trimmedLine.startsWith('|') ? trimmedLine : `| ${trimmedLine}`
}

// Each column takes the width of its longest cell; when they do not all fit, the narrow ones keep theirs and the
// others share what is left.
export function tableColumnWidths(table: MarkdownTable, availableWidth: number): number[] {
  const wantedWidths = table.header.map((name, columnIndex) =>
    Math.max(MIN_COLUMN_WIDTH, ...[name, ...table.rows.map(cells => cells[columnIndex] ?? '')].map(shownWidthOf)),
  )
  const widths = [...wantedWidths]
  let remainingWidth = availableWidth - TABLE_COLUMN_GAP * (wantedWidths.length - 1)
  const columnsByWantedWidth = wantedWidths.map((_width, columnIndex) => columnIndex).sort((left, right) => (wantedWidths[left] ?? 0) - (wantedWidths[right] ?? 0))
  columnsByWantedWidth.forEach((columnIndex, settledCount) => {
    const share = Math.floor(remainingWidth / (columnsByWantedWidth.length - settledCount))
    const width = Math.max(MIN_COLUMN_WIDTH, Math.min(wantedWidths[columnIndex] ?? 0, share))
    widths[columnIndex] = width
    remainingWidth -= width
  })

  return widths
}

export function tableWidthOf(columnWidths: readonly number[]): number {
  return columnWidths.reduce((total, width) => total + width, 0) + TABLE_COLUMN_GAP * Math.max(0, columnWidths.length - 1)
}

export function shownTextOfCell(cell: string): string {
  return cell.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|~~|`/g, '')
}

function shownWidthOf(cell: string): number {
  return Math.max(...shownTextOfCell(cell).split('\n').map(line => [...line].length))
}

export function cellMarkdownOf(cell: string, isHeader: boolean): string {
  if (isHeader && !cell.includes('*') && !cell.includes('\n')) {
    return `**${cell}**`
  }

  return cell.replace(BLOCK_MARK_AT_CELL_START, '\\$1').replace(NUMBERED_MARK_AT_CELL_START, '$1\\$2')
}
