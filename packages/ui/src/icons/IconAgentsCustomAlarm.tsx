import type { IconProps } from './types'

export function IconAgentsCustomAlarm({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M7.5 4.735a3 3 0 1 1-6 0 3 3 0 0 1 6 0M18.5 4.735a3 3 0 1 1-6 0 3 3 0 0 1 6 0M6.03 15.265l-3 3-1.06-1.06 3-3zM18.03 17.205l-1.06 1.06-3-3 1.06-1.06z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17 9.735c0 1.037 0 1.858-.05 2.52-.051.669-.159 1.238-.406 1.761a4.75 4.75 0 0 1-2.263 2.263c-.523.247-1.092.355-1.761.406-.662.05-1.482.05-2.52.05s-1.858 0-2.52-.05c-.669-.051-1.238-.159-1.761-.406a4.75 4.75 0 0 1-2.263-2.263c-.248-.523-.355-1.092-.406-1.762C3 11.593 3 10.772 3 9.734c0-1.037 0-1.857.05-2.519.051-.67.159-1.238.406-1.761A4.75 4.75 0 0 1 5.72 3.19c.523-.248 1.092-.355 1.761-.406.662-.051 1.482-.05 2.52-.05s1.858-.001 2.52.05c.669.051 1.238.158 1.761.406a4.75 4.75 0 0 1 2.263 2.263c.247.523.355 1.092.406 1.761.05.662.05 1.482.05 2.52"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.5 5.735v3.5H14v1.5H9v-5z"} />
    </svg>
  )
}
