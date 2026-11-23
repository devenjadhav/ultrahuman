import { parse, type DefaultTreeAdapterMap } from 'parse5';
export { parseFragment, serializeOuter } from 'parse5';
export type Node = DefaultTreeAdapterMap['childNode'];
export type Element = DefaultTreeAdapterMap['element'];
export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );
export const attr = (el: Element, key: string) =>
  el.attrs.find((a) => a.name === key)?.value ?? '';
/** Text content. Iterative so hostile nesting depth cannot overflow the call stack. */
export function contents(n: Node): string {
  const out: string[] = [];
  const stack: Node[] = [n];
  while (stack.length) {
    const node = stack.pop()!;
    if ('value' in node) out.push(node.value);
    else if (
      'tagName' in node &&
      !['style', 'script', 'template'].includes(node.tagName)
    ) {
      if (node.tagName === 'br') out.push('\n');
      else
        for (let i = node.childNodes.length - 1; i >= 0; i--)
          stack.push(node.childNodes[i]!);
    }
  }
  return out.join('');
}
/**
 * Parses sender markup with the document algorithm. parse5's fragment parser
 * detaches each top-level node from its scratch root one at a time (an array
 * splice per node), so a message with a few hundred thousand sibling tags took
 * minutes; the document parser is linear. Body-context parsing also matches how
 * a browser re-parses the sanitized output inside a block container.
 */
export function fragment(html: string): Node[] {
  const document = /<(?:html|body|head)\b/i.test(html);
  const root = parse(html).childNodes.find(
    (n): n is Element => 'tagName' in n && n.tagName === 'html',
  );
  if (!root) return [];
  return root.childNodes.flatMap((node): Node[] => {
    if (!('tagName' in node)) return [];
    if (node.tagName === 'head')
      return node.childNodes.filter(
        (n) => 'tagName' in n && n.tagName === 'style',
      );
    if (node.tagName !== 'body') return [];
    if (!document) return node.childNodes;
    return [
      {
        ...node,
        tagName: 'div',
        nodeName: 'div',
        attrs: [
          ...root.attrs.filter(
            (a) =>
              ['dir', 'lang'].includes(a.name) &&
              !node.attrs.some((b) => b.name === a.name),
          ),
          ...node.attrs,
        ],
      },
    ];
  });
}
