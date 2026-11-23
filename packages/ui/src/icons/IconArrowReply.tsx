import type { IconProps } from './types'

export function IconArrowReply({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M7.453 3.28 2.867 7.866A1 1 0 0 0 2.752 8h7.298c1.483 0 2.656-.001 3.587.1.945.102 1.73.317 2.405.807.403.293.758.648 1.051 1.051.491.676.706 1.466.808 2.418.1.939.1 2.124.1 3.624h-1.5c0-1.533-.001-2.623-.091-3.464-.09-.827-.258-1.32-.53-1.696a3.3 3.3 0 0 0-.72-.719c-.376-.273-.867-.442-1.684-.53-.832-.09-1.91-.091-3.426-.091H2.752q.052.07.115.134l4.586 4.586-1.061 1.06-4.586-4.586a2.75 2.75 0 0 1 0-3.888L6.392 2.22z"} />
    </svg>
  )
}
