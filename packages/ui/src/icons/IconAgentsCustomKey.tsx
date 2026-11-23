import type { IconProps } from './types'

export function IconAgentsCustomKey({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M4.935 4.001a7 7 0 1 1 5.223 10.451L8.295 17.68l-.3.08-5.464 1.465-.844-1.1 3.709-6.424a7 7 0 0 1-.461-7.7"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M12.25 4.25a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M12.25 3.75a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5"} />
    </svg>
  )
}
