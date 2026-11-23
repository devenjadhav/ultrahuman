import type { IconProps } from './types'

export function IconFileWav({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} d={"m2.56 16.538.845-4.338H5.08l.854 4.338.792-4.338h1.522l-1.36 6.3H5.17l-.927-4.068-.927 4.068H1.596l-1.36-6.3h1.522z"} />
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M14.163 18.5h-1.566l-.378-1.314H10.23L9.852 18.5H8.286l2.052-6.3h1.782zm-3.564-2.592h1.26l-.63-2.187z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"m16.955 16.853 1.25-4.653h1.558l-1.917 6.3h-1.79l-1.918-6.3h1.566zM14.214 1a2.75 2.75 0 0 1 2.75 2.75V9.5h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V9.5h-1.5V3.75A2.75 2.75 0 0 1 5.714 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.468 9.5h-7V8h7zM13.468 6.5h-7V5h7z"} />
    </svg>
  )
}
