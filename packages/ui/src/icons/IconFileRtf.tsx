import type { IconProps } from './types'

export function IconFileRtf({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M5.452 12.2q.666 0 1.107.26.45.262.666.712.225.45.225.999 0 .603-.27 1.062-.263.45-.774.684L7.71 18.5H6.054l-1.008-2.178h-.828V18.5H2.743v-6.3zm-1.234 2.871h1.01q.376 0 .548-.216.18-.216.18-.576t-.171-.54q-.171-.19-.523-.19H4.218z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.297 13.586h-1.773V18.5h-1.476v-4.914H8.266V12.2h5.031zM18.257 13.586h-2.43v1.125h2.178v1.386h-2.178V18.5H14.35v-6.3h3.906zM14.467 1a2.75 2.75 0 0 1 2.75 2.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5h-1.5V3.75A2.75 2.75 0 0 1 5.967 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.721 9.5h-7V8h7zM13.721 6.5h-7V5h7z"} />
    </svg>
  )
}
