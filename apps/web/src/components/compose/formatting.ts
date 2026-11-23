import type Squire from 'squire-rte'
import {
  IconBold,
  IconItalic,
  IconUnderline,
  IconStrikethrough,
  IconLink,
  IconList,
  IconNumberedList,
  IconQuote,
  IconCode,
  IconIndent,
  IconOutdent,
  IconAI,
} from './icons'

export const formats = [
  ['Bold', 'b', 'B', IconBold],
  ['Italic', 'i', 'I', IconItalic],
  ['Underline', 'u', 'U', IconUnderline],
  ['Strikethrough', 'shift+x', 'S', IconStrikethrough],
  ['Insert link', 'k', 'A', IconLink],
  ['Text color', 'o', '', null],
  ['Numbered list', 'shift+7', 'OL', IconNumberedList],
  ['Bulleted list', 'shift+8', 'UL', IconList],
  ['Block quote', 'shift+9', 'BLOCKQUOTE', IconQuote],
  ['Write with AI', 'j', '', IconAI],
  ['Font size', '', '', null],
  ['Inline code', '', 'CODE', IconCode],
  ['Indent', ']', '', IconIndent],
  ['Outdent', '[', '', IconOutdent],
  ['Clear formatting', '\\', '', null],
] as const
export type Format = (typeof formats)[number][0]
export function formatShortcut(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return
  const key =
    (e.shiftKey ? 'shift+' : '') +
    (/^Digit\d$/.test(e.code) ? e.code.slice(-1) : e.key.toLowerCase())
  return formats.find((f) => f[1] === key)?.[0]
}
export function applyFormat(ed: Squire, value: Format) {
  switch (value) {
    case 'Bold':
      return ed.hasFormat('B') ? ed.removeBold() : ed.bold()
    case 'Italic':
      return ed.hasFormat('I') ? ed.removeItalic() : ed.italic()
    case 'Underline':
      return ed.hasFormat('U') ? ed.removeUnderline() : ed.underline()
    case 'Strikethrough':
      return ed.hasFormat('S') ? ed.removeStrikethrough() : ed.strikethrough()
    case 'Numbered list':
      return ed.hasFormat('OL') ? ed.removeList() : ed.makeOrderedList()
    case 'Bulleted list':
      return ed.hasFormat('UL') ? ed.removeList() : ed.makeUnorderedList()
    case 'Block quote':
      return ed.hasFormat('BLOCKQUOTE')
        ? ed.decreaseQuoteLevel()
        : ed.increaseQuoteLevel()
    case 'Inline code':
      return ed.changeFormat(
        ed.hasFormat('CODE') ? null : { tag: 'CODE' },
        ed.hasFormat('CODE') ? { tag: 'CODE' } : null,
      )
    case 'Indent':
      return /(?:OL|UL)>/.test(ed.getPath())
        ? ed.increaseListLevel()
        : ed.increaseQuoteLevel()
    case 'Outdent':
      return /(?:OL|UL)>/.test(ed.getPath())
        ? ed.decreaseListLevel()
        : ed.decreaseQuoteLevel()
    case 'Clear formatting':
      return ed.removeAllFormatting()
  }
}
export const colors = [
  ['No color', '#222222'],
  ['Lava Red', '#de5454'],
  ['Irascible Orange', '#e99638'],
  ['Seafoam Green', '#5cba87'],
  ['Conscientious Blue', '#4a8fe1'],
  ['Pretty In Pink', '#c976d1'],
] as const
