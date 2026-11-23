import type { IconProps } from './types'

export function IconAgentsCustomTelescope({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M18.65 7.923a.75.75 0 0 1-.338 1.056l-13.36 6.129a2.25 2.25 0 0 1-2.887-.92L1.43 13.09a2.25 2.25 0 0 1 .647-2.96l11.991-8.51a.75.75 0 0 1 1.085.238z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M8 11.5A1.5 1.5 0 0 1 9.5 10h1a1.5 1.5 0 0 1 1.5 1.5v1a1.5 1.5 0 0 1-1.5 1.5h-1A1.5 1.5 0 0 1 8 12.5z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M10.5 9.249a2.25 2.25 0 0 1 2.25 2.25v1c0 .707-.326 1.337-.836 1.749l2.338 4.049-1.299.75-2.481-4.298H9.5q-.11 0-.216-.012l-2.487 4.31-1.299-.75L7.92 14.1a2.24 2.24 0 0 1-.67-1.601v-1a2.25 2.25 0 0 1 2.25-2.25zm-1 1.5a.75.75 0 0 0-.75.75v1c0 .414.336.75.75.75h1a.75.75 0 0 0 .75-.75v-1a.75.75 0 0 0-.75-.75z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M18.9 8.352a.75.75 0 0 1-.275 1.025l-2.598 1.5a.75.75 0 0 1-1.025-.275l-4-6.928a.75.75 0 0 1 .275-1.025l2.598-1.5a.75.75 0 0 1 1.025.275z"} />
    </svg>
  )
}
