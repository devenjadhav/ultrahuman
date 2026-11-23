import type { IconProps } from './types'

export function IconAgentsCustomFlame({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M7.682.511c2.313.578 3.639 2.376 4.37 3.904.352.737.578 1.438.721 1.97.387-.29.616-.645.756-.973.12-.281.221-.615.221-.924l1.308-.501s.287.36.416.55c.232.345.534.851.835 1.52.601 1.337 1.191 3.316 1.191 5.932 0 4.07-3.243 7.38-7.286 7.494a4 4 0 0 1-.429 0A7.5 7.5 0 0 1 2.5 11.989c0-2.555 1.385-4.074 2.472-5.462 1.084-1.385 2.005-2.756 1.78-5.22z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M11.687 10.075c-.12.776-.04 1.243.086 1.553.128.315.336.55.636.83.273.255.705.611 1.023 1.066.348.498.572 1.113.572 1.938a4 4 0 0 1-8 0c0-2.946 1.937-5.011 4.642-6.189z"} />
    </svg>
  )
}
