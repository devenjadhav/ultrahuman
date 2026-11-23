import type { IconProps } from './types'

export function IconAgentsCustomPencil({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10.342 1.625a2.25 2.25 0 0 1 3.074-.823l1.732 1a2.25 2.25 0 0 1 .824 3.073l-3.541 6.133a2.25 2.25 0 0 1-.824.823l-2.482 1.434c-1.166.673-2.625-.169-2.625-1.516V8.883c0-.395.104-.783.302-1.125z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M6.518 12a1.755 1.755 0 0 0 1.676 1.5H4.25a.75.75 0 0 0 0 1.5h10.375a2.375 2.375 0 1 1 0 4.75H9.5v-1.5h5.125a.875.875 0 0 0 0-1.75H4.25a2.25 2.25 0 0 1 0-4.5zM15.47 5.744l-.75 1.299-5.63-3.25.75-1.299z"} />
    </svg>
  )
}
