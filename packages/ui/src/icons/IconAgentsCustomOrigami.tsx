import type { IconProps } from './types'

export function IconAgentsCustomOrigami({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.5 13.06 10.56 18H2.25l-.377-1.398 4.577-2.665L8.816 8.69l.057-.125L15.5 1.94z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m9.936 7.5 5.565 5.558L10.564 18l-.53-.524-8.81-8.692L1.75 7.5zM19.28 5.719 18.75 7H15.5V1.94z"} />
    </svg>
  )
}
