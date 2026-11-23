import type { IconProps } from './types'

export function IconArrowDownLine({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M19 18.5H1V17h18zM10.75 13.751c.13-.097.244-.222.333-.376l3.55-6.15 1.3.75-3.551 6.15c-1.059 1.833-3.704 1.833-4.763 0l-3.55-6.15 1.298-.75 3.551 6.15c.089.154.203.279.332.376V1h1.5z"} />
    </svg>
  )
}
