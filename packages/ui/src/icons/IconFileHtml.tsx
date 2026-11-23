import type { IconProps } from './types'

export function IconFileHtml({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"M2.481 15.705h1.39V13.95h1.067v4.55H3.872v-1.794H2.48V18.5H1.415v-4.55H2.48zM9.468 14.951h-1.28V18.5H7.122v-3.549H5.835v-1h3.633zM12.734 17.148l.897-3.198h1.47v4.55h-.976v-3.094l-.864 3.094h-1.053l-.858-3.094V18.5h-.981v-4.55h1.468zM17.45 17.499h1.723V18.5h-2.789v-4.55h1.067zM13.881 1a2.75 2.75 0 0 1 2.75 2.75V12h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V12h-1.5V3.75A2.75 2.75 0 0 1 5.381 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.135 9.5h-7V8h7zM13.135 6.5h-7V5h7z"} />
    </svg>
  )
}
