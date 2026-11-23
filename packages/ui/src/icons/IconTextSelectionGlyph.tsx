import type { IconProps } from './types'

export function IconTextSelectionGlyph({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 18 18"} fill={"none"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fillRule={"evenodd"} clipRule={"evenodd"} d={"M11.25 16.5H13.5C15.1569 16.5 16.5 15.1569 16.5 13.5V11.25H15V13.5C15 14.3284 14.3284 15 13.5 15H11.25V16.5ZM3 11.25V13.5C3 14.3284 3.67157 15 4.5 15H6.75V16.5H4.5C2.84315 16.5 1.5 15.1569 1.5 13.5V11.25H3ZM6.75 3H4.5C3.67157 3 3 3.67157 3 4.5V6.75H1.5V4.5C1.5 2.84315 2.84315 1.5 4.5 1.5H6.75V3ZM15 6.75V4.5C15 3.67157 14.3284 3 13.5 3H11.25V1.5H13.5C15.1569 1.5 16.5 2.84315 16.5 4.5V6.75H15Z"} fill={"var(--color-icon-base-default, #707070)"} />
      <path d={"M5.625 7.125H9L12.375 7.125"} stroke={"var(--color-icon-base-default, #707070)"} strokeWidth={"1.5"} />
      <path d={"M5.625 10.875H9L10.875 10.875"} stroke={"var(--color-icon-base-default, #707070)"} strokeWidth={"1.5"} />
    </svg>
  )
}
