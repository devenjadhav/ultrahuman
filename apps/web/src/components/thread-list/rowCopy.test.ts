// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
import { rowCopy, rowSnippet } from './rowCopy'

it('decodes named, decimal and hex references exactly once and preserves literal angle brackets in subjects', () => {
  expect(
    rowCopy(
      'Don&#39;t &amp; &quot;&#x1F600;&quot;&nbsp;&lt;x&gt; &amp;lt; <b>',
      undefined,
      false,
    ).text,
  ).toBe('Don\'t & "😀"\u00a0<x> &lt; <b>')
})

it('fits printable numeric references without creating a DOM decoder', () => {
  const create = vi.spyOn(document, 'createElement')
  try {
    const raw = 'Today&#39;s picks &#8212; Arriv&#xE9;es &#X1F600;'
    expect(rowCopy(raw, undefined, true).text).toBe("Today's picks — Arrivées 😀")
    expect(create).not.toHaveBeenCalled()
  } finally {
    create.mockRestore()
  }
})

it('matches textarea decoding for common references and mixed HTML input', () => {
  for (const raw of [
    "Shop &amp; save &#39;today&#39; &quot;A&nbsp;B&quot; &apos; &gt; &lt;x&gt; &amp;lt;",
    'Picks &#8212; Arriv&#xE9;es &#X1f600; &#00065; &amp;#8212;',
    '&#0; &#x80; &#55296; &#xDFFF; &#x110000; &#99999999999999999999999999;',
    '&#13;&#10; &#xD;\n &#13; &#x20; &#127; &#xa0; &#x10ffff;',
    'AT&T &amp; &copy &notin; &#x80; &#128512; &unknown; &AMP;',
    'Line 1\r\n&amp;\0 <literal>',
  ]) {
    const decoder = document.createElement('textarea')
    decoder.innerHTML = raw.replace(/</g, '&lt;')
    expect(rowCopy(raw, undefined, false).text).toBe(decoder.value)
  }
})

it('strips markup without activating content or joining words across blocks', () => {
  expect(
    rowCopy(
      'Hi <b>Sam</b><br>A &amp; B<script>hidden()</script><img src="x">',
      undefined,
      true,
    ).text.trim(),
  ).toBe('Hi Sam  A & B')
})

it('reads plain lines separated by bare HTML breaks without building a fragment', () => {
  const create = vi.spyOn(document, 'createElement')
  try {
    const raw = '<BR/>one<br \t/>two<br\n>three<br>'
    expect(rowCopy(raw, undefined, true).text).toBe('  one  two  three  ')
    expect(rowCopy(raw, undefined, false).text).toBe(raw)
    expect(create).not.toHaveBeenCalled()
  } finally {
    create.mockRestore()
  }
})

it('decodes references beside bare breaks once without parsing a fragment', () => {
  const create = vi.spyOn(document, 'createElement')
  try {
    const raw = 'Shop &amp; save<BR />&lt;b&gt; &#x1f600; &amp;lt;'
    expect(rowCopy(raw, undefined, true).text).toBe('Shop & save  <b> 😀 &lt;')
    expect(create).not.toHaveBeenCalled()
  } finally {
    create.mockRestore()
  }
})

it('keeps literal ampersands beside encoded text without invoking the HTML parser', () => {
  const create = vi.spyOn(document, 'createElement')
  try {
    const raw = 'Fish & chips; &&amp; &é &! &lt; &amp;lt; &'
    const expected = 'Fish & chips; && &é &! < &lt; &'
    expect(rowCopy(raw, undefined, false).text).toBe(expected)
    expect(rowCopy(raw + '<br>More', undefined, true).text).toBe(expected + '  More')
    expect(create).not.toHaveBeenCalled()
    expect(rowCopy('Fish & chips; &copy &amp;', undefined, false).text).toBe('Fish & chips; © &')
    expect(rowCopy('Fish & chips<br>&#65', undefined, true).text).toBe('Fish & chips  A')
  } finally {
    create.mockRestore()
  }
})

