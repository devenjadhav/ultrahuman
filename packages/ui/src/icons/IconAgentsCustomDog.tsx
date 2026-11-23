import type { IconProps } from './types'

export function IconAgentsCustomDog({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M16.25 3.5a.75.75 0 0 1 .75.75V11c0 1.038 0 1.858-.05 2.52-.052.67-.159 1.238-.406 1.76a4.75 4.75 0 0 1-2.263 2.264c-.524.247-1.092.354-1.761.406-.662.05-1.482.05-2.52.05s-1.858 0-2.52-.05c-.67-.052-1.238-.159-1.76-.406a4.75 4.75 0 0 1-2.264-2.263c-.247-.524-.354-1.092-.406-1.761C3 12.858 3 12.038 3 11V4.25a.75.75 0 0 1 .75-.75z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.75 12.5a.75.75 0 0 1 .53 1.28l-1.53 1.53V18h-1.5v-2.69l-1.53-1.53a.75.75 0 0 1 .53-1.28zM7.25 8.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M12.75 8.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5M1.5 3.236a2 2 0 0 1 2.895-1.789L8.5 3.5 4.208 9.325c-.859 1.166-2.708.559-2.708-.89zM15.606 1.447a2 2 0 0 1 2.894 1.79v5.199c0 1.447-1.85 2.055-2.708.89L11.5 3.5z"} />
    </svg>
  )
}
