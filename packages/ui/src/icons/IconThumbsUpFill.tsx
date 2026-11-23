import type { IconProps } from './types'

export function IconThumbsUpFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M4.75 6.5v11H2v-11zM7.403 1.5H9.75c.792 0 1.41.34 1.792.925.35.535.458 1.204.458 1.825V6.5h4.749a2.75 2.75 0 0 1 2.66 3.45l-1.448 5.5a2.75 2.75 0 0 1-2.66 2.05H6.25v-11h-.002z"} />
    </svg>
  )
}
