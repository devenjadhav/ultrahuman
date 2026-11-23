import type { IconProps } from './types'

export function IconLegacySplitTemplateLinear({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 11"} fill={"none"} width={size ?? "10"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <g>
        <path d={"M0.0195007 6.02734C0.134792 7.12799 0.61421 8.19778 1.45775 9.04134C2.30128 9.88484 3.37105 10.3643 4.47175 10.4796L0.0195007 6.02734Z"} fill={"currentColor"} />
        <path d={"M0 5.22077L5.27757 10.4983C5.72542 10.4732 6.1705 10.3883 6.59989 10.2434L0.254924 3.89844C0.110048 4.32779 0.0250754 4.77292 0 5.22077Z"} fill={"currentColor"} />
        <path d={"M0.482178 3.34147L7.1589 10.0182C7.50528 9.85224 7.83655 9.64413 8.14496 9.39383L1.10656 2.35547C0.856274 2.66386 0.648148 2.99509 0.482178 3.34147Z"} fill={"currentColor"} />
        <path d={"M1.62869 1.9429C3.58463 0.0114854 6.73595 0.0190637 8.68249 1.96563C10.629 3.91219 10.6367 7.06347 8.70523 9.01941L1.62869 1.9429Z"} fill={"currentColor"} />
      </g>
    </svg>
  )
}
