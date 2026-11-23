import type { IconProps } from './types'

export function IconChartArea({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"m2.5 10.026 4.309-3.132h.882l5.059 3.678 5.059-3.678L19 7.5V17H3.75A2.75 2.75 0 0 1 1 14.25V3h1.5zm0 1.856v2.368c0 .69.56 1.25 1.25 1.25H17.5V8.973l-4.309 3.133h-.882L7.25 8.426z"} />
    </svg>
  )
}
