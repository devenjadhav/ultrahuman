import type { IconProps } from './types'

export function IconCard({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M6.75 5.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5"} />
      <path fill={"currentColor"} d={"M15.25 2.5A2.75 2.75 0 0 1 18 5.25v9.5a2.75 2.75 0 0 1-2.75 2.75H4.75A2.75 2.75 0 0 1 2 14.75v-9.5A2.75 2.75 0 0 1 4.75 2.5zM3.5 14.75c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25V12.5h-13zM4.75 4c-.69 0-1.25.56-1.25 1.25V11h2.266l5.64-3.99a2.75 2.75 0 0 1 3.188-.001L16.5 8.364V5.25c0-.69-.56-1.25-1.25-1.25zm8.975 4.231a1.25 1.25 0 0 0-1.45 0l-.002.001L8.363 11H16.5v-.795z"} />
    </svg>
  )
}
