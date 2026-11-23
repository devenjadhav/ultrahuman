import { sanitizeEmailHtml, type RenderOptions } from './sanitize.ts';

export const emailCss = `html,body{margin:0;padding:0}body{font:16px/1.5 "Superhuman Adelle Email","SuperMailSans Email",color-emoji-override,sans-serif,"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji";overflow-wrap:break-word}img{max-width:100%;height:auto}blockquote{margin:0 0 0 .8em;padding-left:1em;border-left:2px solid #ccc}`;
export const darkModeCss = `.uh-dark{background:#202124;color:#e8eaed;color-scheme:dark}.uh-dark .uh-simple,.uh-dark .uh-simple *{color:#e8eaed!important;background-color:transparent!important}.uh-dark .uh-simple a,.uh-dark .uh-simple a *{color:#9bc4ff!important}.uh-dark .uh-complex{color-scheme:light;color:#222;background:white}`;
function frame(html: string) {
  const complex =
    /<(?:table|style)\b|background(?:-image)?\s*[:=][^;>]*(?:url\(|gradient\()/i.test(
      html,
    );
  return (
    '<div class="uh-dark"><div class="' +
    (complex ? 'uh-complex' : 'uh-simple') +
    '">' +
    html +
    '</div></div>'
  );
}
export function darkModeTransform(html: string, opts?: RenderOptions) {
  return (
    '<style>' +
    darkModeCss +
    '</style>' +
    frame(sanitizeEmailHtml(html, opts).html)
  );
}
export function buildEmailDocument(
  html: string,
  opts: RenderOptions & { darkMode?: boolean } = {},
) {
  const clean = sanitizeEmailHtml(html, opts);
  const csp =
    "default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src data: blob: " +
    clean.imageOrigins.join(' ');
  return (
    '<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="' +
    csp +
    '"><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
    emailCss +
    (opts.darkMode ? darkModeCss : '') +
    '</style></head><body>' +
    (opts.darkMode ? frame(clean.html) : clean.html) +
    '</body></html>'
  );
}
/** Attach after load to a sandbox="allow-same-origin" srcdoc frame. */
export function observeEmailFrame(
  iframe: HTMLIFrameElement,
  onLink: (url: string, event: MouseEvent) => void,
) {
  const doc = iframe.contentDocument;
  if (!doc?.body)
    throw new Error('Email frame document must be accessible and loaded');
  function resize() {
    iframe.style.height =
      Math.ceil(doc!.body.getBoundingClientRect().height) + 'px';
  }
  function click(event: MouseEvent) {
    const anchor = (event.target as Element | null)?.closest?.('a[href]');
    if (anchor) {
      event.preventDefault();
      onLink(anchor.getAttribute('href')!, event);
    }
  }
  const observer = new ResizeObserver(resize);
  doc.body.style.display = 'flow-root';
  observer.observe(doc.body);
  resize();
  doc.addEventListener('click', click);
  doc.addEventListener('auxclick', click);
  return () => {
    observer.disconnect();
    doc.removeEventListener('click', click);
    doc.removeEventListener('auxclick', click);
  };
}
