import type { IconProps } from './types'

export function IconAgentsCustomRocket({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} fillRule={"evenodd"} d={"m15.749 1.34.686-.305.002.002.006.018.02.047q.025.059.067.166a13.364 13.364 0 0 1 .709 2.656c.26 1.653.27 3.868-.876 5.852l-2.25 3.898.568 4.716-1.12.739-12.123-7 .08-1.339 4.368-1.866 2.25-3.898c1.145-1.984 3.069-3.084 4.63-3.685A13.4 13.4 0 0 1 15.42.627q.113-.017.178-.024l.05-.007.019-.002h.002z"} clipRule={"evenodd"} />
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"m16.434 1.034-.685.306-.08-.746z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} d={"M10.238 17.21c-.684.752-1.66 1.256-2.434 1.576a12.5 12.5 0 0 1-1.735.569l-.117.028-.033.006q-.006 0-.01.003h-.003l-.002.002-.87-.502.001-.001v-.001l-.002-.004-.013-.041-.034-.116q-.047-.151-.113-.414c-.087-.347-.191-.83-.263-1.373-.11-.831-.163-1.929.146-2.897zM9.293 10.023a1.25 1.25 0 1 1 2.165 1.249 1.25 1.25 0 0 1-2.165-1.249M11.67 5.91a1.25 1.25 0 1 1 2.165 1.249 1.25 1.25 0 0 1-2.165-1.25"} />
    </svg>
  )
}
