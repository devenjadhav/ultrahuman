import type { IconProps } from './types'

export function IconLegacyRsvpDeclined({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0.25 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <circle cx={"6"} cy={"6.25"} r={"5.66667"} fill={"blue"} stroke={"blue"} strokeWidth={"0.666667"} />
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M8.06992 8.97987C8.25217 9.16212 8.54764 9.16212 8.72989 8.97987C8.91213 8.79763 8.91213 8.50215 8.72989 8.31991L6.6601 6.25012L8.73005 4.18017C8.91229 3.99793 8.91229 3.70245 8.73005 3.52021C8.5478 3.33796 8.25233 3.33796 8.07008 3.52021L6.00013 5.59015L3.92995 3.51997C3.74771 3.33772 3.45223 3.33772 3.26998 3.51997C3.08774 3.70221 3.08774 3.99769 3.26998 4.17994L5.34017 6.25012L3.27014 8.32015C3.0879 8.50239 3.0879 8.79787 3.27014 8.98011C3.45239 9.16236 3.74786 9.16236 3.93011 8.98011L6.00013 6.91009L8.06992 8.97987Z"} fill={"red"} />
    </svg>
  )
}
