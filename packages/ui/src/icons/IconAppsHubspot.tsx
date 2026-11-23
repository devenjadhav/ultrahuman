import type { IconProps } from './types'

export function IconAppsHubspot({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14.68 7.295V5.237a1.58 1.58 0 0 0 .913-1.428V3.76a1.59 1.59 0 0 0-1.583-1.583h-.048a1.587 1.587 0 0 0-1.583 1.583v.048a1.59 1.59 0 0 0 .914 1.428v2.058a4.5 4.5 0 0 0-2.135.94l-5.65-4.397q.06-.219.063-.445a1.786 1.786 0 1 0-1.787 1.783c.31-.001.614-.084.882-.24l5.556 4.325a4.5 4.5 0 0 0 .07 5.076L8.6 16.028a1.5 1.5 0 0 0-.42-.068 1.467 1.467 0 1 0 1.468 1.467 1.5 1.5 0 0 0-.068-.419l1.672-1.673a4.51 4.51 0 1 0 3.426-8.04m-.693 6.77a2.314 2.314 0 1 1 0-4.63 2.314 2.314 0 0 1 0 4.63"} />
    </svg>
  )
}
