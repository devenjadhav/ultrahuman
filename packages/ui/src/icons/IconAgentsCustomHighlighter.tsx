import type { IconProps } from './types'

export function IconAgentsCustomHighlighter({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M8.02 2.353a2.75 2.75 0 0 1 3.752-1.008l2.032 1.17a2.75 2.75 0 0 1 1.01 3.761l-4.244 7.327a2.75 2.75 0 0 1-.943.966L6.5 16.5l-1.162 2H3.002a1 1 0 0 1-.862-1.508l1.364-2.31-.002-3.77c0-.424.097-.841.283-1.22l.086-.158z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m6.499 16.5-.291.5h11.794v1.5H3.387h.005-.39a1 1 0 0 1-.862-1.509l1.364-2.31zM10.707 13.361l-.14.242a2.75 2.75 0 0 1-.86.913L3.5 10.942v-.03c0-.424.097-.841.283-1.22l.086-.158.047-.083z"} />
    </svg>
  )
}
