import type { IconProps } from './types'

export function IconAgentsCustomLantern({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M12.996 2.458c0 2.074.465 3.66 1.514 5.492.458.77.705 1.642.717 2.533a5.1 5.1 0 0 1-.66 2.563 5.2 5.2 0 0 1-1.866 1.902 5.3 5.3 0 0 1-5.194.118 5.2 5.2 0 0 1-1.953-1.816 5.07 5.07 0 0 1-.173-5.106l.004-.008.005-.008c1.024-1.792 1.606-3.607 1.606-5.67V.983h6z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11 9.046c-.071.454-.024.727.052.908.076.184.2.323.378.486.162.15.42.357.608.623.207.291.34.65.34 1.134 0 .892-.51 1.667-1.257 2.061h2.13c1.242 0 2.25.991 2.25 2.213v.737H17v1.475H3v-1.475h1.5v-.737c0-1.222 1.006-2.213 2.25-2.213h2.127a2.33 2.33 0 0 1-1.257-2.061c0-1.723 1.151-2.93 2.76-3.62z"} />
    </svg>
  )
}
