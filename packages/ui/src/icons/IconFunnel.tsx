import type { IconProps } from './types'

export function IconFunnel({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M11.5 9.5h-3V8h3zM13.5 7h-7V5.5h7z"} />
      <path fill={"currentColor"} d={"M19.813 3.746 12.5 12.033v4.217a2.25 2.25 0 0 1-2.25 2.25h-.5a2.25 2.25 0 0 1-2.25-2.25v-4.217L.188 3.746.75 2.5h18.5zM9 11.466v4.784c0 .414.336.75.75.75h.5a.75.75 0 0 0 .75-.75v-4.783L17.588 4H2.412z"} />
    </svg>
  )
}
