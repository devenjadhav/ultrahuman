import type { IconProps } from './types'

export function IconShieldFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M10 1.5c4.02 0 6.774 1.382 7.729 2.172l.271.225v8.553a2.75 2.75 0 0 1-1.189 2.264l-5.25 3.62a2.75 2.75 0 0 1-3.123 0l-5.25-3.62A2.75 2.75 0 0 1 2 12.45V3.898l.272-.226C3.226 2.882 5.979 1.5 10 1.5"} />
    </svg>
  )
}
