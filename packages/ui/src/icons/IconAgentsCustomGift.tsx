import type { IconProps } from './types'

export function IconAgentsCustomGift({size, ...props}: IconProps) {
  return (
    <svg fill={"none"} viewBox={"0 0 20 20"} stroke={"transparent"} width={size ?? 20} height={size ?? 20} {...props} aria-hidden="true" focusable="false">
      <path fill={"var(--origin-color-icon-agent-secondary)"} d={"M2.5 8.5h15v6.25a2.75 2.75 0 0 1-2.75 2.75h-9.5a2.75 2.75 0 0 1-2.75-2.75z"} />
      <path fill={"var(--origin-color-icon-agent-default)"} fillRule={"evenodd"} d={"M10.548 3.261c.905-1.095 2.506-1.675 3.945-.92 1.41.739 1.96 2.444 1.093 3.806-.21.33-.47.612-.755.853H19.5v1.5h-8.75v9h4.02-9.54 4.02v-9H.5V7h4.669a3.8 3.8 0 0 1-.755-.853C3.548 4.785 4.096 3.08 5.507 2.34c1.44-.754 3.04-.174 3.945.921.218.264.397.54.548.816.151-.277.33-.552.548-.816m-2.252.955c-.56-.677-1.418-.901-2.093-.548-.702.369-.877 1.118-.523 1.674.472.742 1.456 1.187 2.49 1.427.39.09.76.145 1.065.179-.04-.81-.213-1.851-.94-2.732m5.5-.548c-.674-.353-1.533-.129-2.092.548-.726.88-.9 1.922-.94 2.732a9 9 0 0 0 1.065-.179c1.035-.24 2.019-.685 2.491-1.427.354-.556.18-1.305-.523-1.673"} clipRule={"evenodd"} />
    </svg>
  )
}
