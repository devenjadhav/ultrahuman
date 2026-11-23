import { useId } from 'react'
// Path data from the Origin icon set, build 38dcdc18.
const shapes = {
  Copy: {
    view: '0 0 20 20',
    path: 'M16.25 1.5A2.75 2.75 0 0 1 19 4.25v8A2.75 2.75 0 0 1 16.25 15h-.75v.75a2.75 2.75 0 0 1-2.75 2.75h-8A2.75 2.75 0 0 1 2 15.75v-8A2.75 2.75 0 0 1 4.75 5h.75v-.75A2.75 2.75 0 0 1 8.25 1.5zm-11.5 5c-.69 0-1.25.56-1.25 1.25v8c0 .69.56 1.25 1.25 1.25h8c.69 0 1.25-.56 1.25-1.25V15H8.25a2.75 2.75 0 0 1-2.75-2.75V6.5zM8.25 3C7.56 3 7 3.56 7 4.25v8c0 .69.56 1.25 1.25 1.25h8c.69 0 1.25-.56 1.25-1.25v-8c0-.69-.56-1.25-1.25-1.25z',
  },
  Envelope: {
    view: '0 0 20 20',
    path: 'M19 13.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V3.5h18zm-7.406-1.207a2.75 2.75 0 0 1-3.188 0L2.5 8.341v5.409c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25V8.34zM2.5 6.5l6.775 4.82a1.25 1.25 0 0 0 1.45 0L17.5 6.5V5h-15z',
  },
  AppsLinkedin: {
    view: '0 0 20 20',
    path: 'M15.633 15.633h-2.37V11.92c0-.885-.017-2.025-1.234-2.025-1.235 0-1.424.965-1.424 1.96v3.778h-2.37V7.998h2.276V9.04h.031a2.5 2.5 0 0 1 2.246-1.233c2.403 0 2.846 1.58 2.846 3.637zM5.56 6.954a1.377 1.377 0 1 1 0-2.753 1.377 1.377 0 0 1 0 2.753m1.185 8.68H4.372V7.997h2.373zM16.815 2H3.18A1.167 1.167 0 0 0 2 3.154v13.691A1.17 1.17 0 0 0 3.18 18h13.635A1.17 1.17 0 0 0 18 16.845V3.153A1.17 1.17 0 0 0 16.815 2',
  },
  AppsX: {
    view: '0 0 20 20',
    path: 'M15.232 2.4h2.577L12.18 8.833l6.622 8.754h-5.185l-4.06-5.31-4.647 5.31H2.332l6.02-6.88L2 2.4h5.316l3.671 4.853zm-.904 13.645h1.428L6.54 3.861H5.009z',
  },
  Globe: {
    view: '0 0 20 20',
    path: 'M10 1.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17m-2.981 9.247c.084 1.745.461 3.284 1.004 4.406C8.668 16.485 9.415 17 10 17s1.332-.515 1.977-1.847c.543-1.122.92-2.66 1.004-4.406zm-3.979 0a7 7 0 0 0 3.89 5.545 8 8 0 0 1-.257-.485c-.655-1.353-1.07-3.122-1.155-5.06zm11.442 0c-.085 1.938-.5 3.707-1.155 5.06q-.12.248-.258.485a7 7 0 0 0 3.891-5.545zM6.93 3.707a7 7 0 0 0-3.889 5.54h2.477c.086-1.935.501-3.702 1.155-5.054q.12-.248.257-.486M10 3c-.585 0-1.332.514-1.977 1.847-.542 1.12-.92 2.657-1.004 4.4h5.962c-.085-1.743-.462-3.28-1.004-4.4C11.332 3.514 10.585 3 10 3m3.07.707q.136.237.257.486c.654 1.352 1.07 3.119 1.155 5.054h2.477a7 7 0 0 0-3.89-5.54',
  },
} as const
export function Icon({ name }: { name: keyof typeof shapes }) {
  const { view, path } = shapes[name]
  return (
    <svg
      aria-hidden="true"
      width={name === 'Copy' ? 14 : 16}
      height={name === 'Copy' ? 14 : 16}
      viewBox={view}
    >
      <path fill="currentColor" fillRule="evenodd" d={path} />
    </svg>
  )
}

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number }
export function IconEnvelopeFill({ size, ...props }: IconProps) {
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 20 20'}
      stroke={'transparent'}
      width={size ?? 20}
      height={size ?? 20}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill={'currentColor'}
        d={
          'M19 13.75a2.75 2.75 0 0 1-2.75 2.75H3.75A2.75 2.75 0 0 1 1 13.75V7.231l.327.224 7.08 5.036a2.75 2.75 0 0 0 3.187 0L19 7.203z'
        }
      />
      <path
        fill={'currentColor'}
        d={
          'm19 5.361-8.275 5.908a1.25 1.25 0 0 1-1.45 0l-7.09-5.044-.006-.004-.006-.005L1 5.414V3.5h18z'
        }
      />
    </svg>
  )
}
export function IconHubSpot({ size, ...props }: IconProps) {
  const id = useId()
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 16 16'}
      width={size ?? '16'}
      height={size ?? '16'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={'M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16Z'}
        fill={'url(#' + id + '-hubspot-' + id + '-a)'}
      />
      <g clipPath={'url(#' + id + '-hubspot-' + id + '-b)'}>
        <path
          d={
            'M12.18 7.75a2.542 2.542 0 0 0-.922-.916 2.487 2.487 0 0 0-.934-.324V5.292a.893.893 0 0 0 .551-.837.913.913 0 0 0-.916-.92.925.925 0 0 0-.924.92c0 .374.198.693.54.837v1.211a2.67 2.67 0 0 0-.813.255l-3.265-2.47c.023-.086.043-.175.043-.269a1.02 1.02 0 1 0-1.02 1.02c.193 0 .37-.057.524-.15l.214.162 2.929 2.11a2.44 2.44 0 0 0-.415.485c-.234.37-.377.777-.377 1.22v.092c.001.301.056.6.16.882.09.241.22.461.38.66l-.973.974a.785.785 0 0 0-.827 1.295.786.786 0 0 0 1.115 0 .787.787 0 0 0 .194-.793l1.005-1.004c.137.095.286.175.446.244.33.144.686.22 1.046.22h.069c.421 0 .82-.1 1.192-.302.384-.205.707-.509.935-.88.235-.373.363-.787.363-1.243v-.023c0-.447-.104-.86-.32-1.239Zm-1.226 2.107c-.273.303-.587.49-.941.49h-.067c-.203 0-.401-.056-.595-.158a1.375 1.375 0 0 1-.52-.474 1.103 1.103 0 0 1-.217-.645v-.068c0-.226.043-.44.152-.643.117-.229.275-.393.485-.53a1.19 1.19 0 0 1 .672-.201h.023c.222 0 .433.043.632.145.201.105.372.26.496.45.123.191.2.408.222.634l.006.142c0 .31-.12.598-.357.86l.009-.002Z'
          }
          fill={'currentColor'}
        />
      </g>
      <defs>
        <linearGradient
          id={'' + id + '-hubspot-' + id + '-a'}
          x1={'0'}
          y1={'7.2'}
          x2={'42.792'}
          y2={'7.2'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#FACC69'} />
          <stop offset={'1'} stopColor={'#FF91A5'} />
        </linearGradient>
        <clipPath id={'' + id + '-hubspot-' + id + '-b'}>
          <path
            fill={'currentColor'}
            transform={'translate(3.5 3)'}
            d={'M0 0h9v10H0z'}
          />
        </clipPath>
      </defs>
    </svg>
  )
}
export function IconPipedrive({ size, ...props }: IconProps) {
  const id = useId()
  return (
    <svg
      viewBox={'0 0 16 16'}
      fill={'none'}
      width={size ?? '16'}
      height={size ?? '16'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <g clipPath={'url(#' + id + '-pipedrive-' + id + '-a)'}>
        <path
          d={
            'M16 8C16 3.58172 12.4183 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16C12.4183 16 16 12.4183 16 8Z'
          }
          fill={'url(#' + id + '-pipedrive-' + id + '-b)'}
        />
        <path
          d={
            'M8.78299 3C7.66035 3 7.00941 3.50467 6.6981 3.84112C6.66036 3.54206 6.46225 3.15888 5.68867 3.15888H4V4.8972H4.68868C4.80188 4.8972 4.83962 4.93458 4.83962 5.04673V13H6.8396V10.028V9.80374C7.15092 10.0841 7.74526 10.4766 8.67922 10.4766C10.632 10.4766 11.9999 8.94393 11.9999 6.73832C12.0094 4.50467 10.7075 3 8.78299 3ZM8.37733 8.74766C7.30187 8.74766 6.8113 7.72897 6.8113 6.7757C6.8113 5.28037 7.63205 4.74766 8.40563 4.74766C9.34902 4.74766 9.99053 5.5514 9.99053 6.75701C9.9811 8.14019 9.16978 8.74766 8.37733 8.74766Z'
          }
          fill={'currentColor'}
        />
      </g>
      <defs>
        <linearGradient
          id={'' + id + '-pipedrive-' + id + '-b'}
          x1={'0'}
          y1={'7.2'}
          x2={'42.792'}
          y2={'7.2'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#07b555'} />
          <stop offset={'1'} stopColor={'#017736'} />
        </linearGradient>
        <clipPath id={'' + id + '-pipedrive-' + id + '-a'}>
          <rect width={'16'} height={'16'} fill={'currentColor'} />
        </clipPath>
      </defs>
    </svg>
  )
}
export function IconSalesforce({ size, ...props }: IconProps) {
  const id = useId()
  return (
    <svg
      fill={'none'}
      viewBox={'0 0 16 16'}
      width={size ?? '16'}
      height={size ?? '16'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d={'M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16Z'}
        fill={'url(#' + id + '-salesforce-' + id + '-a)'}
      />
      <path
        fillRule={'evenodd'}
        clipRule={'evenodd'}
        d={
          'M7.161 5.262a1.753 1.753 0 0 1 2.811.371c.274-.122.57-.185.871-.185 1.19 0 2.157.973 2.157 2.175a2.166 2.166 0 0 1-2.583 2.133 1.579 1.579 0 0 1-2.065.65 1.798 1.798 0 0 1-3.34-.082A1.678 1.678 0 0 1 3 8.674c-.001-.625.335-1.169.833-1.463a1.941 1.941 0 0 1 3.327-1.947'
        }
        fill={'currentColor'}
      />
      <defs>
        <linearGradient
          id={'' + id + '-salesforce-' + id + '-a'}
          x1={'0'}
          y1={'0'}
          x2={'17.998'}
          y2={'5.097'}
          gradientUnits={'userSpaceOnUse'}
        >
          <stop stopColor={'#0789CE'} />
          <stop offset={'1'} stopColor={'#C6EBFF'} />
        </linearGradient>
      </defs>
    </svg>
  )
}
export function IconRsvpAccepted({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 11 11'}
      fill={'none'}
      width={size ?? '12'}
      height={size ?? '12'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x={'0.5'}
        y={'0.5'}
        width={'10'}
        height={'10'}
        rx={'5'}
        strokeWidth={'1'}
      />
      <path
        d={
          'M8.8 4.18521L4.92347 8.06174H4.23827L2.3 6.12347L2.98521 5.43826L4.58087 7.03393L8.1148 3.5L8.8 4.18521Z'
        }
      />
    </svg>
  )
}
export function IconRsvpDeclined({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 11 11'}
      fill={'none'}
      width={size ?? '12'}
      height={size ?? '12'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x={'0.5'}
        y={'0.5'}
        width={'10'}
        height={'10'}
        rx={'5'}
        strokeWidth={'1'}
      />
      <path
        d={
          'M7.91666 3.47127L5.97131 5.41663L7.91666 7.36198L7.36202 7.91663L5.41666 5.97127L3.47131 7.91663L2.91666 7.36198L4.86202 5.41663L2.91666 3.47127L3.47131 2.91663L5.41666 4.86198L7.36202 2.91663L7.91666 3.47127Z'
        }
      />
    </svg>
  )
}
export function IconRsvpTentative({ size, ...props }: IconProps) {
  return (
    <svg
      viewBox={'0 0 11 11'}
      fill={'none'}
      width={size ?? '12'}
      height={size ?? '12'}
      {...props}
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x={'0.5'}
        y={'0.5'}
        width={'10'}
        height={'10'}
        rx={'5'}
        strokeWidth={'1'}
      />
      <path
        d={
          'M5.41666 7.15347C5.78485 7.15347 6.08333 7.43624 6.08333 7.78505C6.08333 8.13386 5.78485 8.41663 5.41666 8.41663C5.04847 8.41663 4.75 8.13386 4.75 7.78505C4.75 7.43624 5.04848 7.15347 5.41666 7.15347Z'
        }
      />
      <path
        d={
          'M5.41666 2.41663C6.43397 2.41663 7.41666 3.08562 7.41666 4.07945C7.41654 4.69699 7.01722 5.27413 6.47135 5.59858C6.30021 5.70032 6.15078 5.81274 6.04883 5.92855C5.94862 6.04243 5.91666 6.13298 5.91666 6.2061H4.91666C4.91666 5.84324 5.08443 5.54521 5.28125 5.32164C5.47634 5.10006 5.72155 4.92606 5.9401 4.79615C6.24727 4.61358 6.41653 4.31592 6.41666 4.07945C6.41666 3.76012 6.05621 3.36399 5.41666 3.36399C4.77712 3.36399 4.41666 3.76012 4.41666 4.07945H3.41666C3.41666 3.08562 4.39935 2.41663 5.41666 2.41663Z'
        }
      />
    </svg>
  )
}
