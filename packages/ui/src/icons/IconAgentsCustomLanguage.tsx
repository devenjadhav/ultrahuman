import type { IconProps } from './types'

export function IconAgentsCustomLanguage({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M11 5v1.5H1V5z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M4 5.75A6.25 6.25 0 0 0 10.25 12h2v1.5h-2A7.75 7.75 0 0 1 2.5 5.75zM7.357 3.309l-1.213.882-2-2.75L5.356.56z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M8 5.75A6.25 6.25 0 0 1 1.75 12H1v1.5h.75A7.75 7.75 0 0 0 9.5 5.75z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M19.111 16.5h-1.605l-1.15-3h-4.712l-1.15 3H8.89L13.293 5h1.414zM12.218 12h3.564L14 7.347z"} clipRule={"evenodd"} />
    </svg>
  )
}
