import type { IconProps } from './types'

export function IconCheck({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m19.03 5.03-11 11H6.97l-5.5-5.5 1.06-1.06 4.97 4.97L17.97 3.97z"} />
    </svg>
  )
}
