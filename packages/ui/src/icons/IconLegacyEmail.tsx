import type { IconProps } from './types'

export function IconLegacyEmail({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 16 16"} fill={"none"} width={size ?? "16"} height={size ?? "16"} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M11.8109 4.6H4.18913L8 7.26761L11.8109 4.6ZM3.1 5.30239V11.3C3.1 11.3552 3.14477 11.4 3.2 11.4H12.8C12.8552 11.4 12.9 11.3552 12.9 11.3V5.30239L8.34408 8.49154L8 8.73239L7.65592 8.49154L3.1 5.30239ZM2 4.7C2 4.03726 2.53726 3.5 3.2 3.5H12.8C13.4627 3.5 14 4.03726 14 4.7V11.3C14 11.9627 13.4627 12.5 12.8 12.5H3.2C2.53726 12.5 2 11.9627 2 11.3V4.7Z"} fill={"currentColor"} />
    </svg>
  )
}
