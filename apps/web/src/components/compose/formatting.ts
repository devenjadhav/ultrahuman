import type Squire from 'squire-rte'
import {
  IconTextBold,
  IconTextItalic,
  IconTextUnderline,
  IconTextStrikethrough,
  IconLink,
  IconListBullets,
  IconListNumbers,
  IconTextPullQuote,
  IconCode,
  IconArrowRight,
  IconArrowLeft,
  IconSparkleGlyph,
} from '@ultrahuman/ui/icons'

export const formats = [
  ['Bold', 'b', 'B', IconTextBold],
  ['Italic', 'i', 'I', IconTextItalic],
  ['Underline', 'u', 'U', IconTextUnderline],
  ['Strikethrough', 'shift+x', 'S', IconTextStrikethrough],
  ['Insert link', 'k', 'A', IconLink],
  ['Text color', 'o', '', null],
  ['Numbered list', 'shift+7', 'OL', IconListNumbers],
  ['Bulleted list', 'shift+8', 'UL', IconListBullets],
  ['Block quote', 'shift+9', 'BLOCKQUOTE', IconTextPullQuote],
  ['Write with AI', 'j', '', IconSparkleGlyph],
  ['Font size', '', '', null],
  ['Inline code', '', 'CODE', IconCode],
  ['Indent', ']', '', IconArrowRight],
  ['Outdent', '[', '', IconArrowLeft],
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
