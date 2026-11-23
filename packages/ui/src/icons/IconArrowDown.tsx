import type { IconProps } from './types'

export function IconArrowDown({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10.75 16.751a1.3 1.3 0 0 0 .332-.376l4.187-7.25 1.298.75-4.185 7.25c-1.059 1.833-3.705 1.833-4.764 0l-4.185-7.25 1.298-.75 4.186 7.25q.136.231.333.377V1.5h1.5z"} />
    </svg>
  )
}
