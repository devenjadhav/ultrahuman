import { attr, contents, fragment, serializeOuter, type Node } from './tree.ts';
export type QuoteKind =
  | 'gmail'
  | 'outlook'
  | 'apple'
  | 'yahoo'
  | 'superhuman'
  | 'quote'
  | 'signature'
  | 'forward'
  | null;
export interface QuoteSplit {
  visible: string;
  quoted: string;
  kind: QuoteKind;
}
const attribution =
  /^(?:On\s+.{3,500}\bwrote:|Le\s+.{3,500}\ba écrit\s*:|Am\s+.{3,500}\bschrieb\b.{0,200}:)\s*$/i;
const header =
  /^From:[^\n]*\n\s*(?:Sent|Date):[^\n]*\n\s*To:[\s\S]{1,600}?Subject:/i;
function lineKind(line: string): QuoteKind {
  if (line === '-- ') return 'signature';
  if (
    /^-{2,}\s*(?:Original Message|Forwarded message)\s*-{2,}$/i.test(
      line.trim(),
    )
  )
    return 'forward';
  return attribution.test(line.trim()) ? 'quote' : null;
}
export function splitQuotedText(text: string): QuoteSplit {
  const lines = text.split(/(?<=\n)/);
  let lastAuthoredLine = lines.length - 1;
  while (lastAuthoredLine >= 0) {
    const line = lines[lastAuthoredLine]!;
    if (line.trim() && !/^\s*>/.test(line)) break;
    lastAuthoredLine--;
  }
  let offset = 0;
  for (const [index, raw] of lines.entries()) {
    const line = raw.replace(/\r?\n$/, '');
    let kind = lineKind(line);
    if (
      !kind &&
      /^From:/i.test(line) &&
      header.test(text.slice(offset, offset + 1000))
    )
      kind = 'outlook';
    if (
      !kind &&
      /^\s*>/.test(line) &&
      index > lastAuthoredLine
    )
      kind = 'quote';
    if (kind)
      return {
        visible: text.slice(0, offset),
        quoted: text.slice(offset),
        kind,
      };
    offset += raw.length;
  }
  return { visible: text, quoted: '', kind: null };
}
export function splitQuotedHtml(html: string): QuoteSplit {
  function split(nodes: Node[], depth: number): QuoteSplit {
    let visible = '';
    for (const [i, n] of nodes.entries()) {
      let kind: QuoteKind = null;
      if ('tagName' in n) {
        const classes = attr(n, 'class').split(/\s+/);
        if (classes.some((c) => ['gmail_attr', 'gmail_quote'].includes(c)))
          kind = 'gmail';
        else if (
          classes.includes('sh-signature') ||
          classes.includes('gmail_signature')
        )
          kind = 'signature';
        else if (
          classes.some(
            (c) => c === 'yahoo_quoted' || c.endsWith('_yahoo_quoted'),
          )
        )
          kind = 'yahoo';
        else if (
          classes.some((c) =>
            /^sh-(?:quoted-content|quote|gmail-quote)$/.test(c),
          )
        )
          kind = 'superhuman';
        else if (
          /^divRplyFwdMsg$/i.test(attr(n, 'id')) ||
          (/border-top:\s*solid\s+#e1e1e1/i.test(attr(n, 'style')) &&
            /From:[\s\S]+(?:Sent|Date):[\s\S]+To:[\s\S]+Subject:/i.test(contents(n)))
        )
          kind = 'outlook';
        else if (n.tagName === 'blockquote' && attr(n, 'type') === 'cite')
          kind = 'apple';
        else if (n.tagName === 'hr') {
          const following = nodes
            .slice(i + 1, i + 8)
            .map(contents)
            .join('\n')
            .trimStart();
          if (header.test(following)) kind = 'outlook';
          else if (attribution.test(following.split('\n')[0] ?? ''))
            kind = 'quote';
        }
        if (!kind && ['div', 'p', 'span'].includes(n.tagName)) {
          const value = contents(n);
          if (/^From:/i.test(value.trimStart()) && header.test(value))
            kind = 'outlook';
          else if (
            !n.childNodes.some(
              (c) => 'tagName' in c && ['div', 'p'].includes(c.tagName),
            )
          )
            kind = lineKind(value);
        }
        // Quote wrappers sit near the top of a message; stop descending past a
        // sane depth so a deeply nested message costs O(depth x size) at most.
        if (
          !kind &&
          depth < 64 &&
          n.childNodes.length &&
          !['style', 'script'].includes(n.tagName)
        ) {
          const inner = split(n.childNodes, depth + 1);
          if (inner.kind) {
            const shell = serializeOuter({ ...n, childNodes: [] });
            const wrap = (s: string) =>
              s
                ? shell.replace(/(<\/[^>]+>)$/, (_, end: string) => s + end)
                : '';
            return {
              visible: visible + wrap(inner.visible),
              quoted:
                wrap(inner.quoted) +
                nodes
                  .slice(i + 1)
                  .map((child) => serializeOuter(child))
                  .join(''),
              kind: inner.kind,
            };
          }
        }
      } else if ('value' in n) kind = lineKind(n.value);
      if (kind)
        return {
          visible,
          quoted: nodes
            .slice(i)
            .map((child) => serializeOuter(child))
            .join(''),
          kind,
        };
      visible += serializeOuter(n);
    }
    return { visible, quoted: '', kind: null };
  }
  try {
    const result = split(fragment(html), 0);
    return result.kind ? result : { visible: html, quoted: '', kind: null };
  } catch {
    // parse5's serializer recurses once per nesting level; hostile depth
    // overflows the stack. Treat the message as having no quote boundary.
    return { visible: html, quoted: '', kind: null };
  }
}
