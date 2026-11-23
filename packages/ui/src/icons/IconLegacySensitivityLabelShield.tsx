import type { IconProps } from './types'

export function IconLegacySensitivityLabelShield({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 8 9"} fill={"none"} width={size ?? "8"} height={size ?? "9"} {...props} aria-hidden="true" focusable="false">
      <path d={"M4.00073 0.793945C3.50218 1.22919 3.18398 1.50034 2.83862 1.65918L2.67847 1.72363V1.72461C2.26937 1.86808 1.78644 1.87285 0.93335 1.87305C0.899798 3.15678 0.908009 4.28496 1.22534 5.28906L1.29565 5.49609C1.68568 6.56165 2.4632 7.49898 3.99976 8.32227C5.44193 7.55103 6.21478 6.67945 6.62671 5.69629L6.70581 5.49512C7.09115 4.43978 7.10308 3.24543 7.06714 1.87305C6.32581 1.87289 5.86384 1.86949 5.48706 1.77441L5.32007 1.72363C4.90766 1.57869 4.57373 1.29422 4.00073 0.793945Z"} stroke={"currentColor"} strokeWidth={"1.19654"} />
    </svg>
  )
}
