import type { IconProps } from './types'

export function IconAgentsCustomLighthouse({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M9.19 1.498a1.266 1.266 0 0 1 1.617 0l.096.09 2.374 2.451c.171.176.284.398.327.637l.013.103 1.2 13.415H5.18L6.379 4.779l.014-.103c.042-.239.155-.46.326-.637l2.374-2.452z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M18.504 18.192h-17v-1.475h17zM14.186 11.308H5.821l.133-1.475h8.098zM4.267 9.683l-3.539 1.1-.45-1.407 4.147-1.288zM19.729 9.376l-.452 1.406-3.54-1.1-.159-1.595zM10.004 5.408c.69 0 1.25.55 1.25 1.23 0 .678-.56 1.229-1.25 1.229s-1.25-.55-1.25-1.23c0-.678.56-1.229 1.25-1.229M4.759 4.728l-.15 1.5L.277 4.882.73 3.476zM19.729 4.882l-4.335 1.346-.15-1.5 4.033-1.252z"} />
    </svg>
  )
}
