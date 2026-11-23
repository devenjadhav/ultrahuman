import type { IconProps } from './types'

export function IconFilePy({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M7.004 12.2q.675 0 1.115.279.45.279.666.756.226.468.226 1.062 0 .621-.243 1.125-.234.495-.711.792-.468.288-1.17.288H5.869V18.5H4.394v-6.3zm-1.135 2.952h.918q.379 0 .55-.216.18-.216.18-.603 0-.369-.171-.558t-.523-.19H5.87z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"m12.364 14.684 1.134-2.484h1.692l-2.088 3.897V18.5h-1.485v-2.403L9.53 12.2h1.693zM14.25 1A2.75 2.75 0 0 1 17 3.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5H3V3.75A2.75 2.75 0 0 1 5.75 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.504 9.5h-7V8h7zM13.504 6.5h-7V5h7z"} />
    </svg>
  )
}
