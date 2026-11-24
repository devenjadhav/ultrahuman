import type { Label } from '@ultrahuman/core'
import './thread-label.css'

export function threadLabelClass(label: Label) {
  const palette = [
    'default',
    'seoul',
    'pink',
    'green',
    'purple',
    'lavender',
    'orange',
    'graypink',
  ]
  let hash = 0
  for (const ch of label.name.toLowerCase())
    hash = ((hash << 5) - hash + ch.charCodeAt(0)) | 0
  const fallback =
    label.id === 'SPAM'
      ? 'watermelon'
      : label.id === 'TRASH'
        ? 'default'
        : palette[Math.abs(hash) % palette.length]!
  // Matching classes select the theme-specific foreground paired with this swatch.
  const color = (label.color?.background || fallback)
    .replace(/^#/, '')
    .toLowerCase()
  return `ThreadLabel background-${color} text-${color}`
}

// Spec 04 §3.1 permits a custom provider background outside the spec 17
// palette. Preserve its chosen ink when the pair passes AA for 10px text.
function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
}

export function customLabelStyle(color: Label['color']) {
  const hex = /^#[0-9a-f]{6}$/i
  if (!color || !hex.test(color.background)) return undefined
  const background = luminance(color.background) + 0.05
  const foreground = hex.test(color.text) ? luminance(color.text) + 0.05 : 0
  const readable =
    foreground > 0 &&
    Math.max(background, foreground) / Math.min(background, foreground) >= 4.5
  const neutralInk = background / 0.05 > 1.05 / background ? '#000' : '#fff'
  return {
    '--reader-label-background': color.background,
    '--reader-label-foreground': readable ? color.text : neutralInk,
  }
}
