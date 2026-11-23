import type { IconProps } from './types'

export function IconShieldExclamation({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M10 11.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M10.75 10.5h-1.5V6h1.5z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M10 1.5c4.02 0 6.774 1.382 7.729 2.172l.271.225v8.553a2.75 2.75 0 0 1-1.189 2.264l-5.25 3.62a2.75 2.75 0 0 1-3.123 0l-5.25-3.62A2.75 2.75 0 0 1 2 12.45V3.898l.272-.226C3.226 2.882 5.979 1.5 10 1.5M10 3C6.686 3 4.416 4.025 3.5 4.63v7.82c0 .41.202.795.54 1.029l5.25 3.62a1.25 1.25 0 0 0 1.42 0l5.25-3.62a1.25 1.25 0 0 0 .54-1.029V4.63C15.584 4.026 13.314 3 10 3"} clipRule={"evenodd"} />
    </svg>
  )
}