it('shares complete named references across previews while preserving partial and unknown names', () => {
  const create = vi.spyOn(document, 'createElement')
  try {
    const preview = 'A<br>&rsquo;&NotEqualTilde;&semi;&amp;rsquo;'
    expect(rowCopy(preview, undefined, true).text).toBe('A  ’≂̸;&rsquo;')
    create.mockClear()
    expect(rowCopy(preview + 'B', undefined, true).text).toBe('A  ’≂̸;&rsquo;B')
    expect(rowCopy('<b>&rsquo;', undefined, false).text).toBe('<b>’')
    expect(create).not.toHaveBeenCalled()
    expect(rowCopy('A<br>&notit;&unknown;', undefined, true).text).toBe('A  ¬it;&unknown;')
  } finally {
    create.mockRestore()
  }
})

it('keeps HTML parser semantics for breaks mixed with other HTML tokens', () => {
  for (const [raw, expected] of [
    ['A<br/>B&amp;C', 'A  B&C'],
    ['A<br>&#13;&#x80;&copy &amp', 'A  \r€© &'],
    ['A<br>&amp;<!--hidden--><b>B</b>', 'A  &B'],
    ['A\r\nB<br>C\0D', 'A\nB  CD'],
    ['A<!-- <br> -->B<br class="hidden">C', 'AB  C'],
    ['A<script>"<br>"</script>B<br>C', 'AB  C'],
    ['A<br\u00a0>B<br>C', 'AB  C'],
  ] as const) {
    expect(rowCopy(raw, undefined, true).text).toBe(expected)
  }
})

it('keeps nested block boundaries, inline copy and inert template semantics', () => {
  const html = 'A<div><p>B<i>C</i></p><br></div><table><tr><td>D</td>' +
    '<td>E</td></tr></table><script>omit</script><style>omit</style>' +
    '<template><div>hidden</div></template><!-- hidden --><span>F&amp;G</span>'
  expect(rowCopy(html, undefined, true).text).toBe('A  BC      D  E  F&G')
})

it('retains match spans around decoded text and falls back to text matching for a split reference', () => {
  const indexed = [
    { text: 'A&amp;B ', matched: false },
    { text: 'win&#110;er', matched: true },
  ]
  expect(rowCopy('', indexed, true).runs).toEqual([
    { text: 'A&B ', matched: false },
    { text: 'winner', matched: true },
  ])
  expect(
    rowCopy(
      '',
      [
        { text: 'Don&#', matched: false },
        { text: '39;t', matched: true },
      ],
      true,
    ),
  ).toEqual({ text: "Don't" })
})

it('fits visible preheader copy, including text after padding', () => {
  const pad = '&zwnj;&nbsp;'.repeat(100)
  const raw = 'Offer' + pad + 'ends soon'
  expect(rowCopy(raw, undefined, true).text).toBe('Offer ends soon')
  expect(rowCopy(pad, undefined, true).text.trim()).toBe('')
  expect(rowCopy('می‌روم 👩‍💻 co\u00adoperate', undefined, true).text)
    .toBe('می‌روم 👩‍💻 co\u00adoperate')
  expect(rowCopy(raw, undefined, false).text).toContain('\u200c')
})

it('keeps indexed hits after preheader padding and handles padding split across hits', () => {
  const hit = { text: 'sale', matched: true }
  expect(rowCopy('', [
    { text: 'Today\u200b \u200b ', matched: false }, hit,
  ], true).runs).toEqual([{ text: 'Today ', matched: false }, hit])
  expect(rowCopy('', [
    { text: 'Today\u200b ', matched: false },
    { text: '\u200bsale', matched: true },
  ], true)).toEqual({ text: 'Today sale' })
})

it('reuses cleaned summary text on revisit and keeps search hits and edits current', () => {
  const summary = { snippet: 'First <b>offer</b>' }
  const create = vi.spyOn(document, 'createElement')
  try {
    expect(rowSnippet(summary).text).toBe('First offer')
    expect(rowSnippet(summary).text).toBe('First offer')
    expect(create).toHaveBeenCalledTimes(1)
    const runs = [{ text: 'Matched', matched: true }]
    expect(rowSnippet(summary, runs)).toEqual({ text: 'Matched', runs })
    expect(rowSnippet(summary, [])).toEqual({ text: '', runs: [] })
    summary.snippet = 'Updated &amp; decoded'
    expect(rowSnippet(summary).text).toBe('Updated & decoded')
    expect(rowSnippet({ snippet: 'Latest' }).text).toBe('Latest')
    expect(rowSnippet(undefined).text).toBe('')
  } finally {
    create.mockRestore()
  }
})
