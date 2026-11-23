import type { IconProps } from './types'

export function IconAgentsCustomCoffee({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"M16.75 6.5a2.75 2.75 0 0 1 2.75 2.75v2A2.75 2.75 0 0 1 16.75 14h-1.165c-.141 1.015-.26 1.71-.54 2.297-.213.445-.491.85-.822 1.203H19V19H1v-1.5h3.277a4.8 4.8 0 0 1-.822-1.203c-.332-.696-.44-1.545-.624-2.9l-.824-6.045.743-.852zm-.959 6h.959c.69 0 1.25-.56 1.25-1.25v-2C18 8.56 17.44 8 16.75 8h-.346z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M19 19H1v-1.5h18zM16.751 6.5a2.75 2.75 0 0 1 2.75 2.75v2a2.75 2.75 0 0 1-2.75 2.75h-1.165l.206-1.5h.959c.69 0 1.25-.56 1.25-1.25v-2c0-.69-.56-1.25-1.25-1.25h-.346zM9.65 1.412 7.36 5.375l-1.298-.75L8.35.662zM13.587 1.412l-2.288 3.963L10 4.625 12.288.662z"} />
    </svg>
  )
}
