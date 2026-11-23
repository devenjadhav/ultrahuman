import type { IconProps } from './types'

export function IconAgentsCustomStamp({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M10 1.967c2.636 0 4.553 2.462 3.865 4.964l-.88 3.202a.74.74 0 0 0 .724.93h2.541c1.243 0 2.25.99 2.25 2.212v2.95h-17v-2.95c0-1.222 1.007-2.213 2.25-2.213h2.541a.74.74 0 0 0 .724-.93l-.88-3.2C5.447 4.428 7.364 1.966 10 1.966"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M17 16.225c0 .814-.672 1.475-1.5 1.475h-11c-.828 0-1.5-.66-1.5-1.475zM9.998 1.967c2.636 0 4.553 2.462 3.865 4.964l-.88 3.202a.74.74 0 0 0 .724.93H6.289a.74.74 0 0 0 .724-.93l-.88-3.202c-.688-2.502 1.23-4.964 3.865-4.964"} />
    </svg>
  )
}
