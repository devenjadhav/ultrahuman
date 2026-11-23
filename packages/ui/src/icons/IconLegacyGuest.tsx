import type { IconProps } from './types'

export function IconLegacyGuest({size, ...props}: IconProps) {
  return (
    <svg viewBox={"0 0 10 13"} fill={"none"} width={size ?? "10"} height={size ?? "13"} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M4.986 5.209c1.562 0 2.829-1.166 2.829-2.605C7.815 1.166 6.548 0 4.986 0 3.424 0 2.158 1.166 2.158 2.604c0 1.439 1.266 2.605 2.828 2.605Zm0-1.084c.913 0 1.652-.68 1.652-1.52s-.74-1.522-1.652-1.522c-.912 0-1.652.681-1.652 1.521 0 .84.74 1.521 1.652 1.521ZM0 9.75c0-1.944 1.712-3.52 3.823-3.52h2.353C8.288 6.23 10 7.806 10 9.75V13H0V9.75Zm3.823-2.437c-1.461 0-2.647 1.091-2.647 2.438v2.166h7.648V9.75c0-1.346-1.186-2.437-2.648-2.437H3.823Z"} />
    </svg>
  )
}
