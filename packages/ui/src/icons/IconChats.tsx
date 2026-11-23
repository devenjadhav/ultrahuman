import type { IconProps } from './types'

export function IconChats({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M17.25 2a2.25 2.25 0 0 1 2.25 2.25v9.25l-1.115.655-2.968-1.655H14.5v1.583a2.417 2.417 0 0 1-2.417 2.417h-7.5l-2.968 1.655L.5 17.5V8.417A2.417 2.417 0 0 1 2.917 6H5.5V4.25A2.25 2.25 0 0 1 7.75 2zM2.917 7.5A.917.917 0 0 0 2 8.417v7.805l2.021-1.127.171-.095h7.891c.506 0 .917-.41.917-.917V12.5H7.75a2.25 2.25 0 0 1-2.25-2.25V7.5zm4.833-4a.75.75 0 0 0-.75.75v6c0 .414.336.75.75.75h8.058l.17.095L18 12.222V4.25a.75.75 0 0 0-.75-.75z"} />
    </svg>
  )
}
