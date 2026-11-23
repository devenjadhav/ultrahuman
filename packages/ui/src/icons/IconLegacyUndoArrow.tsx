import type { IconProps } from './types'

export function IconLegacyUndoArrow({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 11"} fill={"none"} width={size ?? "10"} height={size ?? "11"} {...props} aria-hidden="true" focusable="false">
      <path d={"M1.4386 3.16667H5.66666C7.69171 3.16667 9.33333 4.80829 9.33333 6.83333V6.83333C9.33333 8.85838 7.69171 10.5 5.66667 10.5H1.4386M4.07018 0.5L1 3.16667L4.07018 5.91667"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} />
    </svg>
  )
}
