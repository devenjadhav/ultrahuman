import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
import { layerTarget } from '@ultrahuman/ui'

const targets = {
  modal: 'modal',
  popover: 'tethered',
  toast: 'modal',
  tooltip: 'tooltip',
} as const
export function Layer({
  target,
  children,
}: {
  target: keyof typeof targets
  children: ReactNode
}) {
  return createPortal(children, layerTarget(targets[target]))
}
