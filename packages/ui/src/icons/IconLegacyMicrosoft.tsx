import type { IconProps } from './types'

export function IconLegacyMicrosoft({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 14"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"#f25022"} d={"M6.65 0H0v6.65h6.65z"} />
      <path fill={"#7fba00"} d={"M14 0H7.35v6.65H14z"} />
      <path fill={"#00a4ef"} d={"M6.65 7.35H0V14h6.65z"} />
      <path fill={"#ffb900"} d={"M14 7.35H7.35V14H14z"} />
    </svg>
  )
}
