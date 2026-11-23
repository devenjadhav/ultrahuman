import type { IconProps } from './types'

export function IconAgentsCustomPaintbrush({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M12.467 2.43a2.669 2.669 0 1 1 4.618 2.667l-4.259 6.713A4.75 4.75 0 0 1 8.75 19H1.5v-1.5c.874 0 1.46-.342 1.85-.869.412-.556.65-1.382.65-2.382A4.75 4.75 0 0 1 8.75 9.5h.019z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.5 14c0 2.01-.913 3.808-2.347 5H4a5 5 0 0 0 5-5zM12.825 11.81A4.75 4.75 0 0 0 8.77 9.499H8.75h.003-.1l.096-.001h.008l.012-.004 3.698-7.062a2.67 2.67 0 1 1 4.618 2.666l-4.259 6.712"} />
    </svg>
  )
}
