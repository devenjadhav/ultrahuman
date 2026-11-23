import type { IconProps } from './types'

export function IconAgentsCustomNote({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <rect width={"16"} height={"16"} x={"2"} y={"2"} fill={"var(--origin-color-icon-agent-secondary)"} rx={"4.75"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m15.722 7.04-2.291 3.968a2.25 2.25 0 0 1-.824.823l-2.482 1.434c-1.166.673-2.625-.17-2.625-1.516V8.883c0-.395.104-.783.302-1.125l2.29-3.968zM11.342 1.625a2.25 2.25 0 0 1 3.074-.823l1.732 1a2.25 2.25 0 0 1 .824 3.073l-.5.866-5.63-3.25z"} />
    </svg>
  )
}
