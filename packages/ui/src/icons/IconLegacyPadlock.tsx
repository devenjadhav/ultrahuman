import type { IconProps } from './types'

export function IconLegacyPadlock({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 14 14"} width={size ?? "14"} height={size ?? "14"} {...props} aria-hidden="true" focusable="false">
      <path d={"m9.68846 5.84615v-1.15384c0-.71405-.28362-1.39885-.78856-1.90375-.5049-.50491-1.1897-.78856-1.90375-.78856s-1.39885.28365-1.90375.78856c-.5049.5049-.78856 1.1897-.78856 1.90375v1.15384m5.76926.65385h-6.15387c-.42483 0-.76923.3444-.76923.76923v3.61537c0 .4249.3444.7692.76923.7692h6.15387c.4248 0 .7692-.3443.7692-.7692v-3.61537c0-.42483-.3444-.76923-.7692-.76923z"} stroke={"currentColor"} strokeLinecap={"round"} strokeLinejoin={"round"} strokeWidth={"1.2"} />
    </svg>
  )
}
