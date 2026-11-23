import type { IconProps } from './types'

export function IconAgentsAudienceReactions({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--color-icon-agent-default)"} d={"M16.084 8.585a.82.82 0 0 1-.815-.816V4.548H4.756v3.221a.82.82 0 0 1-.816.816.82.82 0 0 1-.815-.816V4.548c0-.897.734-1.631 1.631-1.631H15.27c.897 0 1.631.734 1.631 1.63V7.77a.82.82 0 0 1-.816.816"} />
      <path fill={"var(--color-icon-agent-default)"} d={"M10.01 11.652a1.802 1.802 0 1 0 0-3.605 1.802 1.802 0 0 0 0 3.605M14.413 12.557a1.802 1.802 0 1 0 0-3.605 1.802 1.802 0 0 0 0 3.605M5.613 12.557a1.802 1.802 0 1 0 0-3.605 1.802 1.802 0 0 0 0 3.605M9.707 12.46h.604c1.19 0 2.16.97 2.16 2.16v2.464H7.547V14.62c0-1.191.97-2.162 2.161-2.162"} />
      <path fill={"var(--color-icon-agent-default)"} d={"M5.31 13.364h.604c1.191 0 2.162.97 2.162 2.161v1.55h-4.11a.82.82 0 0 1-.817-.816v-.734c0-1.19.971-2.161 2.162-2.161M14.111 13.364h.604c1.19 0 2.161.97 2.161 2.161v.734a.82.82 0 0 1-.816.816h-4.11v-1.55c0-1.19.97-2.161 2.161-2.161"} />
    </svg>
  )
}
