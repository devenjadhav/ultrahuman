import type { IconProps } from './types'

export function IconHouse({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M8.056 2.306a2.75 2.75 0 0 1 3.888 0l5.25 5.25A2.75 2.75 0 0 1 18 9.5V17h2v1.5H0V17h2V9.5c0-.729.29-1.428.806-1.944zm2.828 1.06a1.25 1.25 0 0 0-1.768 0l-5.25 5.25A1.25 1.25 0 0 0 3.5 9.5V17H7v-4.75c0-.69.56-1.25 1.25-1.25h3.5c.69 0 1.25.56 1.25 1.25V17h3.5V9.5c0-.331-.132-.65-.366-.884zM8.5 17h3v-4.5h-3z"} />
    </svg>
  )
}
