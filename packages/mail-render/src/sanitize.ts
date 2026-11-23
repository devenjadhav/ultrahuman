import type { Attachment } from '@ultrahuman/core';
import {
  attr,
  contents,
  escapeHtml as esc,
  fragment,
  type Node,
} from './tree.ts';
import { mediaQuery, styles } from './css.ts';

export const transparentPixel =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export const trackerDomains = [
  'track.hubspot.com',
  'open.mlsend.com',
  'open.substack.com',
];
export interface RenderOptions {
  blockRemoteImages?: boolean;
  allowedImageHosts?: readonly string[];
  imageProxy?: (url: string) => string;
  resolveCid?: (contentId: string) => string | null;
  attachments?: readonly Attachment[];
  containerClass?: string;
}
const allowed = new Set(
  'a abbr address article aside b bdi bdo big blockquote br caption center cite code col colgroup dd del div dl dt em figcaption figure font footer h1 h2 h3 h4 h5 h6 header hr i img ins kbd li main mark ol p picture pre q s samp section small span strike strong sub sup table tbody td tfoot th thead tr tt u ul wbr'.split(
    ' ',
  ),
);
const attributes = new Set(
  'align alt bgcolor border cellpadding cellspacing color colspan dir face height lang rowspan size start title valign width'.split(
    ' ',
  ),
);
const voids = new Set(['br', 'img', 'hr', 'col', 'wbr']);
const host = /^[a-z0-9.\[\]:-]+$/i;
const cid = (id: string) => id.trim().replace(/^<|>$/g, '');
function urlFor(value: string) {
  try {
    return new URL(value.startsWith('//') ? 'https:' + value : value);
  } catch {
    return null;
  }
}
/** http(s) URL without embedded credentials and with a plain hostname. */
const remote = (url: URL | null): url is URL =>
  !!url &&
  /^(https?:)$/.test(url.protocol) &&
  !url.username &&
  !url.password &&
  host.test(url.host);
