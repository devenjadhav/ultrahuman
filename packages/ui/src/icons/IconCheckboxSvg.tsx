import type { IconProps } from './types'

export function IconCheckboxSvg({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"currentColor"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path transform={"translate(2 4)"} strokeWidth={"0"} fill={"var(--color-icon-base-inverse)"} d={"M11.7071 1.41421L4.49995 8.62132L0.292847 4.41421L1.70706 3L4.49995 5.79289L10.2928 0L11.7071 1.41421Z"} />
      <path fillRule={"evenodd"} clipRule={"evenodd"} transform={"translate(2.5 7)"} d={"M10.5 2H0.5V0H10.5V2Z"} fill={"currentColor"} />
    </svg>
  )
}
