import type { IconProps } from './types'

export function IconStar({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.875 1.697c.452-.93 1.8-.93 2.25 0l.042.097 1.898 4.84 5.25.29c1.129.063 1.623 1.486.72 2.215l-4.069 3.278 1.342 5.013c.3 1.125-.946 1.97-1.887 1.372l-4.42-2.818-4.421 2.818c-.941.599-2.188-.247-1.887-1.372l1.34-5.013L.967 9.14c-.904-.729-.41-2.153.719-2.215l5.25-.29 1.898-4.84zM7.98 8.08l-5.559.306 3.935 3.169.38.306-1.428 5.334L10 14.205l4.692 2.99-1.427-5.334 4.314-3.475-5.558-.306L10 2.927z"} />
    </svg>
  )
}
