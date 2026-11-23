import type { IconProps } from './types'

export function IconAgentsCustomInkwell({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M13.842 11.418h-.657v.351c0 .411.235.787.607.974l2.719 1.363.409.204v4.252H2.852V14.31l.409-.204 2.718-1.363c.373-.187.608-.563.608-.974v-.351h-.658V9.956h7.913z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m17.15 1.722-.735-.737c-1.917-.038-3.386.438-4.486 1.263-1.091.82-1.753 1.934-2.154 3.065-.588 1.657-.65 3.473-.642 4.643h1.503c-.002-.34-.02-1.073 0-1.48 0 0 1.319.002 1.866-.124.44-.102 1.076-.224 1.576-.595v-2.84h2.433c.528-1.041.639-2.207.639-3.195"} />
    </svg>
  )
}
