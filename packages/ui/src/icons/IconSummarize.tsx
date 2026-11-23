import type { IconProps } from './types'

export function IconSummarize({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 20 20"} fill={"none"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path d={"M13.5039 9.5H6.50391V8H13.5039V9.5Z"} fill={"var(--color-icon-base-default)"} />
      <path d={"M13.5039 6.5H6.50391V5H13.5039V6.5Z"} fill={"var(--color-icon-base-default)"} />
      <path d={"M14.25 1C15.7688 1 17 2.23122 17 3.75V13.8105L11.8105 19H5.75C4.23122 19 3 17.7688 3 16.25V3.75C3 2.23122 4.23122 1 5.75 1H14.25ZM5.75 2.5C5.05964 2.5 4.5 3.05964 4.5 3.75V16.25C4.5 16.9404 5.05964 17.5 5.75 17.5H10V14.25C10 13.0074 11.0074 12 12.25 12H15.5V3.75C15.5 3.05964 14.9404 2.5 14.25 2.5H5.75ZM12.25 13.5C11.8358 13.5 11.5 13.8358 11.5 14.25V17.1895L15.1895 13.5H12.25Z"} fill={"var(--color-icon-base-default)"} />
    </svg>
  )
}
