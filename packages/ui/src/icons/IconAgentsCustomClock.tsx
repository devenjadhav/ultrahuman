import type { IconProps } from './types'

export function IconAgentsCustomClock({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 2c1.5 0 2.685-.001 3.624.1.952.102 1.742.316 2.418.807.403.293.758.648 1.05 1.051.492.676.706 1.466.808 2.418.101.939.1 2.124.1 3.624s.001 2.685-.1 3.624c-.102.952-.316 1.742-.807 2.418a4.8 4.8 0 0 1-1.051 1.05c-.676.492-1.466.706-2.418.808-.939.101-2.124.1-3.624.1s-2.685.001-3.624-.1c-.952-.102-1.742-.316-2.418-.807a4.8 4.8 0 0 1-1.05-1.051c-.492-.676-.706-1.466-.808-2.418C1.999 12.685 2 11.5 2 10s-.001-2.685.1-3.624c.102-.952.316-1.742.807-2.418a4.8 4.8 0 0 1 1.051-1.05c.676-.492 1.466-.706 2.418-.808C7.315 1.999 8.5 2 10 2"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.5 9.5h4V11H9V5.5h1.5z"} />
    </svg>
  )
}
