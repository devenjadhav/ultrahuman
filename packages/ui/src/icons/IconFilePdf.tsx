import type { IconProps } from './types'

export function IconFilePdf({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M4.875 12.2q.674 0 1.115.279.45.279.666.756.225.468.225 1.062 0 .621-.243 1.125-.234.495-.71.792-.47.288-1.17.288H3.74V18.5H2.264v-6.3zM3.74 15.152h.918q.378 0 .55-.216.18-.216.18-.603 0-.369-.172-.558t-.522-.19H3.74zM10.332 12.2q.953 0 1.557.414.612.405.89 1.09.29.675.289 1.53 0 .872-.297 1.61a2.65 2.65 0 0 1-.945 1.197q-.64.459-1.63.459H8.074v-6.3zm-.784 4.914h.649q.477 0 .783-.225.315-.225.459-.639a3 3 0 0 0 .143-.999q0-.558-.126-.918a1.06 1.06 0 0 0-.405-.558q-.27-.19-.72-.19h-.783z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M18.236 13.586h-2.43v1.125h2.178v1.386h-2.179V18.5H14.33v-6.3h3.906zM14.217 1a2.75 2.75 0 0 1 2.75 2.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5h-1.5V3.75A2.75 2.75 0 0 1 5.717 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.471 9.5h-7V8h7zM13.471 6.5h-7V5h7z"} />
    </svg>
  )
}
