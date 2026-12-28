const CODE = /(^|\n)[ \t]*(`{3,}|~{3,})[^\n]*(?:\n[\s\S]*?(?:\n[ \t]*\2[^\n]*(?=\n|$)|$)|$)|(?<!`)(`+)(?!`)[^\n]*?[^`\n]\3(?!`)/g
const LINE_BREAK = /<br\s*\/?>/gi
// A picture's tag is left to be turned into a link to it.
const ANY_TAG_BUT_PICTURE = /<(?!\/?img\b)\/?[a-z][a-z0-9]*\b[^>]*>/gi
const BLOCK_TAG = /<\/?(?:details|summary|div|p|center|blockquote|ul|ol|li|dl|dt|dd|section|h[1-6]|hr)\b[^>]*>/gi
const CONTAINER_TAG = /<\/?(?:details|div|p|center|blockquote|ul|ol|dl|section)\b[^>]*>/gi
const UNSTYLED_INLINE_TAG = /<\/?(?:span|sub|sup|ins|u|small|font|picture|source)\b[^>]*>/gi

// GitHub draws the HTML written in a description or a comment; the terminal shows its tags as text. The tags GitHub
// users write become the markdown that reads the same, and those shown inside code stay as written.
export function htmlAsMarkdown(source: string): string {
  if (!/<[a-z!/]/i.test(source)) {
    return source
  }
  const codeParts: string[] = []
  const withoutCode = source.replace(CODE, code => `\u0000${codeParts.push(code) - 1}\u0000`)

  return withoutCode
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')
    .map(line => (isTableLine(line) ? line.replace(BLOCK_TAG, '') : line))
    .join('\n')
    .replace(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi, (_summary, content: string) => {
      const title = content.replace(ANY_TAG_BUT_PICTURE, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
      return title === '' ? '\n\n' : `\n\n**${title}**\n\n`
    })
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_heading, level: string, content: string) =>
      `\n\n${'#'.repeat(Number(level))} ${content.replace(/\s+/g, ' ').trim()}\n\n`)
    .replace(/<hr\s*\/?>/gi, '\n\n---\n\n')
    .replace(/\s*<li\b[^>]*>\s*/gi, '\n- ')
    .replace(/<\/li>/gi, '')
    .replace(CONTAINER_TAG, '\n\n')
    .replace(/<(strong|b)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_tag, _name, content: string) => wrappedIn('**', content))
    .replace(/<(em|i)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_tag, _name, content: string) => wrappedIn('*', content))
    .replace(/<(del|s|strike)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi, (_tag, _name, content: string) => wrappedIn('~~', content))
    .replace(/<(code|kbd|samp|tt)(?:\s[^>]*)?>([^\n]*?)<\/\1>/gi, (_tag, _name, content: string) =>
      wrappedIn('`', content.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')))
    .replace(/<a\s[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi, (_link, doubleQuotedUrl: string | undefined, singleQuotedUrl: string | undefined, content: string) =>
      /<img\b/i.test(content) || content.trim() === '' ? content : `[${content.trim()}](${doubleQuotedUrl ?? singleQuotedUrl ?? ''})`)
    .replace(UNSTYLED_INLINE_TAG, '')
    .split('\n')
    .map(line => (isTableLine(line) ? line : line.replace(LINE_BREAK, '\n')))
    .join('\n')
    .replace(/\n(?:[ \t]*\n){2,}/g, '\n\n')
    .replace(/\u0000(\d+)\u0000/g, (_mark, index: string) => codeParts[Number(index)] ?? '')
    .trim()
}

// A line break in a table's cell cannot be written as one in markdown: the table's own drawing reads the tag.
function isTableLine(line: string): boolean {
  return line.trimStart().startsWith('|')
}

function wrappedIn(mark: string, content: string): string {
  return content.trim() === '' ? content : `${mark}${content.trim()}${mark}`
}
