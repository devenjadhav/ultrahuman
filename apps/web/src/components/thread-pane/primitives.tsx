import type { ReactNode } from 'react'
import { Dialog, Tooltip, Key, Overlay, useModalFocus } from '@ultrahuman/ui'
import { Icon, type IconName } from './ThreadGlyph'

export function Tool({
  label,
  keys,
  icon,
  onClick,
  pressed,
}: {
  label: string
  keys?: string
  icon: IconName
  onClick(): void
  pressed?: boolean
}) {
  return (
    <Tooltip
      content={
        <>
          {label} {keys && <Key>{keys}</Key>}
        </>
      }
    >
      <button
        type="button"
        className="ThreadActions-button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={(e) => {
          e.stopPropagation()
          onClick()
        }}
      >
        <Icon name={icon} />
      </button>
    </Tooltip>
  )
}
export function Modal({
  title,
  children,
  close,
  className = '',
}: {
  title: string
  children: ReactNode
  close(): void
  className?: string
}) {
  if (className === 'AttachmentPreview') {
    return (
      <AttachmentLightbox title={title} close={close}>
        {children}
      </AttachmentLightbox>
    )
  }
  return (
    <Dialog title={title} onClose={close}>
      <div className="ThreadPane-dialog-content">{children}</div>
    </Dialog>
  )
}
function AttachmentLightbox({
  title,
  close,
  children,
}: {
  title: string
  close(): void
  children: ReactNode
}) {
  const panel = useModalFocus(true, close)
  return (
    <Overlay onClose={close} darker>
      <div
        ref={panel}
        tabIndex={-1}
        className="AttachmentPreview"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {children}
      </div>
    </Overlay>
  )
}
