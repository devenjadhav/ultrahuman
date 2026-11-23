import type { IconProps } from './types'

export function IconAgentsCustomOwl({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.75 14.25A4.75 4.75 0 0 1 14 19H6a4.75 4.75 0 0 1-4.75-4.75V0h1.5c0 .191.116.543.49 1.015.36.453.897.94 1.58 1.39C6.185 3.307 8.044 4 10 4s3.814-.693 5.18-1.595c.683-.45 1.22-.937 1.58-1.39.374-.472.49-.824.49-1.015h1.5z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M6 8.5A1.25 1.25 0 1 1 6 11a1.25 1.25 0 0 1 0-2.5M14 8.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M14 5a4.75 4.75 0 1 1-2.046 9.037L10 15.992l-1.955-1.955A4.75 4.75 0 1 1 10 7.19 4.75 4.75 0 0 1 14 5M6 6.5A3.25 3.25 0 1 0 6 13a3.25 3.25 0 0 0 0-6.5m8 0a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5"} clipRule={"evenodd"} />
    </svg>
  )
}
