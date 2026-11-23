import type { IconProps } from './types'

export function IconMapPin({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M10 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M10 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4"} />
      <path fill={"currentColor"} d={"M10 .5A7.5 7.5 0 0 1 17.5 8c0 2.83-1.912 5.037-3.567 6.877-.862.957-1.662 1.818-2.26 2.688-.593.864-.923 1.652-.923 2.435h-1.5c0-.783-.33-1.57-.923-2.435-.597-.87-1.398-1.731-2.26-2.688C4.412 13.037 2.5 10.83 2.5 8A7.5 7.5 0 0 1 10 .5M10 2a6 6 0 0 0-6 6c0 2.17 1.463 3.963 3.183 5.873.826.918 1.713 1.87 2.38 2.843q.235.341.437.7.201-.359.437-.7c.668-.973 1.554-1.925 2.38-2.843C14.537 11.963 16 10.17 16 8a6 6 0 0 0-6-6"} />
    </svg>
  )
}
