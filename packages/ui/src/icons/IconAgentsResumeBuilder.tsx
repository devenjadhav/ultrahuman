import { useId } from 'react'
import type { IconProps } from './types'

export function IconAgentsResumeBuilder({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <g fill={"var(--color-icon-agent-default)"} fillRule={"evenodd"} clipPath={"url(#" + id + "-ildera)"} clipRule={"evenodd"}>
        <path d={"M6.933 5.5A6.25 6.25 0 0 0 13 13.25v3A1.75 1.75 0 0 1 11.25 18h-7.5A1.75 1.75 0 0 1 2 16.25v-9c0-.966.784-1.75 1.75-1.75zM4.375 15a.625.625 0 1 0 0 1.25h6.25a.625.625 0 1 0 0-1.25zm0-3a.625.625 0 1 0 0 1.25h1.75a.625.625 0 1 0 0-1.25z"} />
        <path d={"M13 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10m-.25 5.75a2.25 2.25 0 0 0-2.24 2.053 3.74 3.74 0 0 0 2.49.947c.956 0 1.827-.359 2.49-.947a2.25 2.25 0 0 0-2.24-2.053zm.25-4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"} />
      </g>
      <defs>
        <clipPath id={"" + id + "-ildera"}>
          <path fill={"currentColor"} d={"M2 2h16v16H2z"} />
        </clipPath>
      </defs>
    </svg>
  )
}
