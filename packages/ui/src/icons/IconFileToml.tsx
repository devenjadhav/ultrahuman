import type { IconProps } from './types'

export function IconFileToml({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M7.198 13.84q.669 0 1.104.305.443.304.644.832.2.526.201 1.248 0 .72-.201 1.248a1.8 1.8 0 0 1-.644.838q-.435.306-1.104.306-.663 0-1.106-.306a1.8 1.8 0 0 1-.636-.838q-.203-.527-.203-1.248 0-.722.203-1.248.201-.527.636-.832.443-.306 1.106-.305m0 .975q-.3 0-.494.156a.9.9 0 0 0-.286.455q-.091.298-.091.799 0 .5.09.8.092.299.287.461.195.156.494.156.305 0 .5-.156a.94.94 0 0 0 .286-.462q.09-.299.09-.8 0-.5-.09-.798a.9.9 0 0 0-.286-.455.78.78 0 0 0-.5-.156"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M4.778 14.951h-1.28V18.5H2.432v-3.549H1.145v-1h3.633zM12.562 17.148l.898-3.198h1.468v4.55h-.974v-3.094l-.866 3.094h-1.052l-.859-3.094V18.5h-.981v-4.55h1.47zM17.278 17.499H19V18.5h-2.789v-4.55h1.066zM14.352 1a2.75 2.75 0 0 1 2.75 2.75V12h-1.5V3.75c0-.69-.56-1.25-1.25-1.25h-8.5c-.69 0-1.25.56-1.25 1.25V12h-1.5V3.75A2.75 2.75 0 0 1 5.852 1z"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M13.606 9.5h-7V8h7zM13.606 6.5h-7V5h7z"} />
    </svg>
  )
}
