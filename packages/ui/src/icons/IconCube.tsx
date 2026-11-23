import type { IconProps } from './types'

export function IconCube({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.63 1.366a2.75 2.75 0 0 1 2.738 0h.001l5.751 3.262.005.003.155.096a2.75 2.75 0 0 1 1.22 2.286v5.975a2.75 2.75 0 0 1-1.375 2.382l-.004.002-5.747 3.276.001.001a2.75 2.75 0 0 1-2.747.001l-5.75-3.277-.003-.002A2.75 2.75 0 0 1 1.5 12.989V7.011c0-.983.524-1.891 1.375-2.382l.005-.003zm2.119 9.4v6.513l5.626-3.208A1.25 1.25 0 0 0 17 12.988V7.156zM3 12.988c0 .446.238.859.625 1.082l5.624 3.207v-6.512L3 7.156zm7.624-10.322a1.25 1.25 0 0 0-1.249 0l-.006.003-5.62 3.187 6.25 3.61 6.249-3.609-5.62-3.188z"} />
    </svg>
  )
}
