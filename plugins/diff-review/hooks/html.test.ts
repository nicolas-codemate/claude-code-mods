import { expect, test } from 'claude-code/testing'

import { htmlAsMarkdown } from './html'

test('the HTML of a description becomes the markdown that reads the same', async () => {
  expect(htmlAsMarkdown('<details>\n<summary><strong>Decisions</strong> (14)</summary>\n\nText.\n\n</details>\n\nAfter.')).toBe(
    '**Decisions (14)**\n\nText.\n\nAfter.',
  )
  expect(htmlAsMarkdown('<!-- template\nnote -->A <b>bold</b> <kbd>x</kbd><br>next <a href="https://example.com">page</a>')).toBe(
    'A **bold** `x`\nnext [page](https://example.com)',
  )
  expect(htmlAsMarkdown('<h2>Notes</h2><ul><li>one</li><li>two</li></ul>')).toBe('## Notes\n\n- one\n- two')
})

test('tags inside code, unknown tags and pictures stay as written', async () => {
  const source = 'A `<details>` and Map<string, Total>\n\n```html\n<b>x</b>\n\n\n<br>\n```\n\n<img src="https://example.com/a.png">'
  expect(htmlAsMarkdown(source)).toBe(source)
})

test('a line break in a table cell is left for the table to draw', async () => {
  expect(htmlAsMarkdown('| a<br>b | <b>c</b> |')).toBe('| a<br>b | **c** |')
})
