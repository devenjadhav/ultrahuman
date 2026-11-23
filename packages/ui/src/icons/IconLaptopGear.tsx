import type { IconProps } from './types'

export function IconLaptopGear({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"currentColor"} fillRule={"evenodd"} d={"M16.212 12.614c.352.11.669.3.935.543l1.406-.811.75 1.3-1.403.81q.06.263.062.544-.002.276-.06.534l1.406.812-.75 1.3-1.403-.811a2.5 2.5 0 0 1-.944.55V19h-1.5v-1.615a2.5 2.5 0 0 1-.939-.547l-1.397.807-.75-1.3 1.396-.806a2.503 2.503 0 0 1 .003-1.089l-1.394-.804.75-1.3 1.4.807c.265-.241.58-.429.931-.539V11h1.5zM15.462 14a1 1 0 1 0 0 2 1 1 0 0 0 0-2"} clipRule={"evenodd"} />
      <path fill={"currentColor"} d={"M15.25 3A2.75 2.75 0 0 1 18 5.75V9.5h-1.5V5.75c0-.69-.56-1.25-1.25-1.25H4.75c-.69 0-1.25.56-1.25 1.25v6.75H10V14H3.16l-.954 1.5H10V17H1.75a1.25 1.25 0 0 1-1.047-1.93L2 13.031V5.75A2.75 2.75 0 0 1 4.75 3z"} />
      <path fill={"currentColor"} d={"M12 7.5H8V6h4z"} />
    </svg>
  )
}
