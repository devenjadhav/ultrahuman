import type { IconProps } from './types'

export function IconFileAvif({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M7.244 18.5h-1.13l-.273-.95H4.404l-.273.95H3l1.482-4.55H5.77zm-2.573-1.872h.91l-.455-1.58z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"m9.4 17.31.904-3.36h1.124l-1.385 4.55H8.75l-1.385-4.55h1.131zM13.403 18.5h-1.065v-4.55h1.065zM17.537 14.951h-1.755v.813h1.573v1h-1.573V18.5h-1.066v-4.55h2.821zM14.503 1a2.75 2.75 0 0 1 2.75 2.75V12h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V12h-1.5V3.75A2.75 2.75 0 0 1 6.003 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.757 9.5h-7V8h7zM13.757 6.5h-7V5h7z"} />
    </svg>
  )
}
