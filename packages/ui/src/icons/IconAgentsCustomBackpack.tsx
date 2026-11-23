import type { IconProps } from './types'

export function IconAgentsCustomBackpack({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.75 3.75a1.75 1.75 0 1 0-3.5 0V4h-1.5v-.25a3.25 3.25 0 0 1 6.5 0V4h-1.5z"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M17 15.55c0 .547.001 1.004-.03 1.375-.03.38-.098.736-.27 1.073a2.75 2.75 0 0 1-1.202 1.202c-.337.172-.693.24-1.073.27-.371.031-.828.03-1.375.03h-6.1c-.547 0-1.004.001-1.375-.03-.38-.03-.736-.098-1.073-.27A2.75 2.75 0 0 1 3.3 17.998c-.172-.337-.24-.693-.27-1.073-.031-.371-.03-.828-.03-1.375V10.5c0-1.572-.009-2.53.243-3.33a5.25 5.25 0 0 1 3.428-3.427C7.469 3.491 8.428 3.5 10 3.5s2.53-.009 3.33.243a5.25 5.25 0 0 1 3.427 3.428c.252.798.243 1.757.243 3.329z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M13.5 8.5V10h-7V8.5zM15.5 16.75c0 .69-.56 1.25-1.25 1.25h-8.5c-.69 0-1.25-.56-1.25-1.25V14h11z"} />
    </svg>
  )
}
