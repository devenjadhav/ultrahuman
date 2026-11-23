import type { IconProps } from './types'

export function IconArrowLeft({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m10.875 4.731-7.25 4.186q-.232.136-.378.333H18.5v1.5H3.248q.146.197.377.332l7.25 4.187-.75 1.298-7.25-4.185c-1.833-1.059-1.833-3.705 0-4.764l7.25-4.185z"} />
    </svg>
  )
}
