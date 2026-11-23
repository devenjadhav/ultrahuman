import type { IconProps } from './types'

export function IconCoffee({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-base-default)"} fillRule={"evenodd"} d={"M16.75 6.5a2.75 2.75 0 0 1 2.75 2.75v2A2.75 2.75 0 0 1 16.75 14h-1.165c-.141 1.015-.26 1.71-.54 2.297-.213.445-.491.85-.822 1.203H19V19H1v-1.5h3.277a4.8 4.8 0 0 1-.822-1.203c-.332-.696-.44-1.545-.624-2.9l-.824-6.045.743-.852zM4.317 13.194c.2 1.464.285 2.024.492 2.456a3.25 3.25 0 0 0 1.941 1.695c.456.146 1.023.155 2.5.155s2.044-.01 2.5-.155a3.25 3.25 0 0 0 1.941-1.695c.207-.432.292-.992.492-2.456L14.89 8H3.609zm11.474-.694h.959c.69 0 1.25-.56 1.25-1.25v-2C18 8.56 17.44 8 16.75 8h-.346z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-base-default)"} d={"M9.65 1.412 7.36 5.375l-1.298-.75L8.35.662zM12.637.662l1.299.75-2.288 3.963-1.299-.75z"} />
    </svg>
  )
}
