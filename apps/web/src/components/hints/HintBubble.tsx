import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { darkScope, layerTarget } from '@ultrahuman/ui'
import './hints.css'

export function HintBubble({
  children,
  className = '',
  leaving,
  closeLabel,
  onClose,
}: {
  children: ReactNode
  className?: string
  leaving?: boolean
  closeLabel: string
  onClose(): void
}) {
  return createPortal(
    <aside
      {...darkScope}
      role={leaving ? undefined : 'status'}
      aria-hidden={leaving || undefined}
      className={'Tooltip HintTooltip placement-bottom ' + className}
    >
      <div className="Tooltip-inner">
        {children}
        <button
          className="HintTooltip-close"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <span className="HintTooltip-close-icon" />
        </button>
      </div>
    </aside>,
    layerTarget('tooltip'),
  )
}
