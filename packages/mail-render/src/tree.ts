import { parse, parseFragment, type DefaultTreeAdapterMap } from 'parse5';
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
export function contents(n: Node): string {
  if ('value' in n) return n.value;
  if ('tagName' in n && !['style', 'script', 'template'].includes(n.tagName))
    return n.tagName === 'br' ? '\n' : n.childNodes.map(contents).join('');
  return '';
}
export function fragment(html: string): Node[] {
  if (!/<(?:html|body|head)\b/i.test(html))
    return parseFragment(html).childNodes;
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
