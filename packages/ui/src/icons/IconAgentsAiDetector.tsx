import { useId } from 'react'
import type { IconProps } from './types'

export function IconAgentsAiDetector({size, ...props}: IconProps) {
  const id = useId()
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <g clipPath={"url(#" + id + "-ectorclip0_20094_1666)"}>
        <path fill={"var(--color-icon-agent-default)"} fillRule={"evenodd"} d={"M9.018 2.918a6.1 6.1 0 0 1 5.186 9.31.53.53 0 0 0 .077.669l2.448 2.272a1.105 1.105 0 1 1-1.56 1.561L12.9 14.28a.53.53 0 0 0-.67-.078A6.1 6.1 0 1 1 9.018 2.918m.261 2.94c-.073-.232-.455-.232-.527.001-.22.706-.53 1.374-1.03 1.865-.497.49-1.161.805-1.865 1.026-.232.073-.232.455.001.527.707.219 1.374.53 1.865 1.03.49.498.805 1.167 1.026 1.87.073.233.454.232.526 0 .219-.709.53-1.379 1.03-1.87.499-.491 1.168-.806 1.872-1.027.232-.073.232-.454-.001-.526-.709-.219-1.379-.53-1.87-1.03-.491-.499-.806-1.163-1.027-1.866"} clipRule={"evenodd"} />
      </g>
    </svg>
  )
}
