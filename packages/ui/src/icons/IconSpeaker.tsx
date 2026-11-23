import type { IconProps } from './types'

export function IconSpeaker({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} d={"M14 18h-3.81l-2.548-2.548a3.25 3.25 0 0 0-2.3-.952H3.75A2.75 2.75 0 0 1 1 11.75v-3.5A2.75 2.75 0 0 1 3.75 5.5h1.593c.862 0 1.69-.343 2.299-.952L10.19 2H14zM8.702 5.608C7.812 6.5 6.602 7 5.342 7H3.75c-.69 0-1.25.56-1.25 1.25v3.5c0 .69.56 1.25 1.25 1.25h1.593c1.26 0 2.468.5 3.36 1.392L10.81 16.5H12.5v-13h-1.69zM17 5.528A5.99 5.99 0 0 1 19 10a5.99 5.99 0 0 1-2 4.472l-1-1.117A4.49 4.49 0 0 0 17.5 10c0-1.333-.578-2.53-1.5-3.354z"} />
    </svg>
  )
}
