import type { IconProps } from './types'

export function IconRook({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M16.5 6.75a2.75 2.75 0 0 1-2.75 2.75h-.22c.132 1.763.701 3.59 1.291 5.065.334.835.669 1.542.92 2.039q.117.23.206.396H18v1.5H2V17h2.053c.058-.11.13-.243.207-.396.25-.497.585-1.203.919-2.039.59-1.475 1.159-3.302 1.292-5.065H6.25A2.75 2.75 0 0 1 3.5 6.75V2.5h13zM7.974 9.5c-.135 2.027-.78 4.063-1.403 5.622-.295.737-.59 1.38-.834 1.878h8.526c-.244-.498-.54-1.14-.834-1.878-.624-1.559-1.268-3.595-1.403-5.622zM5 6.75C5 7.44 5.56 8 6.25 8h7.5C14.44 8 15 7.44 15 6.75V4h-2v2.5h-1.5V4h-3v2.5H7V4H5z"} />
    </svg>
  )
}
