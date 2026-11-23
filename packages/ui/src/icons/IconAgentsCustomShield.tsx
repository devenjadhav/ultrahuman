import type { IconProps } from './types'

export function IconAgentsCustomShield({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 1.5c4.02 0 6.774 1.382 7.729 2.172l.271.225v8.553a2.75 2.75 0 0 1-1.189 2.264l-5.25 3.62a2.75 2.75 0 0 1-3.123 0l-5.25-3.62A2.75 2.75 0 0 1 2 12.45V3.898l.272-.226C3.226 2.882 5.979 1.5 10 1.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M14.78 7.53 9.31 13H8.188l-2.47-2.47L6.78 9.47l1.97 1.97 4.97-4.97z"} />
    </svg>
  )
}
