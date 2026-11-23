import type { IconProps } from './types'

export function IconAgentsCustomLightbulb({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 .5a7 7 0 0 1 7 7c0 1.954-.859 3.427-1.606 4.679C14.618 13.478 14 14.495 14 15.75v1a2.75 2.75 0 0 1-2.75 2.75h-2.5A2.75 2.75 0 0 1 6 16.75v-1c0-1.255-.618-2.272-1.394-3.571C3.86 10.927 3 9.454 3 7.5a7 7 0 0 1 7-7"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M14.081 15c-.076.5-.076 1.5-.076 1.5H14v.25a2.75 2.75 0 0 1-2.75 2.75h-2.5A2.75 2.75 0 0 1 6 16.75v-.562c-.006-.337-.021-.866-.07-1.188zM10.254 2.5a4.75 4.75 0 0 1 4.75 4.75v.25h-1.5v-.25A3.25 3.25 0 0 0 10.254 4h-.25V2.5z"} />
    </svg>
  )
}
