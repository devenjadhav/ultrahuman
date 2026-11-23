import type { IconProps } from './types'

export function IconAgentsWritingGuidelines({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--color-icon-agent-default)"} d={"M11.006 8.849H8.992L10 6.42z"} />
      <path fill={"var(--color-icon-agent-default)"} fillRule={"evenodd"} d={"M16 15h-.593a.75.75 0 0 0-.077 1.496l.077.004H16V18H5.75A1.75 1.75 0 0 1 4 16.25V3.75C4 2.784 4.784 2 5.75 2H16zm-9.75 0a.75.75 0 0 0 0 1.5h7.038a2.2 2.2 0 0 1-.13-.75c0-.263.047-.515.13-.75zm.248-3.543H7.91l.541-1.304h3.096l.54 1.304h1.411l-2.884-6.955H9.383z"} clipRule={"evenodd"} />
    </svg>
  )
}
