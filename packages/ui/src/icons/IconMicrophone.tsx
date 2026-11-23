import type { IconProps } from './types'

export function IconMicrophone({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M4.25 8.5a5.75 5.75 0 0 0 11.5 0v-1h1.5v1a7.25 7.25 0 0 1-6.5 7.21v1.79h2.75V19h-7v-1.5h2.75v-1.79a7.25 7.25 0 0 1-6.5-7.21v-1h1.5z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M10 1a4.25 4.25 0 0 1 4.25 4.25V8.5a4.25 4.25 0 0 1-8.5 0V5.25A4.25 4.25 0 0 1 10 1m0 1.5a2.75 2.75 0 0 0-2.75 2.75V8.5a2.75 2.75 0 1 0 5.5 0V5.25A2.75 2.75 0 0 0 10 2.5"} clipRule={"evenodd"} />
    </svg>
  )
}
