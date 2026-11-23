import type { IconProps } from './types'

export function IconFileYaml({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"m3.137 15.744.82-1.794h1.22L3.67 16.765V18.5H2.597v-1.735L1.089 13.95h1.223z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M9.39 18.5H8.259l-.274-.95H6.55l-.274.95h-1.13l1.482-4.55h1.287zm-2.575-1.872h.91l-.454-1.58z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"m12.66 17.148.897-3.198h1.468v4.55h-.974v-3.094l-.864 3.094h-1.053l-.859-3.094V18.5h-.981v-4.55h1.469zM17.376 17.499h1.723V18.5h-2.79v-4.55h1.067zM14.393 1a2.75 2.75 0 0 1 2.75 2.75V12h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V12h-1.5V3.75A2.75 2.75 0 0 1 5.893 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.647 9.5h-7V8h7zM13.647 6.5h-7V5h7z"} />
    </svg>
  )
}
