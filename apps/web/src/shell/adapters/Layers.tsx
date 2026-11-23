import { createPortal } from 'react-dom'
import type { ReactNode } from 'react'
// The kit uses this same target factory internally. Request a public export.
import { layerTarget } from '../../../../../packages/ui/src/portal'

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
