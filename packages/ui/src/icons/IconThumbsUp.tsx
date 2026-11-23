import type { IconProps } from './types'

export function IconThumbsUp({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M9.75 1.5a2.75 2.75 0 0 1 2.75 2.75V6.5h4.249a2.75 2.75 0 0 1 2.66 3.45l-1.448 5.5a2.75 2.75 0 0 1-2.66 2.05H2v-11h4.165l1.25-5zM3.5 16H6V8H3.5zm4-8.658V16h7.802a1.25 1.25 0 0 0 1.209-.932l1.447-5.5A1.25 1.25 0 0 0 16.749 8H11V4.25C11 3.56 10.44 3 9.75 3H8.585z"} />
    </svg>
  )
}
