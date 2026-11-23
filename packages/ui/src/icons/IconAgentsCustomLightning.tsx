import type { IconProps } from './types'

export function IconAgentsCustomLightning({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M11.084.446c.85-1 2.47-.182 2.169 1.096v.002L11.95 7.003h5.726l.703 1.469L8.916 19.56l-.001-.001c-.85.999-2.469.182-2.168-1.096l.001-.002 1.302-5.459H2.328l-.7-1.46z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"m17.676 7.003.696 1.455-9.648 11.285c-.578.458-1.37.275-1.767-.243L17.644 7.003zM8.056 12.984H2.33l-.695-1.45.012-.014H8.44zM12.117.004c.7.055 1.334.697 1.136 1.538v.002L11.95 7.003h.002-1.5430000000000001z"} />
    </svg>
  )
}
