import type { IconProps } from './types'

export function IconLegacyGrayArchive({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 12 12"} fill={"none"} width={size ?? "12"} height={size ?? "12"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M0.5 2.7L2.7 0.5H9.3L11.5 2.7V2.8V3.7V3.8V10.5V11.5H10.5H1.5H0.5V10.5V3.8V3.7V2.8V2.7ZM8.88579 1.5L10.0858 2.7H1.91421L3.11421 1.5H8.88579ZM10.5 3.8H1.5V10.5H10.5V3.8ZM5.5 4.9V7.75L4.1 6.7L3.5 7.5L5.7 9.15L6 9.375L6.3 9.15L8.5 7.5L7.9 6.7L6.5 7.75V4.9H5.5Z"} fill={"currentColor"} />
    </svg>
  )
}
