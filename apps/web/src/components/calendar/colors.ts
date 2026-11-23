export const hues = [
  'red',
  'pink',
  'blush',
  'orange',
  'cinnamon',
  'sienna',
  'ochre',
  'yellow',
  'olive',
  'lime',
  'field',
  'moss',
  'forest',
  'green',
  'storm',
  'blue',
  'navy',
  'cobalt',
  'violet',
  'orchid',
  'magenta',
  'steel',
  'slate',
  'pewter',
  'charcoal',
]
const swatches =
  'e39494 ec9bb8 c27077 e09f81 cc8866 d89c5a d0a247 e4c450 ccb666 bad273 a3c86a 85bd75 7ab881 8ad6ac 395c60 73b6db 6f8cc3 8da2d8 8f70c2 b875bd d5a1d7 909ea2 8f96a3 9b9997 60686c'.split(
    ' ',
  )
export function nearestColor(hex?: string) {
  if (!hex || !/^#[a-f0-9]{6}$/i.test(hex)) return 'blue'
  const distance = (s: string) =>
    [0, 2, 4].reduce(
      (sum, i) =>
        sum +
        (parseInt(s.slice(i, i + 2), 16) -
          parseInt(hex.slice(i + 1, i + 3), 16)) **
          2,
      0,
    )
  return hues[
    swatches.indexOf(
      swatches.reduce((a, b) => (distance(a) < distance(b) ? a : b)),
    )
  ]!
}
export const eventColors = [
  '',
  'cobalt',
  'green',
  'magenta',
  'red',
  'yellow',
  'orange',
  'blue',
  'pewter',
  'navy',
  'lime',
  'pink',
]

export function calendarSwatch(hue: string) {
  const color = '--origin-calendar-color-' + hue
  return `var(${color}-swatch, var(${color}-token))`
}
