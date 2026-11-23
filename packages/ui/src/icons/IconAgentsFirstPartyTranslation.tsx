import type { IconProps } from './types'

export function IconAgentsFirstPartyTranslation({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M8.535 4H13v2h-1.854c-.238 1.235-.894 2.713-2.024 3.984q-.023.026-.048.05c.813.463 1.798.8 2.984.92L13.425 7.5h2.15l3.955 10h-2.15l-.791-2H12.41l-.79 2H9.467l1.83-4.628c-1.506-.231-2.766-.762-3.798-1.464C6.101 12.36 4.283 13 2 13v-2c1.616 0 2.906-.386 3.925-.966l-.047-.05C4.748 8.713 4.092 7.235 3.854 6H2V4h4.132l-.964-1.445 1.664-1.11zm4.666 9.5h2.597l-1.299-3.282zM5.905 6a6.8 6.8 0 0 0 1.467 2.656q.063.07.128.137.066-.068.128-.137A6.8 6.8 0 0 0 9.095 6z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M8.5 16H2v-1.5h6.5z"} />
    </svg>
  )
}
