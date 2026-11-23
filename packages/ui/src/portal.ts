const targets = [
  'overlay',
  'tethered',
  'see-your-week',
  'see-your-week-tethered',
  'ai-agent',
  'modal',
  'tutorial',
  'iframetooltip',
  'iframetooltip-popout',
  'tooltip',
  'speedometer',
  'contact-pane-form',
  'thread-comment-input',
  'semantic-search-input',
  'right-pane-notifications',
] as const

export function layerTarget(
  target: (typeof targets)[number],
  doc: Document = document,
): HTMLElement {
  let host = doc.body.querySelector<HTMLElement>(':scope > .LayerTarget')
  if (!host) {
    host = doc.createElement('div')
    host.className = 'LayerTarget'
    doc.body.append(host)
  }
  for (const name of targets) {
    if (!host.querySelector(':scope > .LayerTarget-' + name)) {
      const element = doc.createElement('div')
      element.className = 'LayerTarget-' + name
      host.appendChild(element)
    }
  }
  return host.querySelector('.LayerTarget-' + target)!
}
