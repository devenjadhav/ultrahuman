import type { IconProps } from './types'

export function IconAgentsCustomBroom({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"M10.749 7.75h2.958a2.75 2.75 0 0 1 2.66 2.05l2.108 8.01-.726.94h-15.5l-.726-.94L3.631 9.8a2.75 2.75 0 0 1 2.66-2.05h2.958v-6.5h1.5z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M8.25 18.75h-1.5V14.5h1.5zm5 0h-1.5V14.5h1.5zm-2.501-11h2.958a2.75 2.75 0 0 1 2.66 2.05l.382 1.45h-13.5l.382-1.45a2.75 2.75 0 0 1 2.66-2.05h2.958v-6.5h1.5z"} />
    </svg>
  )
}
