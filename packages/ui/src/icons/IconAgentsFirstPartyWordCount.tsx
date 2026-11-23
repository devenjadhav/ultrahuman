import type { IconProps } from './types'

export function IconAgentsFirstPartyWordCount({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <ellipse cx={"10"} cy={"17.5"} fill={"var(--origin-color-icon-agent-secondary)"} className={"origin-icon-first-party-ellipse"} rx={"8"} ry={"2.5"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M21.777 4.404a6.75 6.75 0 0 0-6.205-6.192 72 72 0 0 0-11.168.011 6.75 6.75 0 0 0-6.192 6.205 72 72 0 0 0 .012 11.168 6.75 6.75 0 0 0 6.204 6.192c3.716.284 7.448.284 11.168-.011a6.754 6.754 0 0 0 6.193-6.205 72 72 0 0 0-.012-11.168"} className={"origin-icon-squircle-base"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M19 16.5H.5V15H19zM16 4c1.595 0 3 1.227 3 2.875 0 .743-.288 1.4-.748 1.898.464.528.748 1.219.748 1.977a3 3 0 0 1-6 0h2a1 1 0 1 0 1-1h-.999v-2H16c.614 0 1-.452 1-.875S16.614 6 16 6s-1 .452-1 .875h-2C13 5.227 14.405 4 16 4M4.5 13.5h-2V7.163A3.5 3.5 0 0 1 1 7.5H.5v-2H1A1.5 1.5 0 0 0 2.5 4h2zM9 4a3 3 0 0 1 3 3c0 .92-.377 1.654-.852 2.232-.456.556-1.045 1.019-1.533 1.4-.42.328-.768.6-1.044.868H12v2H6v-1c0-.891.406-1.586.875-2.118.45-.511 1.037-.957 1.51-1.326.512-.4.923-.735 1.217-1.093C9.877 7.627 10 7.329 10 7a1 1 0 0 0-1-1c-.614 0-1 .452-1 .875V7H6v-.125C6 5.227 7.405 4 9 4"} />
    </svg>
  )
}
