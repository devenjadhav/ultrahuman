import type { IconProps } from './types'

export function IconEnvelopeDot({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14 5H2.5v.948l6.775 4.82a1.25 1.25 0 0 0 1.45 0l4.84-3.443.87 1.223-4.841 3.443a2.75 2.75 0 0 1-3.188 0L2.5 7.79v5.961c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V8H19v5.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V3.5h13zM18 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4"} />
    </svg>
  )
}
