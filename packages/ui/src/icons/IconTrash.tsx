import type { IconProps } from './types'

export function IconTrash({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 20 20"} fill={"none"} width={size ?? "20"} height={size ?? "20"} {...props} aria-hidden="true" focusable="false">
      <path d={"M13.03 9.03 11.06 11l1.97 1.97-1.06 1.06L10 12.06l-1.97 1.97-1.06-1.06L8.94 11 6.97 9.03l1.06-1.06L10 9.94l1.97-1.97z"} fill={"currentColor"} />
      <path d={"M8.052 1.125c.866-1.5 3.031-1.5 3.897 0L13.61 4H19.5v1.5h-2.095l-1.428 10.617a2.75 2.75 0 0 1-2.725 2.383H6.749a2.75 2.75 0 0 1-2.726-2.383L2.595 5.5H.5V4h5.893zM5.51 15.917A1.25 1.25 0 0 0 6.749 17h6.503a1.25 1.25 0 0 0 1.238-1.083L15.893 5.5H4.107zm5.14-14.042a.75.75 0 0 0-1.24-.088l-.06.088L8.125 4h3.753z"} fill={"currentColor"} />
    </svg>
  )
}
