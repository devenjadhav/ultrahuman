import type { IconProps } from './types'

export function IconAgentsCustomWand({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 21"} stroke={"transparent"} width={size ?? 20} height={size ?? 21} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m7.075.768 1.448-.39.907 3.382-1.45.388zM12.602 4.178l1.75-3.031 1.298.75-1.75 3.03zM1.656 5.648l.75-1.298L5.438 6.1l-.75 1.298zM2.477 18.286l6.125-10.61a2.25 2.25 0 0 1 3.897 2.25l-6.125 10.61zM15.857 7.47l3.381-.905.389 1.449-3.38.905zM15.082 13.398l.75-1.298 3.031 1.75-.75 1.298z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m2.477 18.285 5.25-9.094 3.898 2.25-5.25 9.094z"} />
    </svg>
  )
}
