import type { IconProps } from './types'

export function IconEye({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8m0 1.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5"} />
      <path fill={"currentColor"} d={"M10 3c5.558 0 8.845 3.96 10 6.292v1.415C18.846 13.038 15.559 17 10 17s-8.846-3.962-10-6.293V9.292C1.155 6.961 4.442 3 10 3m0 1.5c-4.827 0-7.705 3.499-8.674 5.5.97 2.001 3.847 5.5 8.674 5.5s7.703-3.499 8.673-5.5c-.97-2.001-3.846-5.5-8.673-5.5"} />
    </svg>
  )
}
