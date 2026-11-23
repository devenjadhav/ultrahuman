import type { IconProps } from './types'

export function IconPaperPlane({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M3.754 5.158C2.313 2.71 5.076-.05 7.522 1.394l10.626 6.24h.003c1.8 1.065 1.798 3.67-.001 4.735h-.002L7.523 18.607h-.001c-2.446 1.442-5.209-1.317-3.767-3.765l.001-.002L6.627 10 3.755 5.16zM6.76 2.686c-1.112-.657-2.368.597-1.713 1.71l2.88 4.854H14.5v1.5H7.927l-2.88 4.855c-.653 1.113.603 2.365 1.714 1.708h.002l10.623-6.236a1.25 1.25 0 0 0 0-2.152L6.762 2.687z"} />
    </svg>
  )
}
