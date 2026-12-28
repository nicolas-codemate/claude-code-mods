import { expect, test } from 'claude-code/testing'

import { splitMarkdownBlocks } from './markdown'
import { cellMarkdownOf, segmentsOfMarkdown, tableColumnWidths, tableRowsByBlock, tableWidthOf } from './tables'

const TABLE = ['| # | Question |', '|---|:--|', '| D1 | `a \\| b`<br>c |', '| D2 |']

test('each row of a table makes a block that knows its table', async () => {
  const blocks = splitMarkdownBlocks(['Intro', ...TABLE, '', 'After'].join('\n'))
  expect(blocks).toEqual(['Intro', '| # | Question |\n|---|:--|', '| D1 | `a \\| b`<br>c |', '| D2 |', 'After'])

  const placements = tableRowsByBlock(blocks)
  expect([...placements.keys()]).toEqual([1, 2, 3])
  expect(placements.get(2)?.cells).toEqual(['D1', '`a | b`\nc'])
  expect(placements.get(3)?.cells).toEqual(['D2', ''])
  expect(placements.get(3)?.headerBlockIndex).toBe(1)
})

test('a table is told apart from the text around it, one shown in a code block is not', async () => {
  expect(segmentsOfMarkdown(['Before', ...TABLE, '', 'After'].join('\n')).map(segment => segment.kind)).toEqual(['text', 'table', 'text'])
  expect(segmentsOfMarkdown(['```', ...TABLE, '```'].join('\n')).map(segment => segment.kind)).toEqual(['text'])
  expect(segmentsOfMarkdown('a | b\n- | -\n1 | 2')).toEqual([{ kind: 'table', table: { header: ['a', 'b'], rows: [['1', '2']] } }])
})

test('columns keep the width of their text when it fits, else the long ones share the room left', async () => {
  const table = { header: ['#', 'Question', 'Choice'], rows: [['D1', 'q'.repeat(200), 'c'.repeat(100)]] }
  expect(tableColumnWidths(table, 400)).toEqual([3, 200, 100])
  const widths = tableColumnWidths(table, 80)
  expect(widths[0]).toBe(3)
  expect(tableWidthOf(widths)).toBeLessThanOrEqual(80)
  expect(tableWidthOf(widths)).toBeGreaterThan(77)
})

test('a cell never starts a heading or a list', async () => {
  expect(cellMarkdownOf('#', true)).toBe('**#**')
  expect(cellMarkdownOf('- none', false)).toBe('\\- none')
  expect(cellMarkdownOf('1. first', false)).toBe('1\\. first')
})
