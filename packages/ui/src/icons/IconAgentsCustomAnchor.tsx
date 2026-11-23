import type { IconProps } from './types'

export function IconAgentsCustomAnchor({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"M10 .983c1.657 0 3 1.321 3 2.95 0 1.375-.957 2.526-2.25 2.853v11.406h-1.5V6.786C7.957 6.46 7 5.308 7 3.933c0-1.629 1.343-2.95 3-2.95m0 1.475c-.828 0-1.5.66-1.5 1.475s.672 1.475 1.5 1.475 1.5-.66 1.5-1.475c0-.814-.672-1.475-1.5-1.475"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M6.121 12.3H4.526c.268 2.754 2.618 4.904 5.474 4.904s5.206-2.15 5.474-4.905h-1.595v-1.475H17v.95c0 3.811-3.132 6.906-7 6.906s-7-3.095-7-6.906v-.95h3.121zM12.5 9.342h-5V7.867h5z"} />
    </svg>
  )
}
