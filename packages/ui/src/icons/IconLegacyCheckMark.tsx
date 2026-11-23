import type { IconProps } from './types'

export function IconLegacyCheckMark({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 13 10"} fill={"none"} width={size ?? "13"} height={size ?? "10"} {...props} aria-hidden="true" focusable="false">
      <path d={"M0.5 4.728L4.358 8.587L11.945 1"} stroke={"currentColor"} />
    </svg>
  )
}
