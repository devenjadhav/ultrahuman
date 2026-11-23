import type { IconProps } from './types'

export function IconAgentsCustomCheckmark({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M12.093 3.957a1 1 0 0 0 .707.293h1.955a1 1 0 0 1 1 1v1.955a1 1 0 0 0 .293.707l1.382 1.382a1 1 0 0 1 0 1.414l-1.382 1.382a1 1 0 0 0-.293.707v1.953a1 1 0 0 1-1 1h-1.953a1 1 0 0 0-.707.293l-1.383 1.383a1 1 0 0 1-1.414 0l-1.383-1.383a1 1 0 0 0-.707-.293H5.255a1 1 0 0 1-1-1v-1.953a1 1 0 0 0-.293-.707L2.58 10.708a1 1 0 0 1 0-1.414l1.382-1.382a1 1 0 0 0 .293-.707V5.25a1 1 0 0 1 1-1H7.21a1 1 0 0 0 .707-.293l1.381-1.38a1 1 0 0 1 1.414 0z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m8.499 11.94-2.47-2.47-1.06 1.06 2.97 2.97h1.12l5.97-5.97-1.06-1.06z"} />
    </svg>
  )
}
