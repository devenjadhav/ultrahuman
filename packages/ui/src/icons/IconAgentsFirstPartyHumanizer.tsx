import type { IconProps } from './types'

export function IconAgentsFirstPartyHumanizer({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M14.125 2.5A4.875 4.875 0 0 1 19 7.375c0 3.22-2.385 5.212-4.408 6.821-1.058.842-2.025 1.579-2.745 2.381-.706.786-1.097 1.552-1.097 2.423h-1.5c0-.87-.391-1.637-1.097-2.423-.72-.802-1.687-1.54-2.745-2.38C3.385 12.586 1 10.595 1 7.374a4.875 4.875 0 0 1 9-2.597A4.87 4.87 0 0 1 14.125 2.5M14 5.5h.125C15.161 5.5 16 6.34 16 7.375l-.003.16c-.061 1.288-.874 2.317-2.48 3.667l.965 1.149c1.634-1.374 2.924-2.773 3.013-4.756l.001-.019.004-.185v-.016A3.375 3.375 0 0 0 14.125 4H14z"} clipRule={"evenodd"} />
    </svg>
  )
}
