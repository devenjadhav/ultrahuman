import type { IconProps } from './types'

export function IconFileZip({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"m7.9 13.496-2.754 3.618h2.835V18.5H3.32v-1.296l2.718-3.618H3.356V12.2H7.9zM10.709 18.5H9.233v-6.3h1.476z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M14.943 12.2q.675 0 1.117.279.45.279.666.756.224.468.224 1.062 0 .621-.243 1.125-.234.495-.71.792-.47.288-1.17.288H13.81V18.5h-1.477v-6.3zm-1.133 2.952h.917q.378 0 .55-.216.18-.216.18-.603 0-.369-.172-.558-.17-.189-.521-.19h-.954z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M14.344 1a2.75 2.75 0 0 1 2.75 2.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5h-1.5V3.75A2.75 2.75 0 0 1 5.844 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.598 9.5h-7V8h7zM13.598 6.5h-7V5h7z"} />
    </svg>
  )
}
