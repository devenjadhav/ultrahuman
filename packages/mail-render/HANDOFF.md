# Mail rendering

Run `npm install` at the repository root, then `npm run typecheck -w @ultrahuman/mail-render` and `npm test -w @ultrahuman/mail-render`. The workspace exports TypeScript ESM source for Vite and TypeScript-aware Node runtimes. Direct Node import was checked on v22.22.0. During integration, regenerate the root package-lock.json with npm install before running npm ci. The root lockfile is outside this branch's ownership.

## Rendering a message

```ts
import { buildEmailDocument, observeEmailFrame } from '@ultrahuman/mail-render/render';

frame.setAttribute('sandbox', 'allow-same-origin');
let disconnect = () => {};
frame.onload = () => {
  disconnect();
  disconnect = observeEmailFrame(frame, href => showLinkConfirmation(href));
};
frame.srcdoc = buildEmailDocument(message.bodyHtml ?? '', {
  attachments: message.attachments,
  blockRemoteImages: true,
  darkMode: true,
});
// When the pane unmounts, call disconnect() and detach frame.onload.
```

The host owns sizing and navigation. The helper measures the document body on load and resize, cancels anchor clicks, and passes the destination to the host. The srcdoc contains a restrictive CSP and runs without scripts. The same-origin sandbox token gives the parent document access for measurement and listeners. Omit script, form, popup and navigation tokens. Use a separate shadow root per message when rendering inline. In shared light DOM, supply a unique trusted containerClass per instance and contain painting and overflow at the host element. Host styles, delegated event handlers, and sender classes can interact in light DOM.

```ts
import { sanitizeEmailHtml } from '@ultrahuman/mail-render/sanitize';

const result = sanitizeEmailHtml(message.bodyHtml ?? '', {
  attachments: message.attachments,
  allowedImageHosts: ['images.example.org'],
  imageProxy: url => '/images/proxy?url=' + encodeURIComponent(url),
});
shadowRoot.innerHTML = result.html;
showBlockedCount(result.blockedUrls.length);
showExtraAttachments(result.unreferencedInlineAttachments);
```

## API

The package root re-exports all public functions. Subpaths allow server code to import text and message operations directly.

| Subpath | Functions and return values |
| --- | --- |
| sanitize | sanitizeEmailHtml returns wrapped HTML, links with href/text/isMismatched, blockedUrls, trackingUrls, imageOrigins and unreferencedInlineAttachments. sanitizeInline returns only the wrapped HTML. transparentPixel and trackerDomains expose the placeholder and domain list. |
| render | buildEmailDocument returns complete srcdoc. observeEmailFrame returns a cleanup function. darkModeTransform returns a sanitized fragment with dark styles. emailCss and darkModeCss expose the base rules. |
| quotes | splitQuotedHtml and splitQuotedText return visible, quoted and kind. kind is null when there is no boundary. The HTML splitter works on original markup and returns unsanitized fragments. Sanitize both parts before display. |
| text | textToHtml escapes and linkifies text with nested quote levels. Pass flowed and delSp according to the MIME parameters. htmlToText retains bullets, breaks and HTTP link destinations. makeSnippet(body, maxLen = 200) chooses text or HTML heuristically and counts Unicode code points. |
| message | buildReplyQuote and buildForwardHeader return HTML. Both accept optional locale and tz, defaulting to en-US and UTC. Locale changes date formatting. Attribution and field labels are English. buildReplyRecipients returns to and cc arrays, with ownAddresses supplied as email strings. |
| message | findUnsubscribe accepts the core listUnsubscribe and bodyHtml fields plus optional listUnsubscribePost or a case-insensitive string headers record. It returns available oneClickUrl, mailto and url values. One-click requires the header marker and an HTTPS header target. The caller controls confirmation and HTTP requests. |

## Security and fidelity decisions

parse5 normalizes HTML in both runtimes. The serializer emits selected HTML tags and attributes, escaping text and attribute values. CSS Tree parses declarations and selector lists. A conservative property and function allowlist retains table layout, typography, colors, spacing, common media queries and image backgrounds. Sender font faces, imports, active documents, foreign namespaces, positioned elements, pseudo-selectors and unrecognized syntax are discarded. The iframe CSP permits inline styles and limits image network origins to the sanitized result.

Remote images are blocked by default. The allowlist matches exact normalized hostnames. Proxy callbacks receive permitted absolute URLs, including when the caller disables blocking. The caller controls the proxy server's fetch policy. CID resolution uses resolveCid or attachment URLs and permits raster data, HTTP(S), host-relative paths and browser blob URLs. The tracker heuristic reports dimensions and known hosts independently of blocking. A mismatched display host is a UI signal. Plain labels and visually similar Unicode domains can evade this heuristic.

The reference bundle uses shadow-root host listeners and sh-quoted-content/sh-signature wrappers (pretty page.js around lines 317745 and 135198). The reference CSS defines Adelle Email and SuperMailSans Email variants (pretty web_style.page.css around lines 114686–114691). The iframe uses installed font fallbacks because document fonts are isolated. No font assets are embedded.

Dark conversion applies a dark surface and readable foregrounds to simple correspondence. Table layouts, stylesheet-bearing newsletters and image backgrounds keep their original palette in a framed region. Authored inline important colors can still override dark styles. Dark conversion is heuristic. Wide-content scaling, opaque redirects, Outlook VML and SVG graphics have limited fidelity. The letter and newsletter fixtures exercise security and structure. Pixel parity across email providers has yet to be measured.

## Integration notes

No core edits. A future optional Message.listUnsubscribePost field would let the sync layer retain RFC 8058 directly. Runtime verification included fixture-based Vitest, direct Node subpath import, browser bundling and a headless Chrome srcdoc smoke test for height and intercepted navigation.

The parallel docs/spec/04-thread-pane-messages.md was absent in the main checkout at the final check. Compare the integrated pane against that spec when available.
