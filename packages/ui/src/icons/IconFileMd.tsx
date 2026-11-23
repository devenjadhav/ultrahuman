import type { IconProps } from './types'

export function IconFileMd({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M6.886 16.628 8.127 12.2h2.035v6.3h-1.35v-4.284L7.615 18.5H6.157l-1.188-4.284V18.5H3.61v-6.3h2.035z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M14.006 12.2q.954 0 1.558.414.612.405.89 1.09.29.675.289 1.53 0 .872-.297 1.61a2.65 2.65 0 0 1-.946 1.197q-.639.459-1.628.459h-2.124v-6.3zm-.783 4.914h.649q.477 0 .783-.225.315-.225.459-.639t.143-.999q0-.558-.126-.918a1.06 1.06 0 0 0-.405-.558q-.27-.19-.72-.19h-.783z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M14.267 1a2.75 2.75 0 0 1 2.75 2.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5h-1.5V3.75A2.75 2.75 0 0 1 5.767 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.521 9.5h-7V8h7zM13.521 6.5h-7V5h7z"} />
    </svg>
  )
}
