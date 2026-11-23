import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
export { parseFragment, serializeOuter } from 'parse5';
export type Node = DefaultTreeAdapterMap['childNode'];
export type Element = DefaultTreeAdapterMap['element'];
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const attr = (el: Element, key: string) => el.attrs.find(a => a.name === key)?.value ?? '';
export function contents(n: Node): string {
  if ('value' in n) return n.value;
  if ('tagName' in n && !['style','script','template'].includes(n.tagName))
    return n.tagName === 'br' ? '\n' : n.childNodes.map(contents).join('');
  return '';
}
export const fragment = (html: string) => parseFragment(html).childNodes;
