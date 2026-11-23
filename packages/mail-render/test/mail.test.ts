import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as mail from '../src/index.js';
const fixture = (name: string) =>
  readFileSync(new URL('./fixtures/' + name, import.meta.url), 'utf8');
describe('message rendering', () => {
  it('retains layout, responsive CSS and scopes every selector', () => {
    const r = mail.sanitizeEmailHtml(fixture('newsletter.html'));
    expect(r.html).toContain('<table>');
    expect(r.html).toContain(
      '@media (max-width:600px){.uh-email .column{width:100%}}',
    );
    expect(r.html).toContain('.uh-email .hero,.uh-email td');
    expect(r.html).not.toMatch(/fonts.invalid|cdn.example|open.substack.com/);
    expect(r.blockedUrls).toEqual([
      'https://cdn.example/cover.png',
      'https://open.substack.com/pixel',
    ]);
    expect(r.trackingUrls).toEqual(['https://open.substack.com/pixel']);
  });
  it('processes individual srcset candidates and proxies only permitted hosts', () => {
    const r = mail.sanitizeEmailHtml(fixture('mailchimp.html'), {
      allowedImageHosts: ['cdn.example'],
      imageProxy: (url) => '/image?src=' + encodeURIComponent(url),
    });
    expect(r.html).toContain('banner 1x, /image');
    expect(r.blockedUrls).toEqual(['https://list.example/track/open']);
    expect(r.trackingUrls).toEqual(r.blockedUrls);
  });
  it('drops active markup and unsafe CSS in both modes', () => {
    expect(mail.sanitizeInline(fixture('hostile.html'))).toBe(
      '<div class="uh-email"><a>click</a><span style="color:red">text</span><a>download</a>\n</div>',
    );
    const r = mail.buildEmailDocument(fixture('hostile.html'));
    expect(r).toContain("script-src 'none'");
    expect(r).not.toContain('<script');
  });
  it('resolves CID references and retains unresolved attachments', () => {
    const attachments = ['diagram@example', 'extra'].map((contentId) => ({
      contentId: '<' + contentId + '>',
      id: contentId,
      messageId: 'm',
      isInline: true,
      size: 10,
      filename: 'image.png',
      mimeType: 'image/png',
    }));
    const r = mail.sanitizeEmailHtml(fixture('cid.html'), {
      attachments,
      resolveCid: (id) => '/parts/' + id,
    });
    expect(r.html).toContain('src="/parts/diagram@example"');
    expect(r.unreferencedInlineAttachments).toEqual(attachments.slice(1));
  });
  it('flags host mismatch and preserves RTL', () => {
    const r = mail.sanitizeEmailHtml(
      '<a href="https://other.example">https://bank.example</a>' +
        fixture('rtl.html'),
    );
    expect(r.links[0]?.isMismatched).toBe(true);
    expect(r.html).toContain('dir="rtl">مرحبا');
  });
  it.each([
    ['apple', 'apple'],
    ['outlook', 'outlook'],
    ['gmail', 'gmail'],
  ])('splits %s', (name, kind) => {
    const split = mail.splitQuotedHtml(fixture(name + '.html'));
    expect(split.kind).toBe(kind);
    expect(split.visible).not.toMatch(/gmail_attr|blockquote|divRply/);
    expect(split.quoted.length).toBeGreaterThan(20);
  });
  it('preserves editorial blockquotes and horizontal rules', () => {
    const html =
      '<blockquote>Words to live by.</blockquote><hr><p>Analysis</p>';
    expect(mail.splitQuotedHtml(html).visible).toBe(html);
  });
  it('extracts readable snippets and flowed text', () => {
    expect(mail.makeSnippet(fixture('plain.txt'))).toBe(
      "Let's review this tomorrow.",
    );
    expect(mail.makeSnippet(fixture('gmail.html'))).toBe(
      'Confirmed for Tuesday.',
    );
    expect(
      mail.textToHtml('> hello \n> world\n>> <x>', { flowed: true }),
    ).toContain('<blockquote>hello world<blockquote>&lt;x&gt;');
    expect(
      mail.htmlToText(
        '<ul><li><a href="https://example.org">Example</a></li></ul>',
      ),
    ).toBe('• Example <https://example.org>');
  });
  it('separates simple and art-directed dark styles', () => {
    expect(mail.darkModeTransform('<p>Hello</p>')).toContain(
      '<div class="uh-simple">',
    );
    expect(mail.darkModeTransform(fixture('newsletter.html'))).toContain(
      '<div class="uh-complex">',
    );
  });
  it('reads one-click only from headers', () => {
    expect(
      mail.findUnsubscribe({ bodyHtml: fixture('newsletter.html') }),
    ).toEqual({ url: 'https://list.example/settings' });
    expect(
      mail.findUnsubscribe({
        headers: {
          'List-Unsubscribe':
            '<mailto:leave@example.org>, <https://example.org/leave>',
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      }),
    ).toEqual({
      mailto: 'mailto:leave@example.org',
      url: 'https://example.org/leave',
      oneClickUrl: 'https://example.org/leave',
    });
  });
  it('honors Reply-To, aliases and de-duplicates across To/Cc', () => {
    const recipient = { email: 'list@example.org' };
    const m = {
      from: { email: 'author@example.org' },
      replyTo: [recipient],
      to: [{ email: 'ME@example.org' }],
      cc: [recipient, { email: 'cc@example.org' }],
      internalDate: Date.UTC(2026, 10, 23, 9),
      subject: '<update>',
    } as Parameters<typeof mail.buildReplyQuote>[0];
    expect(
      mail.buildReplyRecipients(m, 'replyAll', ['me@example.org']),
    ).toEqual({ to: [recipient], cc: [m.cc[1]] });
    expect(mail.buildReplyQuote(m)).toContain(
      'On Mon, Nov 23, 2026 at 9:00 AM',
    );
    expect(mail.buildForwardHeader(m)).toContain('Subject: &lt;update&gt;');
  });
});

describe('render policy boundaries', () => {
  it.each([
    'javascript:hello',
    'data:text/html,hello',
    'file:///etc/hosts',
    '/relative',
    'data:image/svg+xml,test',
  ])('drops unsupported sender source %s', (src) => {
    expect(mail.sanitizeInline('<img src="' + src + '">')).toContain(
      mail.transparentPixel,
    );
  });
  it('filters background attributes, CSS functions and unscopable rules', () => {
    const html =
      '<style>@font-face{src:url(https://a.example/font)} :root{color:red} td{background:url(//a.example/bg)}</style><table background="//a.example/table" style="background:image-set(\'https://a.example/a\' 1x);behavior:url(test);padding:4px"></table>';
    const r = mail.sanitizeEmailHtml(html);
    expect(r.html).not.toMatch(/a\.example|font-face|:root|behavior|image-set/);
    expect(r.html).toContain('padding:4px');
    expect(r.blockedUrls).toEqual([
      'https://a.example/bg',
      'https://a.example/table',
    ]);
  });
  it('preserves body formatting and avoids trusting a stylesheet scope from markup', () => {
    const html =
      '<html dir="rtl"><head><style>td{color:red}</style></head><body bgcolor="white"><table><tr><td>Hi</td></tr></table></body></html>';
    expect(mail.sanitizeInline(html, { containerClass: 'msg1' })).toContain(
      '<div dir="rtl" bgcolor="white">',
    );
    expect(mail.sanitizeInline(html, { containerClass: 'msg1' })).toContain(
      '.msg1 td{color:red}',
    );
    expect(() =>
      mail.sanitizeInline(html, { containerClass: 'bad,body' }),
    ).toThrow();
  });
  it.each([
    'On Monday, Jo wrote:',
    'Le lundi Jo a écrit :',
    'Am Montag schrieb Jo:',
    '-----Original Message-----',
    '-- ',
  ])('recognizes %j at a line boundary', (line) => {
    expect(
      mail.splitQuotedText('Answer\n' + line + '\nOld message').visible,
    ).toBe('Answer\n');
  });
  it('preserves an interleaved response', () => {
    const text = '> Quoted\nMy answer\n> Another question\nAnother answer';
    expect(mail.splitQuotedText(text).kind).toBeNull();
  });
});
