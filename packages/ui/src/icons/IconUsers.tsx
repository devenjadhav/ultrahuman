import type { IconProps } from './types'

export function IconUsers({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M4.056 10.555a2.75 2.75 0 0 1 3.888 0l.642.641-1.06 1.06-.642-.64a1.25 1.25 0 0 0-1.768 0L2.5 14.23v1.52H7v1.5H2.25c-.69 0-1.25-.56-1.25-1.25v-1.874c0-.331.132-.65.366-.884zM12.056 10.555a2.75 2.75 0 0 1 3.888 0l2.69 2.69c.234.234.366.551.366.883v1.871c0 .69-.56 1.25-1.25 1.25l-7.5.001C9.56 17.25 9 16.69 9 16v-1.873c0-.331.132-.65.366-.884zm2.828 1.06a1.25 1.25 0 0 0-1.768 0L10.5 14.231v1.518h7v-1.518zM6 2.749a3 3 0 1 1 0 6 3 3 0 0 1 0-6m0 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M14 2.749a3 3 0 1 1 0 6 3 3 0 0 1 0-6m0 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"} />
    </svg>
  )
}
