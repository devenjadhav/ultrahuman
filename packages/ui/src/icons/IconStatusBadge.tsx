import type { IconProps } from './types'

export function IconStatusBadge({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 21 21"} fill={"red"} stroke={"red"} strokeWidth={"1"} width={size ?? "21"} height={size ?? "21"} {...props} aria-hidden="true" focusable="false">
      <circle className={"Avatar-status-badge-background"} cx={"10.5"} cy={"10.5"} r={"9.5"} fill={"red"} />
      <g transform={"translate(5,3.75)"}>
        <path className={"Avatar-status-badge-logo"} fillRule={"evenodd"} clipRule={"evenodd"} stroke={"none"} d={"M5.438.902a.1.1 0 01.124 0l4.542 3.615a.1.1 0 010 .156L5.5 8.338.895 4.673a.1.1 0 010-.156L5.438.902zM9.7 8.449L8.172 7.233 6.645 8.45H9.7zm-.885-1.727l1.787 1.423a.9.9 0 010 1.408L6.06 13.168a.9.9 0 01-1.12 0L.396 9.553a.9.9 0 010-1.408l1.788-1.423L.397 5.3a.9.9 0 010-1.408L4.94.276a.9.9 0 011.121 0l4.542 3.615a.9.9 0 010 1.408L8.815 6.722zm-5.988.511L.895 8.771a.1.1 0 000 .157l4.543 3.615a.1.1 0 00.124 0L9.7 9.249H5.36l-.11-.087-2.423-1.929z"} fill={"red"} />
      </g>
    </svg>
  )
}
