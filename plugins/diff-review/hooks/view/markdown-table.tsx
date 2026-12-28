import type { MarkdownTable } from '../tables'
import { cellMarkdownOf, segmentsOfMarkdown, TABLE_COLUMN_GAP, tableColumnWidths, tableWidthOf } from '../tables'
import { renderMarkdownWithImages } from './labels'
import type { ExplorerActions, ViewElements } from './types'

// The engine sizes a table on the whole terminal, not on the pane: past the pane's width its lines wrap and the table
// falls apart. Tables are drawn here instead, on the columns at hand, and the rest is left to the engine.
export function renderMarkdownWithTables(ui: ViewElements, key: string, markdown: string, columns: number, actions: ExplorerActions) {
  const { Box } = ui
  const segments = segmentsOfMarkdown(markdown)
  if (segments.every(segment => segment.kind === 'text')) {
    return renderMarkdownWithImages(ui, key, markdown, actions)
  }

  return (
    <Box flexDirection="column" flexShrink={0} rowGap={1}>
      {segments.map((segment, segmentIndex) => {
        const segmentKey = `${key}-${segmentIndex}`
        switch (segment.kind) {
          case 'text':
            return renderMarkdownWithImages(ui, segmentKey, segment.text, actions)
          case 'table':
            return renderTable(ui, segmentKey, segment.table, columns, actions)
        }
      })}
    </Box>
  )
}

function renderTable(ui: ViewElements, key: string, table: MarkdownTable, columns: number, actions: ExplorerActions) {
  const { Box } = ui
  const columnWidths = tableColumnWidths(table, columns)

  return (
    <Box key={key} flexDirection="column" flexShrink={0}>
      {[table.header, ...table.rows].map((cells, rowIndex) =>
        renderTableRow(ui, `${key}-row-${rowIndex}`, { cells, isHeader: rowIndex === 0, columnWidths }, actions),
      )}
    </Box>
  )
}

export function renderTableRow(
  ui: ViewElements,
  key: string,
  row: { cells: readonly string[]; isHeader: boolean; columnWidths: readonly number[] },
  actions: ExplorerActions,
) {
  const { Box, Text } = ui

  return (
    <Box key={key} flexDirection="column" flexShrink={0}>
      {!row.isHeader && <Text color={ui.theme.muted} dimColor>{'─'.repeat(tableWidthOf(row.columnWidths))}</Text>}
      <Box flexDirection="row" flexShrink={0} columnGap={TABLE_COLUMN_GAP}>
        {row.cells.map((cell, columnIndex) => (
          <Box key={`${key}-cell-${columnIndex}`} width={row.columnWidths[columnIndex] ?? 0} flexShrink={0} flexDirection="column">
            {cell === '' ? <Text> </Text> : renderMarkdownWithImages(ui, `${key}-text-${columnIndex}`, cellMarkdownOf(cell, row.isHeader), actions)}
          </Box>
        ))}
      </Box>
    </Box>
  )
}
