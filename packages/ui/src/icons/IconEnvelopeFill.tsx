import type { IconProps } from './types'

export function IconEnvelopeFill({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M19 13.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V7.231l.327.224 7.08 5.036a2.75 2.75 0 0 0 3.187 0L19 7.203z"} />
      <path fill={"currentColor"} d={"m19 5.361-8.275 5.908a1.25 1.25 0 0 1-1.45 0l-7.09-5.044-.006-.004-.006-.005L1 5.414V3.5h18z"} />
    </svg>
  )
}
