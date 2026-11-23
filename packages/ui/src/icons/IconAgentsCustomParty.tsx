import type { IconProps } from './types'

export function IconAgentsCustomParty({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m13.161 15.095-9.587 2.9c-1.15.348-2.228-.711-1.874-1.843l2.95-9.427zm.645-5.622a2.783 2.783 0 0 1 3.888 0l.617.606-1.061 1.043-.616-.606a1.265 1.265 0 0 0-1.768 0l-2.116 2.081-1.06-1.043zm-3.44-7.206a2.67 2.67 0 0 1 0 3.824L8.25 8.172 7.19 7.13l2.116-2.08a1.215 1.215 0 0 0 0-1.739l-.617-.606L9.75 1.661z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M15.75 12.783c.69 0 1.25.55 1.25 1.23 0 .678-.56 1.229-1.25 1.229s-1.25-.55-1.25-1.23c0-.678.56-1.229 1.25-1.229M17.06 3.933l-6.56 6.451-1.06-1.042L16 2.89zM5.75 2.95C6.44 2.95 7 3.5 7 4.18c0 .678-.56 1.228-1.25 1.228S4.5 4.858 4.5 4.18s.56-1.23 1.25-1.23"} />
    </svg>
  )
}
