// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { rowCopy } from './rowCopy'

it('decodes named, decimal and hex references exactly once and preserves literal angle brackets in subjects', () => {
  expect(
    rowCopy(
      'Don&#39;t &amp; &quot;&#x1F600;&quot;&nbsp;&lt;x&gt; &amp;lt; <b>',
      undefined,
      false,
    ).text,
  ).toBe('Don\'t & "😀"\u00a0<x> &lt; <b>')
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