/** `.` or `..` path segments, including percent-encoded forms the browser normalizes. */
const dotSegment = (path: string) =>
  /(?:^|\/)(?:\.|%2e){1,2}(?=\/|$)/i.test(path.replace(/[?#][\s\S]*$/, ''));
function raster(s: string) {
  return /^data:image\/(?:jpeg|png|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(
    s,
  );
}
/**
 * Splits a srcset the way the HTML parser does: a URL is a run of
 * non-whitespace, so commas inside it (Cloudinary, Imgix, data: URLs) belong to
 * the URL; only a comma followed by whitespace, or trailing the URL, ends a candidate.
 */
function srcsetCandidates(value: string): [string, string][] {
  const out: [string, string][] = [];
  const space = /[\t\n\r\f ]/;
  let i = 0;
  while (i < value.length) {
    while (i < value.length && (space.test(value[i]!) || value[i] === ',')) i++;
    let start = i;
    while (i < value.length && !space.test(value[i]!)) i++;
    let url = value.slice(start, i),
      descriptor = '';
    if (url.endsWith(',')) url = url.replace(/,+$/, '');
    else {
      start = i;
      while (i < value.length && value[i] !== ',') i++;
      descriptor =
        value
          .slice(start, i)
          .trim()
          .split(/[\t\n\r\f ]+/)
          .find((d) => /^(?:\d+w|\d*\.?\d+x)$/i.test(d)) ?? '';
    }
    if (url) out.push([url, descriptor]);
  }
  return out;
}
export function sanitizeEmailHtml(html: string, opts: RenderOptions = {}) {
  const scope = opts.containerClass ?? 'uh-email';
  if (!/^[a-zA-Z][\w-]*$/.test(scope))
    throw new TypeError('Invalid container class');
  const blocked = new Set<string>(),
    tracking = new Set<string>(),
    used = new Set<string>();
  const origins = new Set<string>();
  const links: { href: string; text: string; isMismatched: boolean }[] = [];
  function approved(value?: string | null): string {
    if (!value) return transparentPixel;
    if (raster(value) || /^blob:https?:\/\//i.test(value)) return value;
    if (
      /^\/(?!\/)/.test(value) &&
      !/[\\\x00-\x20]/.test(value) &&
      !dotSegment(value)
    ) {
      origins.add("'self'");
      return value;
    }
    const u = urlFor(value);
    if (!remote(u)) return transparentPixel;
    origins.add(u.origin);
    return u.href;
  }
  function image(input: string, pixel = false): string {
    const s = input.trim();
    if (/^cid:/i.test(s)) {
      let id = s.slice(4);
      try {
        id = decodeURIComponent(id);
      } catch {
        return transparentPixel;
      }
      id = cid(id);
      const result = approved(
        opts.resolveCid?.(id) ??
          opts.attachments?.find((a) => a.contentId && cid(a.contentId) === id)
            ?.url,
      );
      if (result !== transparentPixel) used.add(id);
      return result;
    }
    if (raster(s)) return s;
    const u = urlFor(s);
    if (!remote(u)) return transparentPixel;
    if (
      pixel ||
      trackerDomains.some(
        (h) => u.hostname === h || u.hostname.endsWith('.' + h),
      )
    )
      tracking.add(u.href);
    if (
      opts.blockRemoteImages !== false &&
      !opts.allowedImageHosts?.includes(u.hostname)
    ) {
      blocked.add(u.href);
      return transparentPixel;
    }
    return approved(opts.imageProxy ? opts.imageProxy(u.href) : u.href);
  }
  function render(n: Node, depth: number): string {
    if (depth > 200) return '';
    if ('value' in n) return esc(n.value);
    if (!('tagName' in n) || n.namespaceURI !== 'http://www.w3.org/1999/xhtml')
      return '';
    const tag = n.tagName;
    if (tag === 'style') {
      const css = styles(
        n.childNodes.map(contents).join(''),
        true,
        scope,
        image,
      );
      const media = attr(n, 'media').trim();
      if (!media || /^(?:all|screen)$/i.test(media))
        return '<style>' + css + '</style>';
      // Sender media (e.g. print) must keep its condition, or the rules would hide screen content.
      return mediaQuery.test(media)
        ? '<style>@media ' + media + '{' + css + '}</style>'
        : '';
    }
    if (!allowed.has(tag)) return '';
    const attrs: [string, string][] = [];
    const pixel = ['width', 'height'].every(
      (k) =>
        /^(?:0|1)(?:px)?$/.test(attr(n, k)) ||
        new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*[01]px(?:\\s*;|$)', 'i').test(
          attr(n, 'style'),
        ),
    );
    for (const { name, value } of n.attrs) {
      if (attributes.has(name) || name === 'class') attrs.push([name, value]);
      else if (name === 'id' && /^[\w-]+$/.test(value))
        attrs.push([name, 'email-' + value]);
      else if (name === 'style')
        attrs.push([name, styles(value, false, scope, image)]);
      else if ((tag === 'img' && name === 'src') || name === 'background')
        attrs.push([name, image(value, pixel)]);
      else if (tag === 'img' && name === 'srcset') {
        const candidates: string[] = [];
        for (const [source, descriptor] of srcsetCandidates(value)) {
          const url = image(source, pixel);
          // Emit only URLs the browser will re-tokenize as one candidate.
          if (raster(url) || !/\s|,$/.test(url))
            candidates.push(url + (descriptor ? ' ' + descriptor : ''));
        }
        if (candidates.length) attrs.push([name, candidates.join(', ')]);
      } else if (tag === 'a' && name === 'href') {
        const u = urlFor(value);
        if (!u || !['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol))
          continue;
        const text = contents(n).trim();
        const display = urlFor(
          /^([\w-]+\.)+[\w-]+(?:[/:?#]|$)/.test(text)
            ? 'https://' + text
            : text,
        );
        links.push({
          href: u.href,
          text,
          isMismatched: remote(display) && display.hostname !== u.hostname,
        });
        attrs.push(
          ['href', u.href],
          ['target', '_blank'],
          ['rel', 'noopener noreferrer'],
        );
      }
    }
    const open =
      '<' +
      tag +
      attrs.map(([k, v]) => ' ' + k + '="' + esc(v) + '"').join('') +
      '>';
    if (voids.has(tag)) return open;
    // The parser drops one newline after <pre>; re-emit it so a leading blank line survives re-parsing.
    const first = n.childNodes[0];
    const lead =
      tag === 'pre' && first && 'value' in first && first.value.startsWith('\n')
        ? '\n'
        : '';
    return (
      open +
      lead +
      n.childNodes.map((c) => render(c, depth + 1)).join('') +
      '</' +
      tag +
      '>'
    );
  }
  const body = fragment(html)
    .map((n) => render(n, 0))
    .join('');
  return {
    html: '<div class="' + scope + '">' + body + '</div>',
    links,
    blockedUrls: [...blocked],
    trackingUrls: [...tracking],
    imageOrigins: [...origins],
    unreferencedInlineAttachments: (opts.attachments ?? []).filter(
      (a) => a.isInline && !used.has(cid(a.contentId ?? '')),
    ),
  };
}
export const sanitizeInline = (html: string, opts?: RenderOptions) =>
  sanitizeEmailHtml(html, opts).html;
