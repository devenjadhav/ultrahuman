import { useEffect, useRef, type ReactNode } from 'react'
import { Icon, type IconName } from './icons'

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
      <span className="ThreadPane-tooltip" aria-hidden="true">
        {label}
        {keys && <kbd>{keys}</kbd>}
      </span>
    </button>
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
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={'ThreadPane-dialog ' + className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      {children}
    </dialog>
  )
}
