import {
  escapeHtml as esc,
  fragment,
  attr,
  contents,
  type Node,
} from './tree.ts';
import { splitQuotedHtml, splitQuotedText } from './quotes.ts';
function linkify(s: string) {
  // Bounded local part and domain: an unbounded `[\w.+-]+@` rescans every
  // position of a long word, which made linkify quadratic in line length.
  const pattern =
    /https?:\/\/[^\s<>"]+|[\w.+-]{1,64}@[\w.-]{1,253}\.[a-z]{2,}/gi;
  let out = '',
    offset = 0;
  for (const m of s.matchAll(pattern)) {
    const label = m[0].replace(/[.,;!?]+$/, '');
    const href = /^https?:/i.test(label) ? label : 'mailto:' + label;
    out +=
      esc(s.slice(offset, m.index)) +
      '<a href="' +
      esc(href) +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(label) +
      '</a>';
    offset = m.index! + label.length;
  }
  return out + esc(s.slice(offset));
}
export function textToHtml(
  text: string,
  opts: { flowed?: boolean; delSp?: boolean } = {},
) {
  const lines: { level: number; text: string }[] = [];
  let soft = false;
  for (const line of text.split(/\r\n?|\n/)) {
    // Cap quote depth; browsers flatten past ~512 nested elements anyway, and
    // a million-level quote would otherwise emit a 25 MB document.
    const level = Math.min(line.match(/^>*/)![0].length, 64);
    const tail = line.slice(level);
    const value = level || opts.flowed ? tail.replace(/^ /, '') : tail;
    const previous = lines.at(-1);
    if (soft && previous?.level === level && value !== '-- ')
      previous.text =
        (opts.delSp ? previous.text.slice(0, -1) : previous.text) + value;
    else lines.push({ level, text: value });
    soft = !!opts.flowed && value.endsWith(' ') && value !== '-- ';
  }
  let out = '<div style="white-space:pre-wrap">',
    depth = 0;
  for (const [i, line] of lines.entries()) {
    if (depth === line.level && i) out += '<br>';
    while (depth < line.level) {
      out += '<blockquote>';
      depth++;
    }
    while (depth > line.level) {
      out += '</blockquote>';
      depth--;
    }
    out += linkify(line.text);
  }
  return out + '</blockquote>'.repeat(depth) + '</div>';
}
export function htmlToText(html: string) {
  function read(n: Node, depth = 0): string {
    if ('value' in n) return n.value;
    // Past the depth the renderer keeps, fall back to a flat iterative read
    // rather than recursing until the stack overflows.
    if (depth > 200) return contents(n);
    if (
      !('tagName' in n) ||
      ['script', 'style', 'template', 'head', 'iframe', 'object'].includes(
        n.tagName,
      )
    )
      return '';
    const text = n.childNodes.map((c) => read(c, depth + 1)).join('');
    if (n.tagName === 'img') return attr(n, 'alt');
    if (
      n.tagName === 'a' &&
      /^https?:\/\//i.test(attr(n, 'href')) &&
      attr(n, 'href') !== text
    )
      return text + ' <' + attr(n, 'href') + '>';
    if (n.tagName === 'li') return '\n• ' + text + '\n';
    if (n.tagName === 'td' || n.tagName === 'th') return text + '\t';
    if (n.tagName === 'br') return '\n';
    return /^(div|p|tr|blockquote|pre|h[1-6]|hr|section)$/.test(n.tagName)
      ? '\n' + text + '\n'
      : text;
  }
  return fragment(html)
    .map((n) => read(n))
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
export function makeSnippet(body: string, maxLen = 200) {
  const text =
    /<\/?(?:div|p|span|b|i|em|strong|html|body|table|a|blockquote|br|img|pre|ul|ol|h[1-6]|style)\b/i.test(
      body,
    )
      ? htmlToText(splitQuotedHtml(body).visible)
      : splitQuotedText(body).visible;
  return Array.from(text.replace(/\s+/g, ' ').trim())
    .slice(0, Math.max(0, maxLen))
    .join('');
}
