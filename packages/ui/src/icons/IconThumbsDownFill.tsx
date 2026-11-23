import type { IconProps } from './types'

export function IconThumbsDownFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M4.75 14V3H2v11zM7.403 19H9.75c.792 0 1.41-.34 1.792-.925.35-.535.458-1.204.458-1.825V14h4.749a2.75 2.75 0 0 0 2.66-3.45l-1.448-5.5A2.75 2.75 0 0 0 15.3 3H6.25v11h-.002z"} />
    </svg>
  )
}
