import type { IconProps } from './types'

export function IconMegaphone({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17 1.5V17h-1.5c0-.174-.109-.517-.472-.986-.347-.45-.871-.94-1.542-1.393A9.6 9.6 0 0 0 9 13.031v4.219c0 .414.336.75.75.75H11v1.5H9.75a2.25 2.25 0 0 1-2.25-2.25V13H4.25a2.75 2.75 0 0 1-2.75-2.75v-2A2.75 2.75 0 0 1 4.25 5.5h4c2.038 0 3.894-.713 5.236-1.621.671-.454 1.195-.943 1.542-1.393.363-.47.472-.812.472-.986zm-1.5 2.685a9 9 0 0 1-1.173.936A11.1 11.1 0 0 1 9 6.97v4.56c2.079.15 3.939.91 5.327 1.849.435.294.829.612 1.173.937zM4.25 7C3.56 7 3 7.56 3 8.25v2c0 .69.56 1.25 1.25 1.25H7.5V7z"} />
    </svg>
  )
}
